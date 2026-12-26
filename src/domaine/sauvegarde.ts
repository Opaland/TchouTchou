import { MAX_PIECES_ATELIER, PALETTE } from './atelier'
import { cotesValides } from './calibrage'
import type { Circuit, Element } from './circuit'
import { COTES_DEFAUT, type Cotes, type Inventaire } from './pieces'
import { assainirPiece, type Piece } from './piece'
import type { Espace } from './validation'
import { couperNom, MAX_PIECES, nomPropre } from './partage'

/**
 * Nombre de circuits montrés dont on se souvient : deux cents appuis sur « D'autres idées ».
 * Au-delà, les plus anciens sont oubliés et peuvent revenir sans leur marque « Déjà vu ».
 */
export const MEMOIRE_MAX = 1200
/** Nombre de familles récentes retenues : trois lots. */
export const RECENTES_MAX = 18

/** Un circuit qu'on a monté pour de vrai : quand pour la dernière fois, et combien de fois. */
export interface Monte {
  dernier: number
  fois: number
}

export const FOIS_MAX = 999
/** Au-delà, un circuit gardé ne serait pas relu : on ne promet pas de le garder. */
export const FAVORIS_MAX = 200

export interface Favori {
  circuit: Circuit
  ajoute: number
  /** Absent tant que le circuit n'a pas été monté (et dans les données d'avant cette marque). */
  monte?: Monte
}

export interface Donnees {
  inventaire: Inventaire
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
  /** Numéro du lot d'idées en cours : gardé, pour qu'une nouvelle visite ne rejoue pas la précédente. */
  graine: number
  /** Signatures des circuits déjà montrés, du plus ancien au plus récent. */
  dejaVus: string[]
  /** Familles de formes des derniers lots. */
  recentes: string[]
  /** Le guide de montage commencé : après une pause, il reprend où il en était. */
  enMontage: EnMontage | null
}

/** Où en est le guide de montage d'un circuit, désigné par sa ligne de lettres. */
export interface EnMontage {
  code: string
  /** Le nom du circuit, pour proposer de le reprendre même s'il n'a pas été gardé. */
  nom: string
  /** Nombre de pièces passées, posées ou introuvables. */
  etape: number
  /** Rangs des pièces passées qu'on n'a pas trouvées. */
  absentes: number[]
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

export const DONNEES_DEFAUT: Donnees = {
  inventaire: {},
  cotes: COTES_DEFAUT,
  favoris: [],
  piece: null,
  brouillon: null,
  brouillonAvant: null,
  atelier: false,
  graine: 1,
  dejaVus: [],
  recentes: [],
  enMontage: null,
}

const SIGNATURE = /^[GDgdLCMN]+$/
const estSignatureDe = (v: unknown, min: number): v is string => typeof v === 'string' && v.length >= min && v.length <= MAX_PIECES && SIGNATURE.test(v)
const estSignature = (v: unknown): v is string => estSignatureDe(v, 4)

function signatures(v: unknown): string[] {
  return Array.isArray(v) ? [...new Set(v.filter(estSignature))].slice(-MEMOIRE_MAX) : []
}

function familles(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^[a-z]{1,20}$/.test(x)).slice(-RECENTES_MAX) : []
}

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

/** Dernier instant qu'une date sait représenter. */
const INSTANT_MAX = 8.64e15

function monte(v: unknown, maintenant: number): Monte | null {
  const o = objet(v)
  if (!o) return null
  const { dernier, fois } = o
  if (typeof dernier !== 'number' || !Number.isFinite(dernier) || dernier < 0 || dernier > INSTANT_MAX) return null
  if (typeof fois !== 'number' || !Number.isFinite(fois) || fois < 1) return null
  // Une date venue du futur (horloge déréglée, fichier retouché) resterait « aujourd'hui » pendant des années.
  return { dernier: Math.floor(Math.min(dernier, maintenant)), fois: Math.min(FOIS_MAX, Math.floor(fois)) }
}

function favori(v: unknown, maintenant: number): Favori | null {
  const o = objet(v)
  const c = objet(o?.circuit)
  if (!o || !c || typeof c.id !== 'string' || typeof c.nom !== 'string' || !Array.isArray(c.elements)) return null
  const elements = c.elements.map(element)
  if (elements.length === 0 || elements.length > MAX_PIECES || elements.some((e) => e === null)) return null
  const lu: Favori = {
    circuit: { id: c.id, nom: nomPropre(c.nom) || 'Circuit', elements: elements as Element[] },
    ajoute: typeof o.ajoute === 'number' ? o.ajoute : 0,
  }
  const m = monte(o.monte, maintenant)
  if (m) lu.monte = m
  return lu
}

/** Ancienne donnée « place libre au sol », d'avant le plan de la pièce. */
function espace(v: unknown): Espace | null {
  const o = objet(v)
  if (!o) return null
  const { largeur, profondeur } = o
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 300 && n <= 20000
  return ok(largeur) && ok(profondeur) ? { largeur, profondeur } : null
}

function favoris(v: unknown, maintenant: number): Favori[] {
  if (!Array.isArray(v)) return []
  const vus = new Set<string>()
  return v
    .map((f) => favori(f, maintenant))
    .filter((f): f is Favori => f !== null)
    .filter((f) => !vus.has(f.circuit.id) && vus.add(f.circuit.id))
    .slice(0, FAVORIS_MAX)
}

/** La caisse d'avant le dernier grand changement, ou null s'il n'y en a pas de lisible. */
export function inventaireSain(v: unknown): Inventaire | null {
  return objet(v) ? inventaire(v) : null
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

function enMontage(v: unknown): EnMontage | null {
  const o = objet(v)
  if (!o || !estSignatureDe(o.code, 1)) return null
  const { etape } = o
  if (typeof etape !== 'number' || !Number.isInteger(etape) || etape < 0 || etape > o.code.length) return null
  const absentes = Array.isArray(o.absentes) ? [...new Set(o.absentes.filter((i): i is number => typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < etape))] : []
  return { code: o.code, nom: (typeof o.nom === 'string' && nomPropre(o.nom)) || 'Circuit', etape, absentes: absentes.sort((a, b) => a - b) }
}

/** Remet d'aplomb des données lues sur l'appareil : anciennes, incomplètes ou abîmées. */
export function assainir(brut: unknown, maintenant: number = Date.now()): Donnees {
  const o = objet(brut)
  if (!o) return DONNEES_DEFAUT
  return {
    inventaire: inventaire(o.inventaire),
    cotes: cotesValides(o.cotes) ? o.cotes : COTES_DEFAUT,
    favoris: favoris(o.favoris, maintenant),
    piece: assainirPiece(o.piece) ?? ancienneEspace(o.espace),
    brouillon: brouillon(o.brouillon),
    brouillonAvant: brouillon(o.brouillonAvant),
    atelier: o.atelier === true,
    graine: typeof o.graine === 'number' && Number.isInteger(o.graine) && o.graine >= 1 && o.graine < 1e9 ? o.graine : 1,
    dejaVus: signatures(o.dejaVus),
    recentes: familles(o.recentes),
    enMontage: enMontage(o.enMontage),
  }
}
