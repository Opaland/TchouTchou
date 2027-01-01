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

/**
 * Vrai si les deux pièces offrent le même sol : mêmes murs, mêmes meubles aux mêmes endroits.
 * Le genre d'un meuble (canapé, table) ne compte pas : il ne change pas ce qui tient.
 */
export function memeSol(a: Piece | null, b: Piece | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  if (a.largeur !== b.largeur || a.profondeur !== b.profondeur || a.meubles.length !== b.meubles.length) return false
  const cle = (m: Meuble) => `${m.x} ${m.y} ${m.largeur} ${m.profondeur}`
  const dans = b.meubles.map(cle).sort()
  return a.meubles.map(cle).sort().every((c, i) => c === dans[i])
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

/**
 * Texte tapé en centimètres → millimètres, ou `null` si ce n'est pas (encore) une mesure.
 * Des chiffres, puis au besoin une virgule ou un point et des chiffres : ni « 1e3 » ni « 0x40 ».
 */
export function lireCm(texte: string): number | null {
  const t = texte.trim()
  return /^\d+([.,]\d*)?$/.test(t) ? Math.round(Number(t.replace(',', '.')) * 10) : null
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

/** Les bouts de sol que deux meubles prennent en même temps. */
export function recouvrements(piece: Piece): Array<{ a: Meuble; b: Meuble; x: number; y: number; largeur: number; profondeur: number }> {
  return piece.meubles.flatMap((a, i) =>
    piece.meubles.slice(i + 1).flatMap((b) => {
      if (!chevauche(a, b)) return []
      const x = Math.max(a.x, b.x)
      const y = Math.max(a.y, b.y)
      return [{ a, b, x, y, largeur: Math.min(a.x + a.largeur, b.x + b.largeur) - x, profondeur: Math.min(a.y + a.profondeur, b.y + b.profondeur) - y }]
    }),
  )
}

/** Ajoute un meuble à un endroit libre s'il y en a un, sinon là où il en recouvre le moins : jamais tous en pile au milieu. */
export function ajouterMeuble(piece: Piece, genre: GenreMeuble): Piece {
  if (piece.meubles.length >= MEUBLES_MAX) return piece
  const id = identifiantLibre(new Set(piece.meubles.map((m) => m.id)))
  const base = contenir({ id, genre, x: 0, y: 0, ...TAILLES_MEUBLE[genre] }, piece.largeur, piece.profondeur)
  const milieu = { ...base, x: arrondir((piece.largeur - base.largeur) / 2), y: arrondir((piece.profondeur - base.profondeur) / 2) }
  let choisi = contenir(milieu, piece.largeur, piece.profondeur)
  if (piece.meubles.some((m) => chevauche(m, choisi))) {
    const pas = 100
    const couvert = (m: Meuble) =>
      piece.meubles.reduce((s, o) => s + Math.max(0, Math.min(m.x + m.largeur, o.x + o.largeur) - Math.max(m.x, o.x)) * Math.max(0, Math.min(m.y + m.profondeur, o.y + o.profondeur) - Math.max(m.y, o.y)), 0)
    let moins = couvert(choisi)
    recherche: for (let y = 0; y + base.profondeur <= piece.profondeur; y += pas) {
      for (let x = 0; x + base.largeur <= piece.largeur; x += pas) {
        const essai = { ...base, x, y }
        const cache = couvert(essai)
        if (cache < moins) {
          choisi = essai
          moins = cache
          if (cache === 0) break recherche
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

/**
 * Amène le milieu d'un meuble là où l'on a touché, au centimètre, sans le laisser traverser un mur : touché près
 * d'un bord, le sol le range contre ce bord. La même pièce, telle quelle, s'il n'y a rien à bouger.
 */
export function amenerMeuble(piece: Piece, id: string, ou: { x: number; y: number }): Piece {
  const m = piece.meubles.find((x) => x.id === id)
  if (!m) return piece
  const suite = reglerMeuble(piece, id, { x: arrondir(ou.x - m.largeur / 2), y: arrondir(ou.y - m.profondeur / 2) })
  return memeSol(piece, suite) ? piece : suite
}

/**
 * Tourne un meuble d'un quart de tour autour de son centre, sans changer sa taille.
 * `null` quand, tourné, il ne tient plus entre les murs : on ne le rabote pas.
 */
export function tournerMeuble(piece: Piece, id: string): Piece | null {
  const m = piece.meubles.find((x) => x.id === id)
  if (!m || m.profondeur > piece.largeur || m.largeur > piece.profondeur) return null
  const tourne = { ...m, largeur: m.profondeur, profondeur: m.largeur, x: m.x + (m.largeur - m.profondeur) / 2, y: m.y + (m.profondeur - m.largeur) / 2 }
  return { ...piece, meubles: piece.meubles.map((x) => (x.id === id ? contenir(tourne, piece.largeur, piece.profondeur) : x)) }
}

/** Vrai si ce meuble en recouvre un autre, même en partie. */
export function recouvreUnAutre(piece: Piece, id: string): boolean {
  const m = piece.meubles.find((x) => x.id === id)
  return m !== undefined && piece.meubles.some((x) => x.id !== id && chevauche(x, m))
}

/** Son rang parmi les meubles du même genre, à partir de 1 ; `null` s'il est seul du sien. */
export function rangMeuble(piece: Piece, meuble: Meuble): number | null {
  const memes = piece.meubles.filter((m) => m.genre === meuble.genre)
  const rang = memes.findIndex((m) => m.id === meuble.id)
  return memes.length > 1 && rang >= 0 ? rang + 1 : null
}

/** « Table », ou « Table 2 » quand la pièce en compte plusieurs : chaque meuble a un nom à lui. */
export function nomMeuble(piece: Piece, meuble: Meuble): string {
  const rang = rangMeuble(piece, meuble)
  return rang ? `${NOMS_MEUBLE[meuble.genre]} ${rang}` : NOMS_MEUBLE[meuble.genre]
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

/** La place que prend le circuit une fois tourné de `rotation` degrés, voie comprise. */
export function encombrement(circuit: Circuit, cat: Catalogue, rotation: number, largeurVoie: number): { largeur: number; profondeur: number } {
  const pts = echantillonner(circuit, cat, PAS_VOIE)
  if (pts.length === 0) return { largeur: 0, profondeur: 0 }
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
  for (const p of pts) {
    const { x, y } = poser(p, { x: 0, y: 0, rotation })
    if (x < minU) minU = x
    if (x > maxU) maxU = x
    if (y < minV) minV = y
    if (y > maxV) maxV = y
  }
  return { largeur: maxU - minU + largeurVoie, profondeur: maxV - minV + largeurVoie }
}

/** D'abord tel quel, puis les quarts de tour, enfin en biais. */
const ROTATIONS = [0, 90, 180, 270, 45, 135, 225, 315]
/** Même pas que `emprise` : à 0° et sans meuble, « tenir » veut dire la même chose qu'avant. */
const PAS_VOIE = 30
const PAS_GRILLE = 50
const CASES_MAX = 40
const EPSILON = 1e-6
/** Jeu laissé entre la voie et le meuble contre lequel on la colle : de quoi absorber les arrondis. */
const JEU_COLLE = 1e-6

/** Vrai si le circuit, posé exactement là, ne sort pas des murs et ne touche aucun meuble. */
export function tientIci(circuit: Circuit, cat: Catalogue, piece: Piece, largeurVoie: number, pose: PoseCircuit): boolean {
  const r = largeurVoie / 2
  const garde = r + (r - Math.sqrt(Math.max(0, r * r - (PAS_VOIE / 2) ** 2)))
  return echantillonner(circuit, cat, PAS_VOIE).every((p) => {
    const { x, y } = poser(p, pose)
    if (x < r - EPSILON || y < r - EPSILON || x > piece.largeur - r + EPSILON || y > piece.profondeur - r + EPSILON) return false
    return piece.meubles.every((m) => Math.hypot(Math.max(m.x - x, 0, x - m.x - m.largeur), Math.max(m.y - y, 0, y - m.y - m.profondeur)) >= garde)
  })
}

/** Positions triées sur un axe : la grille régulière (ou la seule position centrée), puis celles de `collees` qui tiennent entre les murs. */
function positions(origine: number, jeu: number, cases: number, milieu: number, collees: number[]): { coord: number[]; grille: Uint8Array } {
  if (cases === 0) return { coord: [origine + milieu], grille: new Uint8Array([1]) }
  const pas = jeu / cases
  const toutes: Array<[number, 0 | 1]> = []
  for (let k = 0; k <= cases; k++) toutes.push([origine + k * pas, 1])
  for (const c of collees) if (c >= origine && c <= origine + jeu) toutes.push([c, 0])
  // À position égale, celle de la grille passe devant.
  toutes.sort((a, b) => a[0] - b[0] || b[1] - a[1])
  const coord: number[] = []
  const grille: number[] = []
  for (const [c, g] of toutes) {
    if (coord.length > 0 && coord[coord.length - 1] === c) continue
    coord.push(c)
    grille.push(g)
  }
  return { coord, grille: Uint8Array.from(grille) }
}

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
 * Déterministe : préfère ne pas tourner, puis rester près du centre, puis une
 * position de la grille à une position collée à un meuble. `rotations` : les sens essayés, tous d'ordinaire.
 * `aussi` : de la voie hors du circuit (une voie de garage), qui doit tenir avec lui.
 */
export function placer(circuit: Circuit, cat: Catalogue, piece: Piece, largeurVoie: number, rotations = ROTATIONS, aussi: ReadonlyArray<{ x: number; y: number }> = []): PoseCircuit | null {
  if (circuit.elements.length === 0) return null
  const pts = [...echantillonner(circuit, cat, PAS_VOIE), ...aussi]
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
  const symetrique = aussi.length === 0 && e.length % 2 === 0 && e.every((x, i) => i >= moitie || (x.piece === e[i + moitie]!.piece && (x.sens ?? 1) === (e[i + moitie]!.sens ?? 1)))

  for (const rotation of rotations) {
    if (symetrique && rotation >= 180 && rotations.length > 1) continue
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
    // Positions essayées sur chaque axe : la grille, plus les positions où le circuit vient juste
    // contre un meuble. Sans elles, dans une grande pièce, le pas de la grille saute par-dessus un
    // passage où le circuit tient pourtant.
    const xs = positions(x0, jeuX, nx, mx, obstacles.flatMap((o) => [o.x1 + garde + JEU_COLLE - minU, o.x0 - garde - JEU_COLLE - maxU]))
    const ys = positions(y0, jeuY, ny, my, obstacles.flatMap((o) => [o.y1 + garde + JEU_COLLE - minV, o.y0 - garde - JEU_COLLE - maxV]))
    const cx = xs.coord.length
    const cy = ys.coord.length
    // Pour chaque point de la voie et chaque meuble, on raye d'un coup toutes les positions qui les
    // feraient se toucher (coins comptés carrés : on écarte un peu trop, jamais trop peu). Chaque
    // rectangle rayé ne coûte que quatre cases : on fait la somme une seule fois à la fin.
    const large = cx + 1
    const raye = new Int32Array(large * (cy + 1))
    const X = xs.coord
    const Y = ys.coord
    for (const o of obstacles) {
      // D'un point de la voie au suivant, les bornes bougent peu : on les suit pas à pas au lieu de les rechercher.
      let i0 = 0, i1 = -1, j0 = 0, j1 = -1
      for (let i = 0; i < n; i++) {
        const gauche = o.x0 - garde - us[i]!
        const droite = o.x1 + garde - us[i]!
        while (i0 < cx && X[i0]! <= gauche) i0++
        while (i0 > 0 && X[i0 - 1]! > gauche) i0--
        while (i1 + 1 < cx && X[i1 + 1]! < droite) i1++
        while (i1 >= 0 && X[i1]! >= droite) i1--
        if (i0 > i1) continue
        const haut = o.y0 - garde - vs[i]!
        const bas = o.y1 + garde - vs[i]!
        while (j0 < cy && Y[j0]! <= haut) j0++
        while (j0 > 0 && Y[j0 - 1]! > haut) j0--
        while (j1 + 1 < cy && Y[j1 + 1]! < bas) j1++
        while (j1 >= 0 && Y[j1]! >= bas) j1--
        if (j0 > j1) continue
        raye[j0 * large + i0]!++
        raye[j0 * large + i1 + 1]!--
        raye[(j1 + 1) * large + i0]!--
        raye[(j1 + 1) * large + i1 + 1]!++
      }
    }
    // La position libre la plus proche du centre, d'abord sur la grille ; à distance égale, l'ordre départage.
    let meilleure = -1
    let distance = Infinity
    let surGrille = false
    for (let j = 0; j < cy; j++) {
      for (let i = 0; i < cx; i++) {
        const k = j * large + i
        if (i > 0) raye[k]! += raye[k - 1]!
        if (j > 0) raye[k]! += raye[k - large]!
        if (i > 0 && j > 0) raye[k]! -= raye[k - large - 1]!
        if (raye[k] !== 0) continue
        const grille = xs.grille[i] === 1 && ys.grille[j] === 1
        if (surGrille && !grille) continue
        const dx = xs.coord[i]! - (x0 + mx)
        const dy = ys.coord[j]! - (y0 + my)
        const d = dx * dx + dy * dy
        if (d < distance || (grille && !surGrille)) {
          distance = d
          meilleure = k
          surGrille = grille
        }
      }
    }
    if (meilleure >= 0) {
      const i = meilleure % large
      const j = (meilleure - i) / large
      return { x: xs.coord[i]!, y: ys.coord[j]!, rotation }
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
