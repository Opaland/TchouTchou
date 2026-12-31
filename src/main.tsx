// En premier : « déjà venu ? » se lit avant que l'application n'écrive sur l'appareil.
import './etat/vue'
import '@fontsource-variable/baloo-2'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { capterInstallation } from './etat/installation'
import { surveiller } from './etat/maj'
import { Garde } from './Garde'
import { poserGardeCommune } from './vues/appui'
import './style.css'
import './styles/lecture.css'
import './styles/petits-ecrans.css'

// Avant la police et le premier dessin : l'offre d'installer peut arriver plus tôt qu'eux, et ne se répète pas.
capterInstallation()
surveiller()
poserGardeCommune(document)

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
