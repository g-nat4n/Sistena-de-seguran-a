/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  /** 'true' libera o envio por WhatsApp no painel (issue P9). Padrão: em espera. */
  readonly VITE_WHATSAPP_LIBERADO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
