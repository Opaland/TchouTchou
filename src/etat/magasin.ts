import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { versGestes } from '../domaine/atelier'
import type { Circuit, Element } from '../domaine/circuit'
import type { Cotes, Inventaire } from '../domaine/pieces'
import { COTES_DEFAUT } from '../domaine/pieces'
import { depuisFragment, encoder } from '../domaine/partage'
import { assainir, DONNEES_DEFAUT, inventaireSain, NOM_MAX, type Brouillon, type Donnees } from '../domaine/sauvegarde'
import type { Proposition } from '../domaine/solveur'
import type { Espace } from '../domaine/validation'

export type Onglet = 'rails' | 'idees' | 'favoris' | 'reglages'

interface Etat extends Donnees {
  onglet: Onglet
  ouvert: Circuit | null
  propositions: Proposition[] | null
  graine: number
  /** La caisse telle qu'elle était avant le dernier ajout de coffret ou le dernier vidage. */
  avant: Inventaire | null
  annuler: () => void
  aller: (o: Onglet) => void
  ouvrir: (c: Circuit | null) => void
  regler: (id: string, quantite: number) => void
  ajouter: (contenu: Inventaire) => void
  /** Remplace toute la caisse (comptage par photo) ; s'annule comme un ajout. */
  remplacerInventaire: (contenu: Inventaire) => void
  viderInventaire: () => void
  definirCotes: (c: Cotes) => void
  definirEspace: (e: Espace | null) => void
  basculerFavori: (c: Circuit) => void
  definirPropositions: (p: Proposition[] | null, graine: number) => void
  /** Le brouillon tel qu'il était avant d'être effacé ou remplacé : il se rattrape. */
  brouillonAvant: Brouillon | null
  /** Ouvre l'atelier : sur le brouillon en cours, ou sur les pièces d'un circuit à retoucher. */
  ouvrirAtelier: (depuis?: Circuit) => void
  fermerAtelier: () => void
  poser: (pieces: Element[]) => void
  retirer: () => void
  effacerBrouillon: () => void
  reprendreBrouillon: () => void
  nommerBrouillon: (nom: string) => void
  /** Range la boucle finie dans « Mes circuits » et l'ouvre. */
  garderBrouillon: () => void
}

const BROUILLON_VIDE: Brouillon = { elements: [], nom: '' }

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
      definirEspace: (espace) => set({ espace, propositions: null }),
      basculerFavori: (c) =>
        set((s) => ({
          favoris: s.favoris.some((f) => f.circuit.id === c.id)
            ? s.favoris.filter((f) => f.circuit.id !== c.id)
            : [...s.favoris, { circuit: c, ajoute: Date.now() }],
        })),
      definirPropositions: (propositions, graine) => set({ propositions, graine }),
      brouillonAvant: null,
      ouvrirAtelier: (depuis) =>
        set((s) => {
          if (!depuis) return { atelier: true, brouillon: s.brouillon ?? BROUILLON_VIDE }
          const elements = versGestes(depuis.elements)
          const enCours = s.brouillon && s.brouillon.elements.length > 0 ? s.brouillon : null
          // Retoucher un circuit ne fait pas perdre celui qu'on était en train d'inventer.
          const perdu = enCours && encoder({ ...depuis, elements: enCours.elements }) !== encoder({ ...depuis, elements }) ? enCours : null
          return { atelier: true, brouillon: { elements, nom: depuis.nom.slice(0, NOM_MAX) }, brouillonAvant: perdu }
        }),
      fermerAtelier: () => set({ atelier: false }),
      poser: (pieces) =>
        set((s) => {
          const b = s.brouillon ?? BROUILLON_VIDE
          return { brouillon: { ...b, elements: [...b.elements, ...pieces.map((e) => ({ ...e }))] }, brouillonAvant: null }
        }),
      retirer: () =>
        set((s) => (s.brouillon ? { brouillon: { ...s.brouillon, elements: s.brouillon.elements.slice(0, -1) }, brouillonAvant: null } : {})),
      effacerBrouillon: () =>
        set((s) => (s.brouillon && s.brouillon.elements.length > 0 ? { brouillon: BROUILLON_VIDE, brouillonAvant: s.brouillon } : {})),
      reprendreBrouillon: () => set((s) => (s.brouillonAvant ? { brouillon: s.brouillonAvant, brouillonAvant: null } : {})),
      nommerBrouillon: (nom) => set((s) => ({ brouillon: { ...(s.brouillon ?? BROUILLON_VIDE), nom: nom.slice(0, NOM_MAX) } })),
      garderBrouillon: () =>
        set((s) => {
          if (!s.brouillon || s.brouillon.elements.length === 0) return {}
          const maintenant = Date.now()
          const circuit: Circuit = {
            id: `atelier-${maintenant.toString(36)}`,
            nom: s.brouillon.nom.trim() || 'Mon circuit',
            elements: s.brouillon.elements,
          }
          oublierFragment()
          return {
            favoris: [...s.favoris, { circuit, ajoute: maintenant }],
            brouillon: null,
            brouillonAvant: null,
            atelier: false,
            ouvert: circuit,
            onglet: 'favoris',
          }
        }),
    }),
    {
      name: 'tchoutchou-v1',
      // « avant » est gardé aussi : l'annulation d'un remplacement survit à un rechargement.
      partialize: (s) => ({ inventaire: s.inventaire, cotes: s.cotes, favoris: s.favoris, espace: s.espace, avant: s.avant, brouillon: s.brouillon, atelier: s.atelier }),
      merge: (lu, actuel) => {
        const sain = assainir(lu)
        // Un lien partagé passe devant l'atelier resté ouvert.
        return { ...actuel, ...sain, avant: inventaireSain((lu as { avant?: unknown } | null)?.avant), atelier: sain.atelier && !actuel.ouvert }
      },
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
