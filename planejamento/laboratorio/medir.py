"""Mede quanto o motor de IA (Frigate ou SmartGuard) consome no teste de bancada.

A cada intervalo, lê:
  - do Docker: CPU, memória e rede do container (100% de CPU = 1 vCPU);
  - da API do Frigate: quadros por segundo de cada câmera e tempo de inferência.
    (O SmartGuard não tem essa estatística; nele só valem os números do Docker
    e o número de câmeras vem de --cameras.)

Grava tudo num CSV e, no fim (ou ao apertar Ctrl+C), mostra o resumo que
interessa ao projeto: vCPU por câmera e banda por câmera.

Uso:
    python medir.py                       # 30 minutos, uma leitura a cada 15 s
    python medir.py --minutos 120 --intervalo 30
    python medir.py --saida resultados/noite1.csv
    python medir.py --alvo smartguard --cameras 2      # Teste 5 (container smartguard-vision)

Só usa a biblioteca padrão do Python (3.9 ou mais novo).
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import statistics
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path

UNIDADES = {
    "b": 1, "kb": 1e3, "mb": 1e6, "gb": 1e9, "tb": 1e12,
    "kib": 1024, "mib": 1024**2, "gib": 1024**3, "tib": 1024**4,
}


def para_bytes(texto: str) -> float | None:
    """Converte '1.2GB', '512MiB' ou '30kB' em bytes."""
    achado = re.match(r"\s*([\d.]+)\s*([a-zA-Z]+)", texto)
    if not achado:
        return None
    valor, unidade = achado.groups()
    fator = UNIDADES.get(unidade.lower())
    return float(valor) * fator if fator else None


def ler_docker(container: str) -> dict | None:
    """CPU (em vCPU), memória (MB) e bytes recebidos pela rede, segundo o Docker."""
    try:
        saida = subprocess.run(
            ["docker", "stats", "--no-stream", "--format",
             "{{.CPUPerc}}|{{.MemUsage}}|{{.NetIO}}", container],
            capture_output=True, text=True, timeout=60,
        )
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return None
    linha = saida.stdout.strip()
    if saida.returncode != 0 or linha.count("|") != 2:
        return None
    cpu_txt, mem_txt, rede_txt = linha.split("|")
    try:
        vcpu = float(cpu_txt.strip().rstrip("%")) / 100
    except ValueError:
        return None
    mem = para_bytes(mem_txt.split("/")[0])
    recebido = para_bytes(rede_txt.split("/")[0])
    return {
        "vcpu": vcpu,
        "mem_mb": mem / 1e6 if mem is not None else None,
        "rede_recebida_bytes": recebido,
    }


def ler_frigate(url: str) -> dict | None:
    try:
        with urllib.request.urlopen(url, timeout=10) as resposta:
            return json.load(resposta)
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
        return None


def numero(valor) -> float | None:
    try:
        return float(valor)
    except (TypeError, ValueError):
        return None


def media(valores: list) -> float | None:
    limpos = [v for v in valores if v is not None]
    return statistics.fmean(limpos) if limpos else None


def fmt(valor: float | None, casas: int = 2) -> str:
    return "-" if valor is None else f"{valor:.{casas}f}"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--minutos", type=float, default=30)
    parser.add_argument("--intervalo", type=float, default=15, help="segundos entre leituras")
    parser.add_argument("--alvo", choices=["frigate", "smartguard"], default="frigate",
                        help="qual motor medir (padrão: frigate)")
    parser.add_argument("--container", default=None,
                        help="nome do container (padrão: frigate ou smartguard-vision)")
    parser.add_argument("--api", default=None,
                        help="endereço para conferir se o motor está no ar "
                             "(padrão: estatísticas do Frigate ou /health do SmartGuard)")
    parser.add_argument("--cameras", type=int, default=None,
                        help="quantas câmeras estão ligadas no motor (obrigatório no SmartGuard)")
    parser.add_argument("--saida", default=None, help="arquivo CSV (padrão: resultados/medicao-ALVO-DATA.csv)")
    args = parser.parse_args()

    smartguard = args.alvo == "smartguard"
    args.container = args.container or ("smartguard-vision" if smartguard else "frigate")
    args.api = args.api or ("http://127.0.0.1:8090/health" if smartguard
                            else "http://127.0.0.1:5000/api/stats")
    if smartguard and not args.cameras:
        print("No SmartGuard, informe quantas câmeras foram iniciadas: --cameras N")
        return 1

    saida = Path(args.saida or f"resultados/medicao-{args.alvo}-{datetime.now():%Y%m%d-%H%M}.csv")
    saida.parent.mkdir(parents=True, exist_ok=True)

    if ler_frigate(args.api) is None:
        dica = "o container smartguard-vision está rodando?" if smartguard else "o Frigate está rodando? (docker compose up -d)"
        print(f"Não consegui ler {args.api}. {dica}")
        return 1
    if ler_docker(args.container) is None:
        print(f"Não consegui ler o container '{args.container}' pelo Docker. O nome está certo?")
        return 1

    fim = time.monotonic() + args.minutos * 60
    leituras_docker: list[dict] = []
    por_camera: dict[str, dict[str, list]] = {}
    inferencias: list[float | None] = []
    inicio_rede = None  # (instante, bytes)
    ultimo_rede = None

    print(f"Medindo por {args.minutos:g} min (Ctrl+C encerra antes). Gravando em {saida}")
    with saida.open("w", newline="", encoding="utf-8") as arquivo:
        escritor = csv.writer(arquivo)
        escritor.writerow([
            "horario", "camera", "camera_fps", "process_fps", "detection_fps", "skipped_fps",
            "inferencia_ms", "container_vcpu", "container_mem_mb", "rede_recebida_bytes",
        ])
        try:
            while time.monotonic() < fim:
                agora = datetime.now().isoformat(timespec="seconds")
                docker = ler_docker(args.container) or {}
                stats = {} if smartguard else (ler_frigate(args.api) or {})

                if docker:
                    leituras_docker.append(docker)
                    if docker.get("rede_recebida_bytes") is not None:
                        ponto = (time.monotonic(), docker["rede_recebida_bytes"])
                        inicio_rede = inicio_rede or ponto
                        ultimo_rede = ponto

                tempos = [numero(d.get("inference_speed")) for d in stats.get("detectors", {}).values()]
                inferencia = media(tempos)
                inferencias.append(inferencia)

                for nome, cam in stats.get("cameras", {}).items():
                    linha = {k: numero(cam.get(k)) for k in
                             ("camera_fps", "process_fps", "detection_fps", "skipped_fps")}
                    for chave, valor in linha.items():
                        por_camera.setdefault(nome, {}).setdefault(chave, []).append(valor)
                    escritor.writerow([
                        agora, nome, *(fmt(v) for v in linha.values()), fmt(inferencia),
                        fmt(docker.get("vcpu")), fmt(docker.get("mem_mb"), 0),
                        fmt(docker.get("rede_recebida_bytes"), 0),
                    ])
                if smartguard:
                    escritor.writerow([
                        agora, f"todas ({args.cameras})", "-", "-", "-", "-", "-",
                        fmt(docker.get("vcpu")), fmt(docker.get("mem_mb"), 0),
                        fmt(docker.get("rede_recebida_bytes"), 0),
                    ])
                arquivo.flush()
                n_cams = args.cameras if smartguard else len(stats.get("cameras", {}))
                print(f"{agora}  vCPU {fmt(docker.get('vcpu'))}  "
                      f"inferência {fmt(inferencia, 1)} ms  câmeras {n_cams}")
                time.sleep(args.intervalo)
        except KeyboardInterrupt:
            print("\nEncerrado antes do fim.")

    cameras = args.cameras or len(por_camera)
    vcpu = media([d.get("vcpu") for d in leituras_docker])
    memoria = media([d.get("mem_mb") for d in leituras_docker])
    mbps = None
    if inicio_rede and ultimo_rede and ultimo_rede[0] > inicio_rede[0]:
        mbps = (ultimo_rede[1] - inicio_rede[1]) * 8 / (ultimo_rede[0] - inicio_rede[0]) / 1e6

    print(f"\n================ RESUMO ({args.alvo}) ================")
    print(f"Leituras: {len(leituras_docker)}   Câmeras: {cameras}")
    print(f"CPU média do container:   {fmt(vcpu)} vCPU")
    print(f"Memória média:            {fmt(memoria, 0)} MB")
    print(f"Inferência média:         {fmt(media(inferencias), 1)} ms")
    print(f"Vídeo recebido:           {fmt(mbps)} Mbps no total")
    if cameras:
        print(f"\n>>> vCPU por câmera:      {fmt(vcpu / cameras if vcpu is not None else None, 3)}")
        print(f">>> Mbps por câmera:      {fmt(mbps / cameras if mbps is not None else None, 3)}")
        if mbps is not None:
            print(f">>> GB por câmera/mês:    {fmt(mbps / cameras / 8 * 86400 * 30 / 1000, 0)}")
        print("\nPor câmera (médias):")
        for nome, dados in sorted(por_camera.items()):
            pulados = media(dados.get("skipped_fps", []))
            aviso = "  (!) quadros pulados: CPU no limite" if pulados and pulados > 0.1 else ""
            print(f"  {nome:<20} recebe {fmt(media(dados.get('camera_fps', [])), 1)} q/s, "
                  f"detecções {fmt(media(dados.get('detection_fps', [])), 1)}/s{aviso}")
    print("\nAnote estes números em laboratorio/resultados/RESULTADOS.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
