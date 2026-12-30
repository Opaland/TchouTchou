import { create } from 'zustand'
import { useRefus } from './refus'

/** « Appuis lents », dans « Au calme » : gardé sur l'appareil, à part des réglages du train. */
export const CLE_APPUIS_LENTS = 'tchoutchou-appuis-lents-v1'

function lire(): boolean {
  try {
    return localStorage.getItem(CLE_APPUIS_LENTS) === 'oui'
  } catch {
    return false
  }
}

export const useAppuisLents = create(() => ({ lents: lire() }))

export const appuisLents = () => useAppuisLents.getState().lents

export function garderAppuisLents(lents: boolean): void {
  useAppuisLents.setState({ lents })
  try {
    if (lents) localStorage.setItem(CLE_APPUIS_LENTS, 'oui')
    else localStorage.removeItem(CLE_APPUIS_LENTS)
  } catch {
    // Mémoire pleine ou refusée : le réglage vaut pour cette visite seulement, et l'écran le dit.
    useRefus.setState({ refuse: true })
  }
}

// Réglé dans un autre onglet : celui-ci suit.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === CLE_APPUIS_LENTS || e.key === null) useAppuisLents.setState({ lents: lire() })
  })

/** Vrai quand la dernière reprise d'une copie a allumé le réglage : l'annuler l'éteint. */
let allumeParCopie = false

/** Une copie de secours l'allume si elle l'avait ; elle ne l'éteint jamais à qui en a besoin. */
export function reprendreAppuisLents(lents: boolean): void {
  allumeParCopie = lents && !appuisLents()
  if (allumeParCopie) garderAppuisLents(true)
}

export function annulerAppuisLents(): void {
  if (allumeParCopie) garderAppuisLents(false)
  allumeParCopie = false
}
