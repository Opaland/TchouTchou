/**
 * La dernière version dont les nouveautés ont été vues. Lu au démarrage, avant
 * que l'application n'écrive quoi que ce soit : c'est ce qui distingue une
 * première visite d'un retour.
 */
import { create } from 'zustand'
import { version } from '../../package.json'

export const NOM_VUE = 'tchoutchou-version-vue'
const DONNEES = 'tchoutchou-v1'
/** La version publiée avant que cette carte existe : ceux qui l'ont n'ont rien à y relire. */
const DEJA_ANNONCEE = '1.0.0'

function noter() {
  try {
    window.localStorage.setItem(NOM_VUE, version)
  } catch {
    // Sans stockage, la carte reviendra : rien d'autre ne change.
  }
}

/** Vrai si la famille connaît déjà l'application et n'a pas vu cette version. */
function aMontrer(): boolean {
  try {
    const vue = window.localStorage.getItem(NOM_VUE)
    if (vue === version) return false
    if (vue === null && (version === DEJA_ANNONCEE || window.localStorage.getItem(DONNEES) === null)) {
      noter()
      return false
    }
    return true
  } catch {
    return false
  }
}

export const useVue = create(() => ({ nouveau: typeof window !== 'undefined' && aMontrer() }))

export function toutVu() {
  noter()
  useVue.setState({ nouveau: false })
}
