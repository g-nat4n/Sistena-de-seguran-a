# App no celular na mesma rede (LAN)

Este guia permite abrir o SmartGuard no celular e em outros PCs usando a mesma rede Wi-Fi/LAN do computador servidor.

## Pré-requisitos

- SmartGuard Desktop instalado no computador servidor.
- Computador servidor e celular no mesmo roteador/rede local.
- Firewall do Windows liberando as portas configuradas (padrão: `8080` API e `4173` interface).

## 1) Ativar no servidor

1. No SmartGuard Desktop, abra **Este computador**.
2. Ative **Acesso pela mesma rede (celular/outro PC)**.
3. Confirme a porta da interface LAN (padrão `4173`).
4. Clique em **Salvar** e reinicie o app se solicitado.

## 2) Abrir no celular

Na mesma tela, copie um dos links exibidos, por exemplo:

- `http://192.168.0.15:4173`

Abra esse link no navegador do celular.

## 3) Instalar como app (PWA)

- **Android (Chrome):** menu do navegador -> **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone (Safari):** compartilhar -> **Adicionar à Tela de Início**.

Observação: em rede local via HTTP, alguns recursos do navegador podem variar por aparelho/versão.

## 4) Diagnóstico rápido

- Se não abrir no celular, teste primeiro no navegador de outro PC da mesma rede.
- Verifique se o IP do servidor mudou (DHCP); se mudou, use o novo link.
- Verifique firewall/antivírus bloqueando portas `8080` e `4173`.
- Mantenha o SmartGuard aberto no servidor durante o uso.
