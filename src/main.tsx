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

/** Au-delà, on n'attend plus la police : mieux vaut l'écran dans une police de secours que pas d'écran. */
const ATTENTE_POLICE = 3000

/**
 * La police de l'application avant le premier dessin. Sans cette attente, l'écran se peint d'abord dans la
 * police de secours de l'appareil, plus large, puis se recompose quand la nôtre arrive : un message passe de
 * trois lignes à deux et la palette saute sous le doigt. « aé » désigne le seul fichier des lettres latines.
 */
function policePrete(): Promise<unknown> {
  // Un navigateur sans chargement de polices à la demande (ou un test hors navigateur) n'attend rien.
  if (!document.fonts?.load) return Promise.resolve()
  const chargee = document.fonts.load('1rem "Baloo 2 Variable"', 'aé').catch(() => undefined)
  const tantPis = new Promise((fini) => setTimeout(fini, ATTENTE_POLICE))
  return Promise.race([chargee, tantPis])
}

void policePrete().then(() => {
  createRoot(document.getElementById('racine')!).render(
    <StrictMode>
      <Garde>
        <App />
      </Garde>
    </StrictMode>,
  )
})
