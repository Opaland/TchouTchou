import { echantillonner, type Catalogue, type Circuit } from './circuit'

/**
 * Le plan de la pièce. Millimètres ; l'origine est le coin en haut à gauche du
 * plan, x vers la droite, y vers le bas, comme à l'écran.
 */

export const GENRES_MEUBLE = ['canape', 'table', 'lit', 'meuble', 'autre'] as const
export type GenreMeuble = (typeof GENRES_MEUBLE)[number]

export const NOMS_MEUBLE: Record<GenreMeuble, string> = {
  canape: 'Canapé',
  table: 'Table',
  lit: 'Lit',
  meuble: 'Meuble',
  autre: 'Autre',
}

/** Taille d'un meuble qu'on vient d'ajouter, avant réglage. */
export const TAILLES_MEUBLE: Record<GenreMeuble, { largeur: number; profondeur: number }> = {
  canape: { largeur: 2000, profondeur: 900 },
  table: { largeur: 1200, profondeur: 800 },
  lit: { largeur: 1400, profondeur: 1900 },
  meuble: { largeur: 1000, profondeur: 400 },
  autre: { largeur: 500, profondeur: 500 },
}

export interface Meuble {
  id: string
  genre: GenreMeuble
  /** Coin en haut à gauche. */
  x: number
  y: number
  largeur: number
  profondeur: number
}

export interface Piece {
  largeur: number
  profondeur: number
  meubles: Meuble[]
}

export const PIECE_MIN = 300
export const PIECE_MAX = 20000
export const MEUBLE_MIN = 100
export const MEUBLES_MAX = 12

const fini = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const borner = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max))

export function dimensionValide(n: unknown): n is number {
  return fini(n) && n >= PIECE_MIN && n <= PIECE_MAX
}

/** Ramène un meuble à une taille possible et à l'intérieur des murs. */
function contenir(m: Meuble, largeurPiece: number, profondeurPiece: number): Meuble {
  const largeur = borner(m.largeur, MEUBLE_MIN, largeurPiece)
  const profondeur = borner(m.profondeur, MEUBLE_MIN, profondeurPiece)
  return { ...m, largeur, profondeur, x: borner(m.x, 0, largeurPiece - largeur), y: borner(m.y, 0, profondeurPiece - profondeur) }
}

function identifiantLibre(pris: Set<string>): string {
  let n = 1
  while (pris.has(`m${n}`)) n++
  return `m${n}`
}

/** Valide et borne une pièce relue sur l'appareil ; `null` si elle n'est pas reprenable. */
export function assainirPiece(v: unknown): Piece | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const { largeur, profondeur } = o
  if (!dimensionValide(largeur) || !dimensionValide(profondeur)) return null
  const meubles: Meuble[] = []
  const pris = new Set<string>()
  for (const brut of Array.isArray(o.meubles) ? o.meubles : []) {
    if (meubles.length >= MEUBLES_MAX) break
    if (typeof brut !== 'object' || brut === null) continue
    const m = brut as Record<string, unknown>
    if (!fini(m.x) || !fini(m.y) || !fini(m.largeur) || !fini(m.profondeur)) continue
    const genre = GENRES_MEUBLE.find((g) => g === m.genre) ?? 'autre'
    const id = typeof m.id === 'string' && m.id.length > 0 && m.id.length <= 20 && !pris.has(m.id) ? m.id : identifiantLibre(pris)
    pris.add(id)
    meubles.push(contenir({ id, genre, x: m.x, y: m.y, largeur: m.largeur, profondeur: m.profondeur }, largeur, profondeur))
  }
  return { largeur, profondeur, meubles }
}

function chevauche(a: Meuble, b: Meuble): boolean {
  return a.x < b.x + b.largeur && b.x < a.x + a.largeur && a.y < b.y + b.profondeur && b.y < a.y + a.profondeur
}

/** Ajoute un meuble à un endroit libre s'il y en a un, sinon au milieu. */
export function ajouterMeuble(piece: Piece, genre: GenreMeuble): Piece {
  if (piece.meubles.length >= MEUBLES_MAX) return piece
  const id = identifiantLibre(new Set(piece.meubles.map((m) => m.id)))
  const base = contenir({ id, genre, x: 0, y: 0, ...TAILLES_MEUBLE[genre] }, piece.largeur, piece.profondeur)
  const milieu = { ...base, x: arrondir((piece.largeur - base.largeur) / 2), y: arrondir((piece.profondeur - base.profondeur) / 2) }
  let choisi = contenir(milieu, piece.largeur, piece.profondeur)
  if (piece.meubles.some((m) => chevauche(m, choisi))) {
    const pas = 100
    recherche: for (let y = 0; y + base.profondeur <= piece.profondeur; y += pas) {
      for (let x = 0; x + base.largeur <= piece.largeur; x += pas) {
        const essai = { ...base, x, y }
        if (!piece.meubles.some((m) => chevauche(m, essai))) {
          choisi = essai
          break recherche
        }
      }
    }
  }
  return { ...piece, meubles: [...piece.meubles, choisi] }
}

function arrondir(mm: number): number {
  return Math.round(mm / 10) * 10
}

export type ReglageMeuble = Partial<Pick<Meuble, 'x' | 'y' | 'largeur' | 'profondeur' | 'genre'>>

/** Déplace, redimensionne ou renomme un meuble, sans le laisser sortir de la pièce. */
export function reglerMeuble(piece: Piece, id: string, reglage: ReglageMeuble): Piece {
  for (const cle of ['x', 'y', 'largeur', 'profondeur'] as const) {
    if (reglage[cle] !== undefined && !fini(reglage[cle])) return piece
  }
  return { ...piece, meubles: piece.meubles.map((m) => (m.id === id ? contenir({ ...m, ...reglage }, piece.largeur, piece.profondeur) : m)) }
}

export function retirerMeuble(piece: Piece, id: string): Piece {
  return { ...piece, meubles: piece.meubles.filter((m) => m.id !== id) }
}

/** Change les dimensions de la pièce ; les meubles restent dedans. */
export function redimensionner(piece: Piece, largeur: number, profondeur: number): Piece {
  return { largeur, profondeur, meubles: piece.meubles.map((m) => contenir(m, largeur, profondeur)) }
}

/**
 * Où poser le circuit. Un point (x, y) du circuit, tel que le plan le dessine
 * (y vers le haut), arrive dans la pièce après un retournement de y, une
 * rotation de `rotation` degrés (sens des aiguilles d'une montre à l'écran)
 * puis une translation de (x, y). En SVG : `translate(x y) rotate(rotation)`.
 */
export interface PoseCircuit {
  x: number
  y: number
  rotation: number
}

export function poser(point: { x: number; y: number }, pose: PoseCircuit): { x: number; y: number } {
  const a = (pose.rotation * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  return { x: pose.x + point.x * cos + point.y * sin, y: pose.y + point.x * sin - point.y * cos }
}

/** D'abord tel quel, puis les quarts de tour, enfin en biais. */
const ROTATIONS = [0, 90, 180, 270, 45, 135, 225, 315]
/** Même pas que `emprise` : à 0° et sans meuble, « tenir » veut dire la même chose qu'avant. */
const PAS_VOIE = 30
const PAS_GRILLE = 50
const CASES_MAX = 40
const EPSILON = 1e-6

interface Obstacle {
  x0: number
  y0: number
  x1: number
  y1: number
}

/**
 * Cherche où poser le circuit dans la pièce sans toucher un mur ni un meuble.
 * On teste la voie elle-même (points de l'axe et demi-largeur), pas seulement
 * sa boîte englobante : un circuit peut contourner un meuble.
 * Déterministe : préfère ne pas tourner, puis rester près du centre.
 */
export function placer(circuit: Circuit, cat: Catalogue, piece: Piece, largeurVoie: number): PoseCircuit | null {
  if (circuit.elements.length === 0) return null
  const pts = echantillonner(circuit, cat, PAS_VOIE)
  const n = pts.length
  const r = largeurVoie / 2
  // Entre deux points, le bord de la voie dépasse un peu des disques : on garde cette flèche en marge.
  const garde = r + (r - Math.sqrt(Math.max(0, r * r - (PAS_VOIE / 2) ** 2)))
  const garde2 = garde * garde
  const { largeur: W, profondeur: H } = piece
  const obstacles: Obstacle[] = []
  for (const m of piece.meubles) {
    if (!fini(m.x) || !fini(m.y) || !fini(m.largeur) || !fini(m.profondeur) || m.largeur <= 0 || m.profondeur <= 0) continue
    if (m.x >= W || m.y >= H || m.x + m.largeur <= 0 || m.y + m.profondeur <= 0) continue
    obstacles.push({ x0: m.x, y0: m.y, x1: m.x + m.largeur, y1: m.y + m.profondeur })
  }
  const us = new Float64Array(n)
  const vs = new Float64Array(n)

  // Un circuit fait de deux moitiés identiques se retrouve tel quel après un demi-tour : inutile de l'essayer deux fois.
  const e = circuit.elements
  const moitie = e.length / 2
  const symetrique = e.length % 2 === 0 && e.every((x, i) => i >= moitie || (x.piece === e[i + moitie]!.piece && (x.sens ?? 1) === (e[i + moitie]!.sens ?? 1)))

  for (const rotation of ROTATIONS) {
    if (symetrique && rotation >= 180) continue
    const a = (rotation * Math.PI) / 180
    // Valeurs exactes aux quarts de tour : pas de 1e-16 qui ferait déborder d'un mur.
    const cos = rotation % 180 === 90 ? 0 : Math.cos(a)
    const sin = rotation % 180 === 0 ? 0 : Math.sin(a)
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
    for (let i = 0; i < n; i++) {
      const p = pts[i]!
      const u = p.x * cos + p.y * sin
      const v = p.x * sin - p.y * cos
      us[i] = u
      vs[i] = v
      if (u < minU) minU = u
      if (u > maxU) maxU = u
      if (v < minV) minV = v
      if (v > maxV) maxV = v
    }
    // Test rapide : la boîte englobante doit tenir entre les murs.
    const jeuX = W - (maxU - minU + 2 * r)
    const jeuY = H - (maxV - minV + 2 * r)
    if (jeuX < -EPSILON || jeuY < -EPSILON) continue
    const x0 = r - minU
    const y0 = r - minV

    const libre = (tx: number, ty: number): boolean => {
      const bx0 = tx + minU - garde, bx1 = tx + maxU + garde, by0 = ty + minV - garde, by1 = ty + maxV + garde
      for (const o of obstacles) {
        // Test rapide : le meuble est hors de la boîte englobante.
        if (o.x0 >= bx1 || o.x1 <= bx0 || o.y0 >= by1 || o.y1 <= by0) continue
        for (let i = 0; i < n; i++) {
          const x = tx + us[i]!
          const y = ty + vs[i]!
          const dx = x < o.x0 ? o.x0 - x : x > o.x1 ? x - o.x1 : 0
          if (dx >= garde) continue
          const dy = y < o.y0 ? o.y0 - y : y > o.y1 ? y - o.y1 : 0
          if (dx * dx + dy * dy < garde2) return false
        }
      }
      return true
    }

    const mx = Math.max(0, jeuX) / 2
    const my = Math.max(0, jeuY) / 2
    if (libre(x0 + mx, y0 + my)) return { x: x0 + mx, y: y0 + my, rotation }
    if (obstacles.length === 0) continue
    const nx = Math.min(CASES_MAX, Math.ceil(Math.max(0, jeuX) / PAS_GRILLE))
    const ny = Math.min(CASES_MAX, Math.ceil(Math.max(0, jeuY) / PAS_GRILLE))
    if (nx === 0 && ny === 0) continue
    // Pour chaque point de la voie et chaque meuble, on raye d'un coup toutes les positions de la
    // grille qui les feraient se toucher (coins comptés carrés : on écarte un peu trop, jamais trop peu).
    const pasX = nx === 0 ? 1 : jeuX / nx
    const pasY = ny === 0 ? 1 : jeuY / ny
    const colonnes = nx + 1
    const raye = new Uint8Array(colonnes * (ny + 1))
    const indices = (bas: number, haut: number, origine: number, pas: number, dernier: number, fixe: number): [number, number] => {
      // Positions p = origine + k·pas (ou la seule position `fixe`) strictement entre bas et haut.
      if (dernier === 0) return fixe > bas && fixe < haut ? [0, 0] : [1, 0]
      return [Math.max(0, Math.floor((bas - origine) / pas) + 1), Math.min(dernier, Math.ceil((haut - origine) / pas) - 1)]
    }
    for (const o of obstacles) {
      for (let i = 0; i < n; i++) {
        const [i0, i1] = indices(o.x0 - garde - us[i]!, o.x1 + garde - us[i]!, x0, pasX, nx, x0 + mx)
        if (i0 > i1) continue
        const [j0, j1] = indices(o.y0 - garde - vs[i]!, o.y1 + garde - vs[i]!, y0, pasY, ny, y0 + my)
        for (let j = j0; j <= j1; j++) raye.fill(1, j * colonnes + i0, j * colonnes + i1 + 1)
      }
    }
    // La position libre la plus proche du centre ; à distance égale, l'ordre de la grille départage.
    let meilleure = -1
    let distance = Infinity
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        if (raye[j * colonnes + i]) continue
        const dx = nx === 0 ? 0 : i * pasX - mx
        const dy = ny === 0 ? 0 : j * pasY - my
        const d = dx * dx + dy * dy
        if (d < distance) {
          distance = d
          meilleure = j * colonnes + i
        }
      }
    }
    if (meilleure >= 0) {
      const i = meilleure % colonnes
      const j = (meilleure - i) / colonnes
      return { x: x0 + (nx === 0 ? mx : i * pasX), y: y0 + (ny === 0 ? my : j * pasY), rotation }
    }
  }
  return null
}

/** Ce qu'il a fallu faire pour que le circuit tienne ; `null` s'il est posé tel quel. */
export function phrasePose(rotation: number): string | null {
  const a = ((rotation % 360) + 360) % 360
  if (a === 0) return null
  if (a === 180) return 'Tourné d’un demi-tour pour tenir.'
  if (a % 90 === 0) return 'Tourné d’un quart de tour pour tenir.'
  return 'Posé en biais pour tenir.'
}
