# Fontes consultadas

> Todas consultadas em **09/12/2026**. Preços de loja e de anúncio mudam sem aviso: reconfirme antes de comprar ou de fechar preço.
> Quando uma informação for reconfirmada, atualize a data aqui e no documento que a usa.

## SmartGuard (código do sócio)

- Repositório do SmartGuard AI (Gustavo): https://github.com/g-nat4n/Sistena-de-seguran-a. Consultado pelo zip da branch `main` baixado em 09/12/2026, sem executar nada. A análise está em [04](04-ia-e-processamento.md), seção 1, e em [06](06-riscos-licencas-e-juridico.md), seções 4.1 e 4.2.

## Regulação e jurídico

- Lei 14.967/2024 — Estatuto da Segurança Privada: https://www2.camara.leg.br/legin/fed/lei/2024/lei-14967-9-setembro-2024-796214-publicacaooriginal-172963-pl.html
- Decreto 13.012, de 09/06/2026 (regulamenta a Lei 14.967): https://www2.camara.leg.br/legin/fed/decret/2026/decreto-13012-9-junho-2026-799250-publicacaooriginal-179787-pe.html
- Polícia Federal — autorização para empresas de monitoramento: https://www.gov.br/pf/pt-br/assuntos/seguranca-privada/autorizacao-funcionamento-regularidade/autorizacao-de-funcionamento-para-empresas-de-monitoramento
- Anatel — homologação de produtos: https://www.gov.br/pt-br/servicos/homologar-produtos-de-telecomunicacoes-anatel
- Anatel — novos procedimentos de importação (nov/2025): https://teletime.com.br/27/11/2025/anatel-atualiza-procedimentos-de-importacao-de-produtos-de-telecom/
- LGPD e CFTV (artigos, não oficiais): https://dponet.com.br/blog/lgpd-para-imobiliarias-e-administradoras-de-locacao-cameras-de-seguranca-em-predios-administrados-quem-responde-pelas-imagens/ · https://gitel.com.br/blog/lgpd-e-videomonitoramento-corporativo · https://www.segs.com.br/info-ti/267701-cameras-de-seguranca-e-a-lgpd-monitoramento-de-individuos-sob-a-otica-da-privacidade-e-protecao-de-dados

## Licenças de software e modelos

- Ultralytics (YOLO) — licenças: https://www.ultralytics.com/license · https://www.ultralytics.com/blog/is-yolo-free-for-commercial-use
- RF-DETR — licença: https://roboflow.com/model-licenses/rf-detr · https://blog.roboflow.com/rf-detr-is-free-to-use-commercially/
- D-FINE × RF-DETR (comparativo de licença): https://playground.roboflow.com/models/compare/d-fine-vs-rf-detr
- Frigate — repositório e licença MIT: https://github.com/blakeblackshear/frigate
- go2rtc (MIT): https://pkg.go.dev/github.com/AlexxIT/go2rtc
- MediaMTX: https://github.com/bluenviron/mediamtx
- Tailscale (cliente BSD-3) e Headscale (servidor aberto, BSD-3): https://github.com/tailscale/tailscale · https://github.com/juanfont/headscale

## Desempenho do Frigate (referências, não testes nossos)

- Hardware recomendado (documentação oficial): https://docs.frigate.video/frigate/hardware
- OpenVINO sem Coral, com medições de CPU por câmera: https://linuxgpu.eu/en/blog/frigate-without-coral-openvino-intel-gpu/
- Guia de dimensionamento (N100 e outros): https://myhomeio.com/local-ai-edge/frigate-nvr-hardware-sizing-guide-2026/
- Discussão de hardware para 12 câmeras: https://github.com/blakeblackshear/frigate/discussions/24381

## Gateways

- MikroTik — especificações de software (memória mínima do RouterOS 7): https://help.mikrotik.com/docs/display/ROS/Software+Specifications
- hAP lite e RouterOS 7 (relatos de usuários): https://forum.mikrotik.com/t/hap-lite-and-ros-7/265775 · https://forum.mikrotik.com/t/considering-wireguard/267421
- hAP lite — preços no Brasil: https://www.mundodarede.com.br/roteador-wifi-mikrotik-hap-lite-rb941-2nd · https://www.nrstore.com.br/www-nrstore-com-br/mikrotik-routerboard-rb-941-2nd-tc-hap-lite-l4
- hEX refresh E50UG (preço sugerido nos EUA): https://shop.multilink.us/mikrotik-e50ug-hex-refresh/
- Xiaomi Mi Router 4A Gigabit: https://www.mibrasil.com.br/roteador-wifi-mirouter4agigaversion-x529-p1678 · https://www.amazon.com.br/XIAOMI-DVB4230GL-Mi-Router-4A/dp/B085G5CDY7
- Cudy WR3000: https://www.amazon.com.br/Cudy-roteador-Internet-WireGuard-WR3000/dp/B0BRK3CYY3 · https://www.mercadolivre.com.br/roteador-wi-fi-de-banda-dupla-cudy-wr-ax-roteador-mesh/p/MLB26915834
- GL.iNet Mango (preço nos EUA): https://store.gl-inet.com/products/gl-mt300n-v2-mini-smart-router
- Raspberry Pi Zero 2 W / Orange Pi (Mercado Livre): https://lista.mercadolivre.com.br/raspberry-pi-zero-2w · https://lista.mercadolivre.com.br/kit-orange-pi-zero-3
- Dahua — registro automático (depende do SDK): https://dahuawiki.com/NVRiSettingNetwork
- Hikvision ISUP — implementações abertas parciais: https://github.com/norches/hikvision-isup · https://github.com/corenel/ip-camera-ehome-server

## Servidores, armazenamento e serviços

- VPS no Brasil — faixas de preço: https://www.hostear.com.br/blog/quanto-custa-uma-vps-no-brasil · https://hostmf.com.br/vps-starter/vps-ssd-8gb-4vcpu-starter · https://www.valuehost.com.br/servidores/servidores-vps
- Contabo — preços: https://cybernews.com/best-web-hosting/contabo-review/pricing/ · https://bestusavps.com/reviews/contabo/
- Hetzner GEX44 (GPU): https://www.whtop.com/plans/hetzner.com/128304 · https://bex.co/blog/2026/07/13/hetzner-gex44-gpu-pricing-break-even
- Oracle Cloud — camada gratuita (relato de redução em 2026, não confirmado): https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/ · https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm
- Backblaze B2 e Cloudflare R2 — preços: https://upstash.com/blog/backblaze-b2-pricing-explained-2026 · https://tech-insider.org/cloudflare-r2-vs-s3-vs-backblaze-b2-2026
- WhatsApp Business — preço por mensagem no Brasil: https://wizebot.com.br/custo-por-mensagens · https://www.flipdesk.com.br/blog/whatsapp-api-precos-tarifas-brasil-2026
- Asaas — taxas: https://www.asaas.com/precos-e-taxas · https://hackceleration.com/pt/labs/funcionalidades/gateway-de-pagamento-recorrente

## Mercado e concorrência

- Central Vision — planos: https://centralvision.com.br/planos
- Viptech Brain: https://www.viptechsoftware.com.br/brain/
- Intelbras — IA que descreve a cena (R$ 29,90): https://revistasegurancaeletronica.com.br/intelbras-lanca-servico-de-ia-que-descreve-em-tempo-real-o-que-acontece-nas-imagens-captadas-por-cameras/
- Vigi Câmeras: https://www.vigi.com.br/
- Vivo — automonitoramento: https://vivo.com.br/para-voce/produtos-e-servicos/para-casa/casa-inteligente/automonitoramento
- Smart Monitoramento (CFTV monitorado): https://smartmonitoramento.com.br/cftv-monitorado/
- Câmeras Intelbras linha iM (detecção de pessoas, preços): https://loja.intelbras.com.br/camera-video-wi-fi-hd-im1/p · https://www.kabum.com.br/produto/387273/camera-imx-c-black-intelbras-wifi-mibo-full-hd-preta

## Pesquisa de pendências (09/12/2026)

**Modelos de detecção (licenças)**
- RF-DETR, README com a tabela de licenças: https://github.com/roboflow/rf-detr · https://roboflow.com/model-licenses/rf-detr
- RT-DETR (lyuwenyu), LICENSE: https://github.com/lyuwenyu/RT-DETR/blob/main/LICENSE
- YOLOX (Megvii), LICENSE: https://github.com/Megvii-BaseDetection/YOLOX/blob/main/LICENSE
- D-FINE, README (aviso Objects365): https://github.com/Peterande/D-FINE
- TensorFlow Models (MobileNet-SSD), LICENSE: https://github.com/tensorflow/models/blob/master/LICENSE
- YOLOv9 (WongKinYiu), GPL-3.0 segundo agregadores: https://github.com/WongKinYiu/yolov9 · https://awesome.ecosyste.ms/projects/github.com%2FWongKinYiu%2Fyolov9
- YOLO (MultimediaTechLab), LICENSE MIT: https://github.com/MultimediaTechLab/YOLO/blob/main/LICENSE
- Frigate, detectores e modelos recomendados: https://docs.frigate.video/configuration/object_detectors

**Jurídico**
- Decreto 13.012/2026 (Planalto): https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/D13012.htm
- Decreto 13.012/2026 (página da PF): https://www.gov.br/pf/pt-br/assuntos/seguranca-privada/legislacao/leis-decreto-portarias-ins/decretos/decreto-13012-de-09-de-junho-de-2026.pdf/view

**WhatsApp e cobrança**
- Meta, preços da plataforma WhatsApp Business (tabela em BRL, janela de 24 h): https://developers.facebook.com/docs/whatsapp/pricing
- Preço de utilidade no Brasil, fontes de terceiros: https://www.useinvent.com/whatsapp-pricing/brazil · https://www.messagecentral.com/blog/whatsapp-business-api-pricing-brazil
- Asaas, Pix Automático sem custo adicional: https://blog.asaas.com/pix-automatico/
- Asaas, tarifas de Pix: https://www.asaas.com/pix-asaas · https://www.asaas.com/precos-e-taxas

**Gateways (OpenWrt e Anatel)**
- Cudy WR3000 v1, commit de suporte no OpenWrt: https://git.openwrt.org/c9cb6411c1a70516d5922e88c45b338de041baba · fórum: https://forum.openwrt.org/t/support-for-cudy-wr3000/155463
- Cudy, OpenWrt por versão de hardware: https://www.cudy.com/blogs/faq/openwrt-software-download
- Xiaomi 4A Gigabit, wiki OpenWrt (v3 sem suporte): https://openwrt.org/inbox/toh/xiaomi/xiaomi_mi_router_4a_gigabit_edition
- Anatel, como consultar e homologar: https://www.gov.br/pt-br/servicos/homologar-produtos-de-telecomunicacoes-anatel

**Nuvem**
- Oracle, redução da camada gratuita Ampere A1: https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/ · https://linuxiac.com/oracle-quietly-cuts-free-tier-ampere-a1-resources-in-half/
