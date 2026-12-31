import { create } from 'zustand'
import { useRefus } from './refus'

/**
 * Un réglage oui ou non, gardé sur l'appareil, éteint au départ. `suivre` est appelé à chaque changement, d'où qu'il vienne.
 * Une copie de secours l'allume si elle l'avait ; elle ne l'éteint jamais à qui en a besoin.
 */
export function creerInterrupteur(cle: string, suivre: (actif: boolean) => void = () => {}) {
  const lire = () => {
    try {
      return localStorage.getItem(cle) === 'oui'
    } catch {
      return false
    }
  }
  const use = create(() => ({ actif: lire() }))
  use.subscribe((s) => suivre(s.actif))
  suivre(use.getState().actif)
  const actif = () => use.getState().actif
  const garder = (oui: boolean) => {
    use.setState({ actif: oui })
    try {
      if (oui) localStorage.setItem(cle, 'oui')
      else localStorage.removeItem(cle)
    } catch {
      // Mémoire pleine ou refusée : le réglage vaut pour cette visite seulement, et l'écran le dit.
      useRefus.setState({ refuse: true })
    }
  }
  // Réglé dans un autre onglet : celui-ci suit.
  if (typeof window !== 'undefined')
    window.addEventListener('storage', (e) => {
      if (e.key === cle || e.key === null) use.setState({ actif: lire() })
    })
  /** Vrai quand la dernière reprise d'une copie a allumé le réglage : l'annuler l'éteint. */
  let allumeParCopie = false
  return {
    cle,
    use,
    actif,
    garder,
    reprendre: (oui: boolean) => {
      allumeParCopie = oui && !actif()
      if (allumeParCopie) garder(true)
    },
    annuler: () => {
      if (allumeParCopie) garder(false)
      allumeParCopie = false
    },
  }
}
