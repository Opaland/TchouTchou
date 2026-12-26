import '@fontsource-variable/baloo-2'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { brancherHistoire } from './etat/histoire'
import { Garde } from './Garde'
import './style.css'

registerSW({ immediate: true })
brancherHistoire()

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <Garde>
      <App />
    </Garde>
  </StrictMode>,
)
