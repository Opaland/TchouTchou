import { MAX_PIECES_ATELIER, PALETTE } from './atelier'
import { cotesValides } from './calibrage'
import type { Circuit, Element } from './circuit'
import { assainirMateriel, MATERIEL_VIDE, type Materiel } from './materiel'
import { COTES_DEFAUT, type Cotes, type Inventaire } from './pieces'
import { assainirPiece, type Piece } from './piece'
import type { Espace } from './validation'
import { couperNom, MAX_PIECES, nomPropre } from './partage'

export interface Favori {
  circuit: Circuit
  ajoute: number
}

export interface Donnees {
  inventaire: Inventaire
  /** Les trains de la famille : locomotives, wagons, voitures. Absent des anciennes sauvegardes. */
  materiel: Materiel
  cotes: Cotes
  favoris: Favori[]
  /** Le plan de la pièce ; `null` tant qu'elle n'est pas dessinée. */
  piece: Piece | null
  /** Le circuit en cours de construction dans l'atelier. */
  brouillon: Brouillon | null
  /** Le brouillon d'avant « Tout effacer » ou d'avant une retouche : il se reprend tant qu'un circuit n'est pas gardé. */
  brouillonAvant: Brouillon | null
  /** Vrai si l'atelier était ouvert : on y revient après un rechargement. */
  atelier: boolean
}

export interface Brouillon {
  elements: Element[]
  nom: string
  /** Les lettres du circuit qu'on retouche : sert à savoir si on y a déjà changé quelque chose. */
  origine?: string
  /** Mis de côté par « Tout effacer » : il attend qu'on le reprenne, et ne revient pas tout seul. */
  efface?: true
}

export const NOM_MAX = 40

export const DONNEES_DEFAUT: Donnees = { inventaire: {}, materiel: MATERIEL_VIDE, cotes: COTES_DEFAUT, favoris: [], piece: null, brouillon: null, brouillonAvant: null, atelier: false }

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

/** Les trains d'avant le dernier grand changement, ou null s'il n'y en a pas de lisibles. */
export function materielSain(v: unknown): Materiel | null {
  return objet(v) ? assainirMateriel(v) : null
}

function ancienneEspace(v: unknown): Piece | null {
  const e = espace(v)
  return e ? { largeur: e.largeur, profondeur: e.profondeur, meubles: [] } : null
}

/** Une pièce de l'atelier : un des huit gestes de la palette, rien d'autre. */
function geste(v: unknown): Element | null {
  const o = objet(v)
  if (!o) return null
  const connus = PALETTE.filter((g) => g.element.piece === o.piece)
  if (connus.length === 0) return null
  // Une droite n'a pas de sens ; une courbe ou une rampe doit en avoir un vrai.
  if (connus[0]!.element.sens === undefined) return { piece: connus[0]!.element.piece }
  const trouve = connus.find((g) => g.element.sens === o.sens)
  return trouve ? { ...trouve.element } : null
}

const ORIGINE_VALIDE = new RegExp(`^[${PALETTE.map((g) => g.cle).join('')}]{1,${MAX_PIECES_ATELIER}}$`)

function brouillon(v: unknown): Brouillon | null {
  const o = objet(v)
  if (!o || !Array.isArray(o.elements)) return null
  const elements = o.elements.map(geste).filter((e): e is Element => e !== null).slice(0, MAX_PIECES_ATELIER)
  const sain: Brouillon = { elements, nom: typeof o.nom === 'string' ? couperNom(o.nom, NOM_MAX) : '' }
  if (typeof o.origine === 'string' && ORIGINE_VALIDE.test(o.origine)) sain.origine = o.origine
  if (o.efface === true) sain.efface = true
  return sain
}

/** Remet d'aplomb des données lues sur l'appareil : anciennes, incomplètes ou abîmées. */
export function assainir(brut: unknown): Donnees {
  const o = objet(brut)
  if (!o) return DONNEES_DEFAUT
  return {
    inventaire: inventaire(o.inventaire),
    materiel: assainirMateriel(o.materiel),
    cotes: cotesValides(o.cotes) ? o.cotes : COTES_DEFAUT,
    favoris: favoris(o.favoris),
    piece: assainirPiece(o.piece) ?? ancienneEspace(o.espace),
    brouillon: brouillon(o.brouillon),
    brouillonAvant: brouillon(o.brouillonAvant),
    atelier: o.atelier === true,
  }
}
