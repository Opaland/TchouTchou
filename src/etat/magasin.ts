import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Circuit } from '../domaine/circuit'
import type { Cotes, Inventaire } from '../domaine/pieces'
import { COTES_DEFAUT } from '../domaine/pieces'
import { depuisFragment } from '../domaine/partage'
import { garder, marquer, oublier, reprendre, retirer, type Oubli } from '../domaine/montes'
import { assainir, DONNEES_DEFAUT, type Donnees, type Favori } from '../domaine/sauvegarde'
import { retenir, type Proposition } from '../domaine/solveur'
import type { Espace } from '../domaine/validation'

export type Onglet = 'rails' | 'idees' | 'favoris' | 'reglages'

interface Etat extends Donnees {
  onglet: Onglet
  ouvert: Circuit | null
  propositions: Proposition[] | null
  // `graine`, `dejaVus` et `recentes` viennent de `Donnees` : ils sont gardés sur
  // l'appareil. `dejaVus` et `recentes` ne repartent de zéro que si les mesures ou la
  // place retenue changent vraiment. Quand la caisse change ils restent : un rail de plus
  // ne doit pas faire revenir ce qui a été montré, et le solveur écarte de lui-même ce
  // qui ne se monte plus. Les circuits montés, eux, sont dans `favoris`.
  /** La caisse telle qu'elle était avant le dernier ajout de coffret ou le dernier vidage. */
  avant: Inventaire | null
  /**
   * Le dernier « On l'a monté ! » (ou son retrait), tant qu'on peut encore l'annuler.
   * Une fois annulé il reste affiché : rien ne doit bouger sous un doigt qui tape deux fois.
   * « plein » : la boîte est pleine, le circuit n'a pas pu y entrer.
   */
  marquage: { id: string; sens: 'monte' | 'retire' | 'plein'; avant: Favori[]; avantOublies: Oubli[]; annule: boolean } | null
  /** Les circuits qu'on vient de ne plus garder : « Garder » les reprend avec leur histoire, tant qu'on ne change pas d'onglet. */
  oublies: Oubli[]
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
      oublies: [],
      marquerMonte: (c) =>
        set((s) => {
          // Un circuit qu'on vient de ne plus garder revient d'abord avec son compte.
          const base = reprendre(s.favoris, s.oublies, c) ?? { favoris: s.favoris, oublies: s.oublies }
          const favoris = marquer(base.favoris, c, Date.now())
          const marquage = { id: c.id, avant: s.favoris, avantOublies: s.oublies, annule: false }
          if (favoris === base.favoris) return { marquage: { ...marquage, sens: 'plein' } }
          return { favoris, oublies: base.oublies, marquage: { ...marquage, sens: 'monte' } }
        }),
      retirerMonte: (c) =>
        set((s) => ({ favoris: retirer(s.favoris, c), marquage: { id: c.id, sens: 'retire', avant: s.favoris, avantOublies: s.oublies, annule: false } })),
      annulerMarquage: () =>
        set((s) =>
          s.marquage && !s.marquage.annule && s.marquage.sens !== 'plein'
            ? { favoris: s.marquage.avant, oublies: s.marquage.avantOublies, marquage: { ...s.marquage, annule: true } }
            : {},
        ),
      annuler: () => set((s) => (s.avant ? { inventaire: s.avant, avant: null, propositions: null } : {})),
      aller: (onglet) => {
        oublierFragment()
        set({ onglet, ouvert: null, marquage: null, oublies: [] })
      },
      ouvrir: (ouvert) => {
        if (!ouvert) oublierFragment()
        set({ ouvert, marquage: null })
      },
      regler: (id, quantite) =>
        set((s) => {
          const inventaire = { ...s.inventaire }
          const q = Math.max(0, Math.min(999, Math.floor(quantite)))
          // La même quantité : rien à recalculer.
          if (q === (s.inventaire[id] ?? 0)) return {}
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
      viderInventaire: () => set((s) => ({ inventaire: {}, propositions: null, avant: s.inventaire })),
      definirCotes: (cotes) =>
        set((s) => ((Object.keys(cotes) as Array<keyof Cotes>).every((cle) => cotes[cle] === s.cotes[cle]) ? {} : { cotes, propositions: null, dejaVus: [], recentes: [] })),
      // Un chiffre tapé dans la place (« 2 » avant « 200 ») la laisse vide : rien n'a changé, rien n'est oublié.
      definirEspace: (espace) =>
        set((s) =>
          espace?.largeur === s.espace?.largeur && espace?.profondeur === s.espace?.profondeur ? {} : { espace, propositions: null, dejaVus: [], recentes: [] },
        ),
      basculerFavori: (c) =>
        set((s) => {
          const retrait = oublier(s.favoris, s.oublies, c)
          if (retrait.favoris !== s.favoris) return { ...retrait, marquage: null }
          const repris = reprendre(s.favoris, s.oublies, c)
          if (repris) return { ...repris, marquage: null }
          const favoris = garder(s.favoris, c, Date.now())
          if (favoris !== s.favoris) return { favoris, marquage: null }
          return { marquage: { id: c.id, sens: 'plein', avant: s.favoris, avantOublies: s.oublies, annule: false } }
        }),
      definirPropositions: (propositions, graine) =>
        // Un nouveau lot est demandé : l'avis de boîte pleine posé sur une carte s'en va avec elle.
        set((s) => (propositions ? { propositions, graine, ...retenir(s, propositions) } : { propositions, graine, marquage: null })),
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
