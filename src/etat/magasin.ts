import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Circuit } from '../domaine/circuit'
import type { Cotes, Inventaire } from '../domaine/pieces'
import { COTES_DEFAUT } from '../domaine/pieces'
import { depuisFragment } from '../domaine/partage'
import { assainir, DONNEES_DEFAUT, type Donnees } from '../domaine/sauvegarde'
import type { Proposition } from '../domaine/solveur'
import type { Espace } from '../domaine/validation'

export type Onglet = 'rails' | 'idees' | 'favoris' | 'reglages'

interface Etat extends Donnees {
  onglet: Onglet
  ouvert: Circuit | null
  propositions: Proposition[] | null
  graine: number
  /**
   * Signatures des circuits déjà proposés depuis que la caisse, les mesures ou
   * la place ont changé : « D'autres idées » ne les ressort pas. Non gardé sur l'appareil.
   */
  dejaVus: string[]
  /** Familles de formes du dernier lot : le suivant en préfère d'autres. */
  recentes: string[]
  /** La caisse telle qu'elle était avant le dernier ajout de coffret ou le dernier vidage. */
  avant: Inventaire | null
  annuler: () => void
  aller: (o: Onglet) => void
  ouvrir: (c: Circuit | null) => void
  regler: (id: string, quantite: number) => void
  ajouter: (contenu: Inventaire) => void
  viderInventaire: () => void
  definirCotes: (c: Cotes) => void
  definirEspace: (e: Espace | null) => void
  basculerFavori: (c: Circuit) => void
  definirPropositions: (p: Proposition[] | null, graine: number) => void
}

function oublierFragment() {
  if (typeof window !== 'undefined' && window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
}

export const useMagasin = create<Etat>()(
  persist(
    (set) => ({
      ...DONNEES_DEFAUT,
      onglet: 'rails',
      // Un lien partagé ouvre directement son circuit.
      ouvert: typeof window === 'undefined' ? null : depuisFragment(window.location.hash),
      propositions: null,
      graine: 1,
      dejaVus: [],
      recentes: [],
      avant: null,
      annuler: () => set((s) => (s.avant ? { inventaire: s.avant, avant: null, propositions: null, dejaVus: [], recentes: [] } : {})),
      aller: (onglet) => {
        oublierFragment()
        set({ onglet, ouvert: null })
      },
      ouvrir: (ouvert) => {
        if (!ouvert) oublierFragment()
        set({ ouvert })
      },
      regler: (id, quantite) =>
        set((s) => {
          const inventaire = { ...s.inventaire }
          const q = Math.max(0, Math.min(999, Math.floor(quantite)))
          if (q > 0) inventaire[id] = q
          else delete inventaire[id]
          return { inventaire, propositions: null, dejaVus: [], recentes: [], avant: null }
        }),
      ajouter: (contenu) =>
        set((s) => {
          const inventaire = { ...s.inventaire }
          for (const [id, q] of Object.entries(contenu)) inventaire[id] = Math.min(999, (inventaire[id] ?? 0) + q)
          return { inventaire, propositions: null, dejaVus: [], recentes: [], avant: s.inventaire }
        }),
      viderInventaire: () => set((s) => ({ inventaire: {}, propositions: null, dejaVus: [], recentes: [], avant: s.inventaire })),
      definirCotes: (cotes) => set({ cotes, propositions: null, dejaVus: [], recentes: [] }),
      definirEspace: (espace) => set({ espace, propositions: null, dejaVus: [], recentes: [] }),
      basculerFavori: (c) =>
        set((s) => ({
          favoris: s.favoris.some((f) => f.circuit.id === c.id)
            ? s.favoris.filter((f) => f.circuit.id !== c.id)
            : [...s.favoris, { circuit: c, ajoute: Date.now() }],
        })),
      definirPropositions: (propositions, graine) =>
        set((s) => {
          if (!propositions) return { propositions, graine }
          const cles = propositions.map((p) => p.circuit.id)
          // Le solveur a dû ressortir un circuit déjà vu : tout a été montré, on repart de ce lot.
          const toutVu = propositions.some((p) => p.dejaVue)
          return { propositions, graine, dejaVus: toutVu ? cles : [...new Set([...s.dejaVus, ...cles])], recentes: propositions.map((p) => p.famille) }
        }),
    }),
    {
      name: 'tchoutchou-v1',
      partialize: (s) => ({ inventaire: s.inventaire, cotes: s.cotes, favoris: s.favoris, espace: s.espace }),
      merge: (lu, actuel) => ({ ...actuel, ...assainir(lu) }),
    },
  ),
)

export { COTES_DEFAUT }

// Un second lien ouvert dans l'application déjà chargée montre aussi son circuit.
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const circuit = depuisFragment(window.location.hash)
    if (circuit) useMagasin.setState({ ouvert: circuit })
  })
}
