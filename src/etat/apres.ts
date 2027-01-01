import { create } from 'zustand'

/** Ce qu'on fera après (issue 38), écrit par un grand au début et rappelé à la fin. Gardé le temps de la page, pas plus. */
export const ACTIVITE_MAX = 40
export const activiteDite = (saisie: string) => saisie.replace(/\s+/g, ' ').trim().slice(0, ACTIVITE_MAX)
export const useApres = create<{ activite: string; choisir: (activite: string) => void }>()((set) => ({
  activite: '',
  choisir: (activite) => set({ activite }),
}))
