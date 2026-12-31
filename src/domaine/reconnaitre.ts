import type { Catalogue } from './circuit'
import type { Cotes, TypePiece } from './pieces'

/** « Quelle est cette pièce ? » (issue 81) : une longueur lue à la règle donne la pièce. Millimètres et degrés. */

/** La règle, l'œil et le bois : une pièce dont la cote est connue tombe à moins de cela, en millimètres. */
export const TOLERANCE_REGLE = 5
/** Une cote relevée sur photo peut elle-même être fausse d'un centimètre : c'est ce que « Mes rails » en dit. */
export const TOLERANCE_PHOTO = 10
/** Rien ne tombe juste : au-delà de cet écart, la pièce la plus proche n'apprend plus rien. */
const VOISINE = 30

export interface Candidate {
  id: string
  /** La mesure moins la longueur attendue : positif, la pièce mesurée est plus longue. */
  ecart: number
}

export interface MesureLue {
  mm: number
  /** Comprise en millimètres : l'écran, qui parle en centimètres, le dit. */
  enMillimetres: boolean
}

/** En dessous, en millimètres, aucun rail n'est si court. */
export const TROP_COURT = 30

/**
 * Texte tapé → mesure, au millimètre près, ou `null` si ce n'en est pas (encore) une. Sans unité, ce sont des
 * centimètres (« 14,4 »), sauf si aucun rail n'est aussi long : « 144 » ne peut être que des millimètres.
 */
export function lireMesure(texte: string, cat: Catalogue): MesureLue | null {
  const lu = /^(\d{1,4}(?:[.,]\d*)?)\s*(mm|cm)?$/i.exec(texte.trim())
  if (!lu) return null
  const n = Number(lu[1]!.replace(',', '.'))
  const plusLong = Math.max(...mesurables(cat).map((p) => p.longueur!))
  const enMillimetres = lu[2] ? lu[2].toLowerCase() === 'mm' : n >= TROP_COURT && n * 10 > plusLong + VOISINE
  const mm = Math.round(enMillimetres ? n : n * 10)
  return mm > 0 ? { mm, enMillimetres } : null
}

const tolerance = (p: TypePiece) => (p.aConfirmer ? TOLERANCE_PHOTO : TOLERANCE_REGLE)

/** Les rails qui se mesurent d'un bout à l'autre : ni courbe, ni pilier, ni tunnel, ni décor. */
const mesurables = (cat: Catalogue) => [...cat.values()].filter((p) => p.voie && (p.longueur ?? 0) > 0)

/** Un rail droit tout simple : rien d'autre que sa longueur ne le distingue. */
export const estSimple = (p: TypePiece) => p.genre === 'droite' && !p.habit

/**
 * Toutes les pièces que cette longueur peut être, les rails droits tout simples d'abord, puis de la plus proche à
 * la plus lointaine. `juste` est faux quand rien ne tombe à la tolérance près : ce sont alors les plus proches.
 */
export function reconnaitre(mm: number, cat: Catalogue): { juste: boolean; candidates: Candidate[] } {
  const toutes = mesurables(cat).map((p) => ({ p, ecart: Math.round((mm - p.longueur!) * 10) / 10 }))
  const ranger = (l: typeof toutes) =>
    [...l].sort((a, b) => Number(estSimple(b.p)) - Number(estSimple(a.p)) || Math.abs(a.ecart) - Math.abs(b.ecart)).map(({ p, ecart }) => ({ id: p.id, ecart }))
  const justes = toutes.filter(({ p, ecart }) => Math.abs(ecart) <= tolerance(p))
  if (justes.length > 0) return { juste: true, candidates: ranger(justes) }
  const moins = Math.min(...toutes.map((t) => Math.abs(t.ecart)))
  // Un rail droit tout simple est bien plus courant qu'une pièce à dessin : le plus proche est toujours du nombre.
  const simple = Math.min(...toutes.filter((t) => estSimple(t.p)).map((t) => Math.abs(t.ecart)))
  const proche = (t: (typeof toutes)[number]) => Math.abs(t.ecart) === moins || (estSimple(t.p) && Math.abs(t.ecart) === simple && simple <= VOISINE)
  return { juste: false, candidates: moins <= VOISINE ? ranger(toutes.filter(proche)) : [] }
}

/**
 * La courbe serrée d'autres marques, que les lots d'occasion appellent aussi « petite courbe » : 45° et 90 mm de
 * rayon au bord intérieur (docs/COFFRETS.md). L'application n'a pas cette pièce ; le gabarit sert à l'écarter.
 */
export const COURBE_SERREE = { rayonInterieur: 90, angle: 45 }

/** Un contour de courbe à imprimer, posé à plat : ses deux bouts en bas, symétrique. Millimètres. */
export interface Gabarit {
  /** L'identifiant de la pièce, ou `null` pour la courbe que l'application ne connaît pas. */
  id: string | null
  /** Rayon du bord extérieur et du bord intérieur. */
  exterieur: number
  interieur: number
  angle: number
  largeur: number
  hauteur: number
}

/** La place utile d'une feuille A4 ou Lettre, marges de l'imprimante déduites. */
export const LARGEUR_FEUILLE = 180

function gabarit(id: string | null, axe: number, angle: number, voie: number): Gabarit {
  const exterieur = axe + voie / 2
  const interieur = axe - voie / 2
  const demi = (angle * Math.PI) / 360
  return { id, exterieur, interieur, angle, largeur: 2 * exterieur * Math.sin(demi), hauteur: exterieur - interieur * Math.cos(demi) }
}

/** Les courbes à distinguer, aux cotes de la famille. */
export function gabarits(c: Cotes): Gabarit[] {
  return [
    gabarit('courbe-grande', c.rayon, c.angleGrande, c.largeur),
    gabarit('courbe-petite', c.rayon, c.anglePetite, c.largeur),
    gabarit(null, COURBE_SERREE.rayonInterieur + c.largeur / 2, COURBE_SERREE.angle, c.largeur),
  ]
}

/** Le contour, en tracé SVG d'une unité par millimètre, coin en haut à gauche à l'origine. */
export function contour(g: Gabarit): string {
  const demi = (g.angle * Math.PI) / 360
  const milieu = g.largeur / 2
  const point = (rayon: number, cote: -1 | 1) => `${(milieu + cote * rayon * Math.sin(demi)).toFixed(2)} ${(g.exterieur - rayon * Math.cos(demi)).toFixed(2)}`
  const arc = (rayon: number, sens: 0 | 1, cote: -1 | 1) => `A${rayon} ${rayon} 0 0 ${sens} ${point(rayon, cote)}`
  return `M${point(g.exterieur, -1)}${arc(g.exterieur, 1, 1)}L${point(g.interieur, 1)}${arc(g.interieur, 0, -1)}Z`
}
