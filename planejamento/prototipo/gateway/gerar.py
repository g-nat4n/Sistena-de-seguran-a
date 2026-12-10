#!/usr/bin/env python3
"""Gera a configuração de um gateway a partir dos modelos desta pasta.

Uso (exemplo com valores fictícios):

    set GW_WG_PRIVADA=...            (opcional; sem ela, usa `wg genkey`)
    python gerar.py --cliente-id 37 --modelo routeros \
        --hub-endpoint vpn.exemplo.com.br:51820 --hub-pubkey <chave-publica-do-hub> \
        --serie GW-2612-37 --saida C:/bancada/gw-37.rsc

Regras:
- Segredos (chave privada do WireGuard, senha de administração) nunca são
  gravados dentro do repositório: o gerador recusa --saida aqui dentro.
- A senha e a chave pública vão para <saida>.segredos.json, para a API guardar
  cifradas no banco. Apague esse arquivo depois.

Mapeamento N -> endereços (docs/02, seção 3), com N de 2 a 1023:
    IP no túnel  = 172.30.(N // 256).(N % 256)          ex.: 37  -> 172.30.0.37
    Bloco        = 10.(200 + N // 256).(N % 256).0/24   ex.: 37  -> 10.200.37.0/24
                                                         ex.: 300 -> 10.201.44.0/24
O /14 (10.200.0.0 a 10.203.255.255) tem 1.024 blocos /24, por isso N vai até 1023.
N = 0 é o endereço de rede e N = 1 colide com o hub (172.30.0.1): ficam reservados.
Requer Python 3.9 ou mais novo, só biblioteca padrão.
"""
from __future__ import annotations

import argparse
import datetime as dt
import ipaddress
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
from pathlib import Path

PASTA = Path(__file__).resolve().parent
REPOSITORIO = PASTA.parent.parent
MODELOS = {"routeros": PASTA / "routeros.rsc.modelo", "openwrt": PASTA / "openwrt-uci.modelo"}
FAIXA_TUNEL = ipaddress.ip_network("172.30.0.0/16")
FAIXA_CAMERAS = ipaddress.ip_network("10.200.0.0/14")
HUB = ipaddress.ip_address("172.30.0.1")
# Fusos do Brasil -> string POSIX usada pelo OpenWrt (sem horário de verão desde 2019).
FUSOS = {
    "America/Sao_Paulo": "<-03>3", "America/Bahia": "<-03>3", "America/Fortaleza": "<-03>3",
    "America/Recife": "<-03>3", "America/Belem": "<-03>3", "America/Maceio": "<-03>3",
    "America/Araguaina": "<-03>3", "America/Santarem": "<-03>3",
    "America/Manaus": "<-04>4", "America/Cuiaba": "<-04>4", "America/Campo_Grande": "<-04>4",
    "America/Porto_Velho": "<-04>4", "America/Boa_Vista": "<-04>4",
    "America/Rio_Branco": "<-05>5", "America/Eirunepe": "<-05>5",
    "America/Noronha": "<-02>2",
}
CHAVE_WG = re.compile(r"^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$")  # 32 bytes em base64
SENHA_OK = re.compile(r"^[A-Za-z0-9_.-]{16,64}$")  # sem aspas, $ ou barra: segura no .rsc e no shell
HOST_OK = re.compile(r"^[A-Za-z0-9.-]{1,253}$")


class Erro(Exception):
    """Erro de validação com mensagem para o técnico."""


def enderecos(n: int) -> tuple[ipaddress.IPv4Address, ipaddress.IPv4Network]:
    if not 2 <= n <= 1023:
        raise Erro("--cliente-id precisa estar entre 2 e 1023 (0 e 1 são reservados; o /14 tem 1.024 blocos).")
    tunel = ipaddress.ip_address(f"172.30.{n // 256}.{n % 256}")
    bloco = ipaddress.ip_network(f"10.{200 + n // 256}.{n % 256}.0/24")
    assert tunel in FAIXA_TUNEL and tunel != HUB and bloco.subnet_of(FAIXA_CAMERAS)
    return tunel, bloco


def rede_local(valor: str | None) -> ipaddress.IPv4Network:
    if not valor:
        # Provisório: o próprio gateway corrige quando o DHCP da casa responde.
        return ipaddress.ip_network("192.168.1.0/24")
    try:
        rede = ipaddress.ip_network(valor, strict=False)
    except ValueError as exc:
        raise Erro(f"--rede-local inválida: {exc}") from None
    if rede.version != 4:
        raise Erro("--rede-local precisa ser IPv4.")
    if rede.overlaps(FAIXA_CAMERAS) or rede.overlaps(FAIXA_TUNEL):
        raise Erro(f"A rede da casa {rede} colide com 10.200.0.0/14 ou 172.30.0.0/16: a API precisa reservar outro bloco.")
    if rede.prefixlen < 24:
        # Rede maior que /24 (comum em empresa): traduzimos só o /24 das câmeras (docs/02, seção 3).
        raise Erro(f"A rede {rede} é maior que /24. Informe o /24 onde estão as câmeras (ex.: 10.0.5.0/24).")
    if rede.prefixlen > 24:
        raise Erro(f"A rede {rede} é menor que /24; o netmap usa blocos /24. Informe o /24 que a contém.")
    return rede


def chave_privada() -> str:
    chave = os.environ.get("GW_WG_PRIVADA", "").strip()
    if not chave:
        if not shutil.which("wg"):
            raise Erro("Defina GW_WG_PRIVADA ou instale o wireguard-tools (comando `wg`) para gerar a chave.")
        chave = subprocess.run(["wg", "genkey"], capture_output=True, text=True, check=True).stdout.strip()
    if not CHAVE_WG.match(chave):
        raise Erro("GW_WG_PRIVADA não parece uma chave WireGuard (44 caracteres em base64).")
    return chave


def chave_publica(privada: str) -> str | None:
    if not shutil.which("wg"):
        return None
    r = subprocess.run(["wg", "pubkey"], input=privada + "\n", capture_output=True, text=True)
    return r.stdout.strip() or None


def senha_admin() -> str:
    senha = os.environ.get("GW_SENHA_ADMIN", "").strip()
    if not senha:
        return secrets.token_urlsafe(24)[:32]
    if not SENHA_OK.match(senha):
        raise Erro("GW_SENHA_ADMIN deve ter 16 a 64 caracteres: letras, números, '_', '.' ou '-'.")
    return senha


def dentro_do_repositorio(caminho: Path) -> bool:
    try:
        caminho.resolve().relative_to(REPOSITORIO)
        return True
    except ValueError:
        return False


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Gera a configuração do gateway (modelo NÃO testado).")
    ap.add_argument("--cliente-id", type=int, required=True, help="número do bloco N (2 a 1023)")
    ap.add_argument("--modelo", choices=sorted(MODELOS), required=True)
    ap.add_argument("--hub-endpoint", required=True, help="host:porta do hub WireGuard")
    ap.add_argument("--hub-pubkey", required=True, help="chave pública do hub")
    ap.add_argument("--rede-local", help="/24 da casa, se já conhecido (senão o gateway descobre)")
    ap.add_argument("--serie", help="número de série (padrão GW-<N>)")
    ap.add_argument("--fuso", default="America/Sao_Paulo", choices=sorted(FUSOS))
    ap.add_argument("--ip-gestao", default="172.30.0.1", help="de onde aceitar administração pelo túnel")
    ap.add_argument("--usuario-admin", default="gestor")
    ap.add_argument("--ssh-chave-gestao", default="", help="chave SSH pública da gestão (obrigatória no OpenWrt)")
    ap.add_argument("--saida", required=True, help="arquivo de saída (fora do repositório)")
    a = ap.parse_args(argv)

    try:
        tunel, bloco = enderecos(a.cliente_id)
        rede = rede_local(a.rede_local)
        host, _, porta = a.hub_endpoint.rpartition(":")
        if not host or not HOST_OK.match(host) or not porta.isdigit() or not 1 <= int(porta) <= 65535:
            raise Erro("--hub-endpoint deve ser host:porta, ex.: vpn.exemplo.com.br:51820")
        if not CHAVE_WG.match(a.hub_pubkey):
            raise Erro("--hub-pubkey não parece uma chave WireGuard.")
        gestao = ipaddress.ip_address(a.ip_gestao)
        if gestao not in FAIXA_TUNEL:
            raise Erro("--ip-gestao precisa estar dentro do túnel (172.30.0.0/16).")
        if not re.match(r"^[a-z][a-z0-9_-]{2,31}$", a.usuario_admin) or a.usuario_admin == "admin":
            raise Erro("--usuario-admin: 3 a 32 letras minúsculas/números, e diferente de 'admin'.")
        if a.modelo == "openwrt" and not re.match(r"^(ssh-ed25519|ssh-rsa|ecdsa-sha2-\S+) [A-Za-z0-9+/=]+( [\w.@-]+)?$", a.ssh_chave_gestao):
            raise Erro("No OpenWrt informe --ssh-chave-gestao (linha da chave pública, ex.: 'ssh-ed25519 AAAA... gestao').")
        saida = Path(a.saida)
        if dentro_do_repositorio(saida):
            raise Erro("--saida não pode ficar dentro do repositório: o arquivo contém a chave privada.")
        serie = a.serie or f"GW-{a.cliente_id}"
        if not re.match(r"^[A-Za-z0-9-]{3,40}$", serie):
            raise Erro("--serie: só letras, números e '-'.")
        privada = chave_privada()
        senha = senha_admin()
    except Erro as exc:
        print(f"ERRO: {exc}", file=sys.stderr)
        return 2

    valores = {
        "N": str(a.cliente_id), "SERIE": serie, "DATA": dt.date.today().strftime("%d/%m/%Y"),
        "IP_TUNEL": str(tunel), "BLOCO_CAMERAS": str(bloco), "REDE_LOCAL": str(rede),
        "REDE_LOCAL_FAIXA": f"{rede.network_address}-{rede.broadcast_address}",
        "HUB_HOST": host, "HUB_PORTA": porta, "HUB_PUBKEY": a.hub_pubkey, "WG_PRIVADA": privada,
        "IP_GESTAO": str(gestao), "USUARIO_ADMIN": a.usuario_admin, "SENHA_ADMIN": senha,
        "FUSO": a.fuso, "FUSO_POSIX": FUSOS[a.fuso], "SSH_CHAVE_GESTAO": a.ssh_chave_gestao,
    }
    texto = MODELOS[a.modelo].read_text(encoding="utf-8")
    texto = re.sub(r"\{\{([A-Z_]+)\}\}", lambda m: valores.get(m.group(1), m.group(0)), texto)
    sobra = sorted(set(re.findall(r"\{\{[A-Z_]+\}\}", texto)))
    if sobra:
        print(f"ERRO: marcadores sem valor no modelo: {', '.join(sobra)}", file=sys.stderr)
        return 3

    saida.parent.mkdir(parents=True, exist_ok=True)
    saida.write_text(texto, encoding="utf-8", newline="\n")
    segredos = saida.with_name(saida.name + ".segredos.json")
    segredos.write_text(json.dumps({
        "cliente_id": a.cliente_id, "serie": serie, "ip_tunel": str(tunel), "bloco_cameras": str(bloco),
        "wg_chave_publica": chave_publica(privada), "usuario_admin": a.usuario_admin, "senha_admin": senha,
        "aviso": "Guardar cifrado no banco (gateways.senha_admin_cifrada / wg_chave_publica) e apagar este arquivo.",
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    try:
        os.chmod(segredos, 0o600)
    except OSError:
        pass

    print(f"Gateway {serie}: túnel {tunel}, câmeras {bloco}, rede da casa {rede}"
          f"{'' if a.rede_local else ' (provisória; o gateway corrige no DHCP)'}")
    print(f"Configuração: {saida}")
    print(f"Segredos:     {segredos}  (guardar cifrado no banco e apagar)")
    print(f"No hub, este par aceita: {tunel}/32, {bloco}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
