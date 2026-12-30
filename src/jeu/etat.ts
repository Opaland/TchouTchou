/** Le jeu est-il ouvert, et sur quel circuit ? */
import { create } from 'zustand'
import type { Circuit } from '../domaine/circuit'
import { rendrePlace, retenirPlace } from '../etat/place'

interface EtatJeu {
  /** `origine` : le circuit sous lequel ses décors sont gardés, quand des rails ont été échangés sur la fiche. */
  ouvert: { circuit: Circuit | null; origine: Circuit | null } | null
  jouer: (circuit?: Circuit, origine?: Circuit) => void
  quitter: () => void
  /** Un lien arrive pendant la partie : l'écran qu'il ouvre se place tout seul, l'ancienne hauteur ne vaut plus. */
  ceder: () => void
}

/** L'écran d'où l'on est venu jouer, et le bouton touché : tout se repeint au retour, on les retrouve à ce qu'ils disent. */
let depart = { titre: '', bouton: '' }
const titre = () => document.querySelector('main h1')?.textContent ?? ''

/** Au retour du jeu : la liste est où on l'avait laissée, et le focus sur le bouton touché. */
function revenir() {
  // L'écran n'est plus le même (un lien est arrivé) : il se place tout seul.
  if (titre() !== depart.titre) return
  rendrePlace('jeu')
  if (document.activeElement !== document.body) return
  const ici = [...document.querySelectorAll<HTMLButtonElement>('.appli button')].find((b) => depart.bouton && b.textContent === depart.bouton)
  ici?.focus({ preventScroll: true })
}

export const useJeu = create<EtatJeu>((set) => ({
  ouvert: null,
  jouer: (circuit, origine) => {
    if (typeof document !== 'undefined') {
      const la = document.activeElement
      depart = { titre: titre(), bouton: la instanceof HTMLButtonElement ? (la.textContent ?? '') : '' }
      retenirPlace('jeu', '')
    }
    set({ ouvert: { circuit: circuit ?? null, origine: origine ?? circuit ?? null } })
  },
  quitter: () => {
    set({ ouvert: null })
    if (typeof document !== 'undefined') requestAnimationFrame(revenir)
  },
  ceder: () => set({ ouvert: null }),
}))
