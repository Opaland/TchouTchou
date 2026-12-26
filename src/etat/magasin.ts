import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Circuit } from '../domaine/circuit'
import type { Cotes, Inventaire } from '../domaine/pieces'
import { COTES_DEFAUT } from '../domaine/pieces'
import { depuisFragment } from '../domaine/partage'
import { marquer, retirer } from '../domaine/montes'
import { assainir, DONNEES_DEFAUT, type Donnees, type Favori } from '../domaine/sauvegarde'
import { retenir, type Proposition } from '../domaine/solveur'
import type { Espace } from '../domaine/validation'

export type Onglet = 'rails' | 'idees' | 'favoris' | 'reglages'

interface Etat extends Donnees {
  onglet: Onglet
  ouvert: Circuit | null
  propositions: Proposition[] | null
  // `graine`, `dejaVus` et `recentes` viennent de `Donnees` : ils sont gardés sur
  // l'appareil. `dejaVus` et `recentes` repartent de zéro quand la caisse, les mesures
  // ou la place changent ; les circuits montés, eux, restent : ils sont dans `favoris`.
  /** La caisse telle qu'elle était avant le dernier ajout de coffret ou le dernier vidage. */
  avant: Inventaire | null
  /**
   * Le dernier « On l'a monté ! » (ou son retrait), tant qu'on peut encore l'annuler.
   * Une fois annulé il reste affiché : rien ne doit bouger sous un doigt qui tape deux fois.
   */
  marquage: { id: string; sens: 'monte' | 'retire'; avant: Favori[]; annule: boolean } | null
  marquerMonte: (c: Circuit) => void
  retirerMonte: (c: Circuit) => void
  annulerMarquage: () => void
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
      avant: null,
      marquage: null,
      marquerMonte: (c) =>
        set((s) => ({ favoris: marquer(s.favoris, c, Date.now()), marquage: { id: c.id, sens: 'monte', avant: s.favoris, annule: false } })),
      retirerMonte: (c) =>
        set((s) => ({ favoris: retirer(s.favoris, c), marquage: { id: c.id, sens: 'retire', avant: s.favoris, annule: false } })),
      annulerMarquage: () =>
        set((s) => (s.marquage && !s.marquage.annule ? { favoris: s.marquage.avant, marquage: { ...s.marquage, annule: true } } : {})),
      annuler: () => set((s) => (s.avant ? { inventaire: s.avant, avant: null, propositions: null, dejaVus: [], recentes: [] } : {})),
      aller: (onglet) => {
        oublierFragment()
        set({ onglet, ouvert: null, marquage: null })
      },
      ouvrir: (ouvert) => {
        if (!ouvert) oublierFragment()
        set({ ouvert, marquage: null })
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
          marquage: null,
          favoris: s.favoris.some((f) => f.circuit.id === c.id)
            ? s.favoris.filter((f) => f.circuit.id !== c.id)
            : [...s.favoris, { circuit: c, ajoute: Date.now() }],
        })),
      definirPropositions: (propositions, graine) =>
        set((s) => (propositions ? { propositions, graine, ...retenir(s, propositions) } : { propositions, graine })),
    }),
    {
      name: 'tchoutchou-v1',
      partialize: (s) => ({
        inventaire: s.inventaire,
        cotes: s.cotes,
        favoris: s.favoris,
        espace: s.espace,
        graine: s.graine,
        dejaVus: s.dejaVus,
        recentes: s.recentes,
      }),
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
