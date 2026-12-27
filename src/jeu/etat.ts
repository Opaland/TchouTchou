/** Le jeu est-il ouvert, et sur quel circuit ? */
import { create } from 'zustand'
import type { Circuit } from '../domaine/circuit'

interface EtatJeu {
  ouvert: { circuit: Circuit | null } | null
  jouer: (circuit?: Circuit) => void
  quitter: () => void
}

export const useJeu = create<EtatJeu>((set) => ({
  ouvert: null,
  jouer: (circuit) => set({ ouvert: { circuit: circuit ?? null } }),
  quitter: () => set({ ouvert: null }),
}))
