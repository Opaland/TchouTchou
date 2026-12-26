import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { versGestes } from '../domaine/atelier'
import type { Circuit, Element } from '../domaine/circuit'
import type { Cotes, Inventaire } from '../domaine/pieces'
import { COTES_DEFAUT } from '../domaine/pieces'
import { couperNom, depuisFragment, lettre, nomPropre } from '../domaine/partage'
import { assainir, DONNEES_DEFAUT, inventaireSain, NOM_MAX, type Brouillon, type Donnees } from '../domaine/sauvegarde'
import type { Proposition } from '../domaine/solveur'
import { assainirPiece, type Piece } from '../domaine/piece'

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
  /** Ouvre l'atelier : sur le brouillon en cours, ou sur les pièces d'un circuit à retoucher. */
  ouvrirAtelier: (depuis?: Circuit) => void
  fermerAtelier: () => void
  poser: (pieces: Element[]) => void
  /** Retire la dernière pièce, ou les `combien` dernières. */
  retirer: (combien?: number) => void
  effacerBrouillon: () => void
  reprendreBrouillon: () => void
  nommerBrouillon: (nom: string) => void
  /** Range la boucle finie dans « Mes circuits » et l'ouvre. */
  garderBrouillon: () => void
}

const BROUILLON_VIDE: Brouillon = { elements: [], nom: '' }

const lettres = (elements: Element[]) => elements.map(lettre).join('')

/**
 * Le brouillon, s'il y a vraiment un circuit en cours : au moins une pièce, et
 * autre chose que la copie intacte du circuit qu'on a ouvert pour le retoucher.
 */
export function brouillonEnCours(b: Brouillon | null): Brouillon | null {
  if (!b || b.elements.length === 0) return null
  return b.origine !== undefined && b.origine === lettres(b.elements) ? null : b
}

const lienPresent = () => typeof window !== 'undefined' && /[#&]circuit=/.test(window.location.hash)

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
      ouvrirAtelier: (depuis) =>
        set((s) => {
          if (!depuis) return { atelier: true, brouillon: s.brouillon ?? BROUILLON_VIDE }
          const elements = versGestes(depuis.elements)
          const origine = lettres(elements)
          // Retoucher un circuit ne fait pas perdre celui qu'on était en train d'inventer : il est mis de côté.
          const enCours = brouillonEnCours(s.brouillon)
          const perdu = enCours && lettres(enCours.elements) !== origine ? enCours : null
          // S'il n'y a rien de neuf à mettre de côté, celui qui y était (après « Tout effacer ») y reste.
          return { atelier: true, brouillon: { elements, nom: couperNom(depuis.nom, NOM_MAX), origine }, brouillonAvant: perdu ?? s.brouillonAvant }
        }),
      fermerAtelier: () =>
        set((s) => {
          // Une copie à laquelle on n'a rien changé n'est pas un circuit en cours : on rend la place à celui d'avant.
          const intact = s.brouillon !== null && s.brouillon.elements.length > 0 && brouillonEnCours(s.brouillon) === null
          if (!intact) return { atelier: false }
          // Celui qu'on a effacé ne revient pas tout seul : il attend toujours « Reprendre mon circuit ».
          return s.brouillonAvant?.efface ? { atelier: false, brouillon: null } : { atelier: false, brouillon: s.brouillonAvant, brouillonAvant: null }
        }),
      poser: (pieces) =>
        set((s) => {
          const b = s.brouillon ?? BROUILLON_VIDE
          return { brouillon: { ...b, elements: [...b.elements, ...pieces.map((e) => ({ ...e }))] } }
        }),
      retirer: (combien = 1) =>
        set((s) => (s.brouillon ? { brouillon: { ...s.brouillon, elements: s.brouillon.elements.slice(0, Math.max(0, s.brouillon.elements.length - Math.max(1, combien))) } } : {})),
      effacerBrouillon: () =>
        set((s) => (s.brouillon && s.brouillon.elements.length > 0 ? { brouillon: BROUILLON_VIDE, brouillonAvant: { ...s.brouillon, efface: true } } : {})),
      // Un échange : ce qu'on quitte prend la place de ce qu'on reprend, rien n'est perdu.
      reprendreBrouillon: () =>
        set((s) => {
          if (!s.brouillonAvant) return {}
          const repris: Brouillon = { ...s.brouillonAvant }
          delete repris.efface
          return { brouillon: repris, brouillonAvant: s.brouillon && s.brouillon.elements.length > 0 ? { ...s.brouillon, efface: true } : null }
        }),
      nommerBrouillon: (nom) => set((s) => ({ brouillon: { ...(s.brouillon ?? BROUILLON_VIDE), nom: couperNom(nom, NOM_MAX) } })),
      garderBrouillon: () =>
        set((s) => {
          if (!s.brouillon || s.brouillon.elements.length === 0) return {}
          const maintenant = Date.now()
          const nom = nomPropre(s.brouillon.nom, NOM_MAX) || 'Mon circuit'
          const code = lettres(s.brouillon.elements)
          // Le même circuit sous le même nom est déjà gardé : on le rouvre, sans en faire un second.
          const deja = s.favoris.find((f) => f.circuit.nom === nom && lettres(f.circuit.elements) === code)
          const circuit: Circuit = deja?.circuit ?? { id: `atelier-${maintenant.toString(36)}`, nom, elements: s.brouillon.elements }
          oublierFragment()
          return {
            favoris: deja ? s.favoris : [...s.favoris, { circuit, ajoute: maintenant }],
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
      // « avant » et « pieceAvant » sont gardés aussi : l'annulation d'un remplacement et la pièce effacée survivent à un rechargement.
      partialize: (s) => ({ inventaire: s.inventaire, cotes: s.cotes, favoris: s.favoris, piece: s.piece, pieceAvant: s.pieceAvant, avant: s.avant, brouillon: s.brouillon, brouillonAvant: s.brouillonAvant, atelier: s.atelier }),
      merge: (lu, actuel) => {
        const sain = assainir(lu)
        // Un lien partagé, lisible ou abîmé, passe devant l'atelier resté ouvert.
        const atelier = sain.atelier && !lienPresent()
        // L'atelier retrouvé au rechargement se quitte vers « Mes circuits », là où le brouillon attend.
        const brut = lu as { avant?: unknown; pieceAvant?: unknown } | null
        // La pièce effacée n'est proposée que s'il n'y a pas de pièce, et relue comme elle : bornée, meubles entre les murs.
        const pieceAvant = sain.piece ? null : assainirPiece(brut?.pieceAvant)
        return { ...actuel, ...sain, avant: inventaireSain(brut?.avant), pieceAvant, atelier, onglet: atelier ? 'favoris' : actuel.onglet }
      },
    },
  ),
)

export { COTES_DEFAUT }

// Un second lien ouvert dans l'application déjà chargée montre aussi son circuit.
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const circuit = depuisFragment(window.location.hash)
    // Il passe devant l'atelier ; le brouillon, lui, reste gardé.
    if (circuit) useMagasin.setState({ ouvert: circuit, atelier: false })
  })
}
