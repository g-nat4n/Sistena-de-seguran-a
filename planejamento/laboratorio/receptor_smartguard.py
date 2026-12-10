"""Faz o papel do backend do SmartGuard durante o Teste 5 (laboratório).

O Vision Service do SmartGuard (pasta ai/ do repositório do Gustavo) conversa
com o backend Java em quatro endereços. Sem eles, o teste fica torto:
  - sem /internal/vision/rules, a lista de alertas ligados vem vazia ou "tudo
    ligado", conforme o tipo de falha;
  - sem /internal/detections/ingest, o alerta "falha" e o anti-repetição de
    60 s nunca é marcado, então a mesma invasão gera dezenas de fotos.

Este receptor responde a esses endereços e grava cada alerta num CSV com a
hora em que chegou. É ela que se compara com o cronômetro do Teste 3.

Uso (deixe rodando numa janela enquanto o SmartGuard roda em outra):
    python receptor_smartguard.py
    python receptor_smartguard.py --porta 8099 --saida resultados/alertas-smartguard.csv

Só usa a biblioteca padrão do Python (3.9 ou mais novo). Não guarda fotos.
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
import uuid
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

# Só o equivalente a "pessoa na zona" fica ligado, para comparar com o Frigate.
TIPOS_LIGADOS = ["RESTRICTED_AREA_ENTRY"]


def criar_handler(token: str, saida: Path):
    class Receptor(BaseHTTPRequestHandler):
        def _responder(self, codigo: int, corpo: dict | None = None) -> None:
            dados = json.dumps(corpo or {}).encode("utf-8")
            self.send_response(codigo)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(dados)))
            self.end_headers()
            self.wfile.write(dados)

        def _token_ok(self) -> bool:
            return self.headers.get("X-Service-Token") == token

        def do_GET(self) -> None:  # noqa: N802 (nome exigido pelo http.server)
            if not self._token_ok():
                self._responder(401)
                return
            if self.path.endswith("/internal/vision/rules"):
                self._responder(200, {
                    "catalog": [{"alertType": t, "enabled": True} for t in TIPOS_LIGADOS],
                    "customRules": [],
                })
                return
            # Zonas: 404 faz o SmartGuard usar o arquivo local data/zones/{id}.json
            self._responder(404)

        def do_POST(self) -> None:  # noqa: N802
            if not self._token_ok():
                self._responder(401)
                return
            tamanho = int(self.headers.get("Content-Length") or 0)
            try:
                corpo = json.loads(self.rfile.read(tamanho) or b"{}")
            except json.JSONDecodeError:
                corpo = {}
            if self.path.endswith("/internal/detections/ingest"):
                agora = datetime.now()
                public_id = uuid.uuid4().hex[:12]
                with saida.open("a", newline="", encoding="utf-8") as arquivo:
                    csv.writer(arquivo).writerow([
                        agora.isoformat(timespec="milliseconds"),
                        corpo.get("cameraIdentifier", ""),
                        corpo.get("alertType", ""),
                        corpo.get("confidence", ""),
                        bool(corpo.get("evidenceClipUrl")),
                    ])
                print(f"{agora:%H:%M:%S}  ALERTA  {corpo.get('cameraIdentifier', '?'):<12} "
                      f"{corpo.get('alertType', '?')}  confiança {corpo.get('confidence', '?')}")
                self._responder(200, {"publicId": public_id})
                return
            # Heartbeat das câmeras e qualquer outro aviso: só confirma.
            self._responder(200, {})

        def log_message(self, formato: str, *args) -> None:  # silencia o log padrão
            return

    return Receptor


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--porta", type=int, default=8099)
    parser.add_argument("--host", default="0.0.0.0",
                        help="0.0.0.0 para o container Docker alcançar; 127.0.0.1 se o SmartGuard rodar sem Docker")
    parser.add_argument("--token", default="teste-laboratorio",
                        help="o mesmo valor de VISION_SERVICE_TOKEN passado ao SmartGuard")
    parser.add_argument("--saida", default=None,
                        help="CSV de alertas (padrão: resultados/alertas-smartguard-DATA.csv)")
    args = parser.parse_args()

    saida = Path(args.saida or f"resultados/alertas-smartguard-{datetime.now():%Y%m%d-%H%M}.csv")
    saida.parent.mkdir(parents=True, exist_ok=True)
    if not saida.exists():
        with saida.open("w", newline="", encoding="utf-8") as arquivo:
            csv.writer(arquivo).writerow(["horario", "camera", "tipo", "confianca", "tem_clipe"])

    servidor = ThreadingHTTPServer((args.host, args.porta), criar_handler(args.token, saida))
    print(f"Receptor ouvindo em {args.host}:{args.porta}. Alertas vão para {saida}. Ctrl+C encerra.")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nEncerrado.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
