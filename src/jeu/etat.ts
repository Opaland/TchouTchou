/** Le jeu est-il ouvert, et sur quel circuit ? */
import { create } from 'zustand'
import type { Circuit } from '../domaine/circuit'

interface EtatJeu {
  /** `origine` : le circuit sous lequel ses décors sont gardés, quand des rails ont été échangés sur la fiche. */
  ouvert: { circuit: Circuit | null; origine: Circuit | null } | null
  jouer: (circuit?: Circuit, origine?: Circuit) => void
  quitter: () => void
}

export const useJeu = create<EtatJeu>((set) => ({
  ouvert: null,
  jouer: (circuit, origine) => set({ ouvert: { circuit: circuit ?? null, origine: origine ?? circuit ?? null } }),
  quitter: () => set({ ouvert: null }),
}))
