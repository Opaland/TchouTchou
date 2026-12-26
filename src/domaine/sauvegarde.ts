import { cotesValides } from './calibrage'
import type { Circuit, Element } from './circuit'
import { COTES_DEFAUT, type Cotes, type Inventaire } from './pieces'
import { assainirPiece, type Piece } from './piece'
import type { Espace } from './validation'
import { MAX_PIECES, nomPropre } from './partage'

export interface Favori {
  circuit: Circuit
  ajoute: number
}

export interface Donnees {
  inventaire: Inventaire
  cotes: Cotes
  favoris: Favori[]
  /** Le plan de la pièce ; `null` tant qu'elle n'est pas dessinée. */
  piece: Piece | null
}

export const DONNEES_DEFAUT: Donnees = { inventaire: {}, cotes: COTES_DEFAUT, favoris: [], piece: null }

function objet(v: unknown): Record<string, unknown> | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function inventaire(v: unknown): Inventaire {
  const o = objet(v)
  const inv: Inventaire = {}
  if (!o) return inv
  for (const [id, q] of Object.entries(o)) {
    if (typeof q === 'number' && Number.isFinite(q) && q > 0) inv[id] = Math.min(999, Math.floor(q))
  }
  return inv
}

function element(v: unknown): Element | null {
  const o = objet(v)
  if (!o || typeof o.piece !== 'string') return null
  return o.sens === 1 || o.sens === -1 ? { piece: o.piece, sens: o.sens } : { piece: o.piece }
}

function favori(v: unknown): Favori | null {
  const o = objet(v)
  const c = objet(o?.circuit)
  if (!o || !c || typeof c.id !== 'string' || typeof c.nom !== 'string' || !Array.isArray(c.elements)) return null
  const elements = c.elements.map(element)
  if (elements.length === 0 || elements.length > MAX_PIECES || elements.some((e) => e === null)) return null
  return {
    circuit: { id: c.id, nom: nomPropre(c.nom) || 'Circuit', elements: elements as Element[] },
    ajoute: typeof o.ajoute === 'number' ? o.ajoute : 0,
  }
}

/** Ancienne donnée « place libre au sol », d'avant le plan de la pièce. */
function espace(v: unknown): Espace | null {
  const o = objet(v)
  if (!o) return null
  const { largeur, profondeur } = o
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 300 && n <= 20000
  return ok(largeur) && ok(profondeur) ? { largeur, profondeur } : null
}

function favoris(v: unknown): Favori[] {
  if (!Array.isArray(v)) return []
  const vus = new Set<string>()
  return v
    .map(favori)
    .filter((f): f is Favori => f !== null)
    .filter((f) => !vus.has(f.circuit.id) && vus.add(f.circuit.id))
    .slice(0, 200)
}

/** La caisse d'avant le dernier grand changement, ou null s'il n'y en a pas de lisible. */
export function inventaireSain(v: unknown): Inventaire | null {
  return objet(v) ? inventaire(v) : null
}

function ancienneEspace(v: unknown): Piece | null {
  const e = espace(v)
  return e ? { largeur: e.largeur, profondeur: e.profondeur, meubles: [] } : null
}

/** Remet d'aplomb des données lues sur l'appareil : anciennes, incomplètes ou abîmées. */
export function assainir(brut: unknown): Donnees {
  const o = objet(brut)
  if (!o) return DONNEES_DEFAUT
  return {
    inventaire: inventaire(o.inventaire),
    cotes: cotesValides(o.cotes) ? o.cotes : COTES_DEFAUT,
    favoris: favoris(o.favoris),
    piece: assainirPiece(o.piece) ?? ancienneEspace(o.espace),
  }
}
