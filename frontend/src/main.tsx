import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:'
const isElectronBuild = import.meta.env.BASE_URL === './'
const isCapacitorNative =
  typeof window !== 'undefined' &&
  Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.())

// Service worker quebra no Electron/Capacitor e pode deixar a tela branca
if (!isFileProtocol && !isElectronBuild && !isCapacitorNative) {
  void import('virtual:pwa-register').then(({ registerSW }) => {
    registerSW({ immediate: true })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
