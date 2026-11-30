# Acesso remoto Intelbras (Tailscale + MediaMTX)

Este guia ativa o acesso remoto às câmeras Intelbras sem expor RTSP na internet.

## Arquitetura

- O PC da empresa roda SmartGuard + API local + Vision local + MediaMTX local.
- As câmeras ficam na LAN da empresa (RTSP privado).
- Celular/PC remoto entra via Tailscale.
- O vídeo remoto é WebRTC (MediaMTX), não RTSP direto.

## Pré-requisitos

- Câmera Intelbras funcionando via RTSP local no SmartGuard.
- Tailscale instalado no PC da empresa.
- Tailscale instalado nos dispositivos autorizados (celular/outro PC).
- SmartGuard Desktop atualizado.

## 1) Ativar Tailscale no PC da empresa

1. Instale o Tailscale.
2. Faça login na conta da empresa.
3. No Admin Console do Tailscale, marque esse PC com uma tag (ex.: `tag:empresa-a-gateway`).

## 2) Definir URL remota do player

No PC da empresa, configure a variável de ambiente antes de abrir o SmartGuard:

- `REMOTE_GATEWAY_ENABLED=true`
- `REMOTE_VIEWER_BASE_URL=http://<nome-ou-ip-tailscale-do-pc>:8889`

Exemplo:

`REMOTE_VIEWER_BASE_URL=http://pc-loja-a.tailnet123.ts.net:8889`

Observação:
- O desktop já sobe o MediaMTX local e cria os caminhos por câmera.
- Sem essa URL, o remoto fica local (`127.0.0.1`) e não funciona fora do PC da loja.

## 3) Fluxo de uso remoto

1. No PC da empresa, deixe o SmartGuard aberto (gateway online).
2. No celular/outro PC, conecte no Tailscale.
3. Abra o SmartGuard (web/PWA) e faça login da empresa.
4. Entre em Monitoramento e abra a câmera.
5. O player remoto usa a URL WebRTC do MediaMTX.

## 4) Isolamento por empresa

Cada empresa deve ter:

- instalação local própria do SmartGuard (banco e usuários próprios)
- gateway próprio (MediaMTX local)
- controle de dispositivos próprios no Tailscale

Recomendação:

- operação pequena: 1 tailnet por empresa
- operação maior: tailnet única com ACL rígida por tags/grupos

Exemplo de ACL (conceito):

- usuários do grupo `empresa-a` só podem acessar `tag:empresa-a-gateway:8080,8090,8889`
- usuários da `empresa-b` não enxergam o gateway da `empresa-a`

## 5) Segurança

- Não abrir porta RTSP (554) na internet.
- Não publicar API/MediaMTX sem Tailscale.
- Não compartilhar conta Tailscale entre empresas.
- Revogar imediatamente dispositivo perdido/roubado.

## 6) Limitações da v1

- O PC da empresa precisa estar ligado.
- Sem TURN público dedicado, redes muito restritivas podem degradar WebRTC.
- App móvel nativo não é obrigatório na v1 (PWA é o caminho mais rápido).

