import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Circuit } from '../domaine/circuit'
import type { Cotes, Inventaire } from '../domaine/pieces'
import { COTES_DEFAUT } from '../domaine/pieces'
import { depuisFragment } from '../domaine/partage'
import { assainir, DONNEES_DEFAUT, inventaireSain, type Donnees } from '../domaine/sauvegarde'
import type { Proposition } from '../domaine/solveur'
import type { Piece } from '../domaine/piece'

export type Onglet = 'rails' | 'idees' | 'favoris' | 'reglages'

interface Etat extends Donnees {
  onglet: Onglet
  ouvert: Circuit | null
  propositions: Proposition[] | null
  graine: number
  /** La caisse telle qu'elle était avant le dernier ajout de coffret ou le dernier vidage. */
  avant: Inventaire | null
  annuler: () => void
  /** La pièce telle qu'elle était juste avant d'être effacée. */
  pieceAvant: Piece | null
  remettrePiece: () => void
  aller: (o: Onglet) => void
  ouvrir: (c: Circuit | null) => void
  regler: (id: string, quantite: number) => void
  ajouter: (contenu: Inventaire) => void
  /** Remplace toute la caisse (comptage par photo) ; s'annule comme un ajout. */
  remplacerInventaire: (contenu: Inventaire) => void
  viderInventaire: () => void
  definirCotes: (c: Cotes) => void
  /** `rattrapable` faux : la pièce disparaît sans proposer de la remettre (saisie en cours d'une pièce neuve). */
  definirPiece: (p: Piece | null, rattrapable?: boolean) => void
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
      avant: null,
      annuler: () => set((s) => (s.avant ? { inventaire: s.avant, avant: null, propositions: null } : {})),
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
          return { inventaire, propositions: null, avant: null }
        }),
      ajouter: (contenu) =>
        set((s) => {
          const inventaire = { ...s.inventaire }
          for (const [id, q] of Object.entries(contenu)) inventaire[id] = Math.min(999, (inventaire[id] ?? 0) + q)
          return { inventaire, propositions: null, avant: s.inventaire }
        }),
      remplacerInventaire: (contenu) =>
        set((s) => {
          const inventaire: Inventaire = {}
          for (const [id, q] of Object.entries(contenu)) {
            const n = Math.max(0, Math.min(999, Math.floor(q)))
            if (n > 0) inventaire[id] = n
          }
          return { inventaire, propositions: null, avant: s.inventaire }
        }),
      viderInventaire: () => set((s) => ({ inventaire: {}, propositions: null, avant: s.inventaire })),
      definirCotes: (cotes) => set({ cotes, propositions: null }),
      pieceAvant: null,
      // Effacer la pièce se rattrape : on garde celle d'avant jusqu'à ce qu'une autre soit dessinée.
      definirPiece: (piece, rattrapable = true) => set((s) => ({ piece, propositions: null, pieceAvant: piece ? null : rattrapable ? (s.piece ?? s.pieceAvant) : s.pieceAvant })),
      remettrePiece: () => set((s) => (s.pieceAvant ? { piece: s.pieceAvant, pieceAvant: null, propositions: null } : {})),
      basculerFavori: (c) =>
        set((s) => ({
          favoris: s.favoris.some((f) => f.circuit.id === c.id)
            ? s.favoris.filter((f) => f.circuit.id !== c.id)
            : [...s.favoris, { circuit: c, ajoute: Date.now() }],
        })),
      definirPropositions: (propositions, graine) => set({ propositions, graine }),
    }),
    {
      name: 'tchoutchou-v1',
      // « avant » est gardé aussi : l'annulation d'un remplacement survit à un rechargement.
      partialize: (s) => ({ inventaire: s.inventaire, cotes: s.cotes, favoris: s.favoris, piece: s.piece, avant: s.avant }),
      merge: (lu, actuel) => ({ ...actuel, ...assainir(lu), avant: inventaireSain((lu as { avant?: unknown } | null)?.avant) }),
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
