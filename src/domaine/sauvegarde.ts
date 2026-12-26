import { cotesValides } from './calibrage'
import type { Circuit, Element } from './circuit'
import { COTES_DEFAUT, type Cotes, type Inventaire } from './pieces'
import type { Espace } from './validation'
import { MAX_PIECES, nomPropre } from './partage'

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
  espace: Espace | null
  /** Numéro du lot d'idées en cours : gardé, pour qu'une nouvelle visite ne rejoue pas la précédente. */
  graine: number
  /** Signatures des circuits déjà montrés, du plus ancien au plus récent. */
  dejaVus: string[]
  /** Familles de formes des derniers lots. */
  recentes: string[]
}

export const DONNEES_DEFAUT: Donnees = { inventaire: {}, cotes: COTES_DEFAUT, favoris: [], espace: null, graine: 1, dejaVus: [], recentes: [] }

const SIGNATURE = /^[GDgdLCMN]+$/
const estSignature = (v: unknown): v is string => typeof v === 'string' && v.length >= 4 && v.length <= MAX_PIECES && SIGNATURE.test(v)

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

/** Remet d'aplomb des données lues sur l'appareil : anciennes, incomplètes ou abîmées. */
export function assainir(brut: unknown, maintenant: number = Date.now()): Donnees {
  const o = objet(brut)
  if (!o) return DONNEES_DEFAUT
  return {
    inventaire: inventaire(o.inventaire),
    cotes: cotesValides(o.cotes) ? o.cotes : COTES_DEFAUT,
    favoris: favoris(o.favoris, maintenant),
    espace: espace(o.espace),
    graine: typeof o.graine === 'number' && Number.isInteger(o.graine) && o.graine >= 1 && o.graine < 1e9 ? o.graine : 1,
    dejaVus: signatures(o.dejaVus),
    recentes: familles(o.recentes),
  }
}
