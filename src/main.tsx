import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './ui/App'
import { ensureStartDay, requestPersistentStorage } from './db'
import './ui/style.css'

registerSW({ immediate: true })
requestPersistentStorage()
ensureStartDay()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
