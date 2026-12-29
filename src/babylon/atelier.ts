/**
 * L'atelier des décors et des jouets : quelques formes tournées une fois pour toutes, à la taille d'une unité, puis
 * étirées, couchées et posées. Sans moteur 3D, comme `solides.ts`.
 */
import { arche, basculer, boite, deplacer, pivoter, rouler, type Matiere, type Solide, type V3 } from './solides'

/** Une forme d'une unité, sans matière : trois sommets par triangle. */
export type Gabarit = Pick<Solide, 'positions' | 'normales'>

const NUE: Matiere = { couleur: '#ffffff', rugosite: 1, sorte: 'peinte' }

export const CUBE: Gabarit = boite(1, 1, 1, NUE)

/** Une surface courbe : chaque case du quadrillage, coupée d'un coin à l'autre, donne deux triangles ; un seul là où elle se ferme en pointe. */
function surface(colonnes: number, rangs: number, point: (i: number, k: number) => { p: V3; n: V3 }, pointe: { haut: boolean; bas: boolean }, coupe: '/' | '\\'): Gabarit {
  const g: Gabarit = { positions: [], normales: [] }
  const triangle = (...sommets: { p: V3; n: V3 }[]) => {
    for (const { p, n } of sommets) {
      g.positions.push(...p)
      g.normales.push(...n)
    }
  }
  for (let k = 0; k < rangs; k++) {
    for (let i = 0; i < colonnes; i++) {
      const coins = [point(i, k), point(i, k + 1), point(i + 1, k + 1), point(i + 1, k)] as const
      const [a, b, c, d] = coupe === '/' ? coins : [coins[3], coins[0], coins[1], coins[2]]
      if (k > 0 || !pointe.haut) triangle(a, b, d)
      if (k < rangs - 1 || !pointe.bas) triangle(b, c, d)
    }
  }
  return g
}

/** Une boule de rayon 1, en `quartiers` et `etages` : peu pour ce qui est petit à l'écran. */
export const boule = (quartiers: number, etages: number): Gabarit =>
  surface(quartiers, etages, (i, k) => {
    const [tour, haut] = [(i / quartiers) * 2 * Math.PI, (k / etages) * Math.PI]
    const p: V3 = [-Math.cos(tour) * Math.sin(haut), Math.cos(haut), Math.sin(tour) * Math.sin(haut)]
    return { p, n: p }
  }, { haut: true, bas: true }, '\\')

/** Un tronc de cône debout, haut de 1 et large de 1 en bas ; `haut` : son rayon du dessus, 0 pour une pointe. `ouvert` : sans ses fonds, qu'on ne voit pas. */
export function tronc(haut: number, pans: number, ouvert = false): Gabarit {
  const pente = Math.hypot(1, 1 - haut)
  const cote = (i: number): [number, number] => [Math.sin((i / pans) * 2 * Math.PI), Math.cos((i / pans) * 2 * Math.PI)]
  const g = surface(pans, 1, (i, k) => {
    const [s, c] = cote(i)
    const r = k === 0 ? haut : 1
    return { p: [r * s, 0.5 - k, r * c], n: [s / pente, (1 - haut) / pente, c / pente] }
  }, { haut: haut === 0, bas: false }, '/')
  if (ouvert) return g
  for (const [r, sens] of [[haut, 1], [1, -1]] as const) {
    if (r === 0) continue
    for (let i = 0; i < pans; i++) {
      const [[s0, c0], [s1, c1]] = sens > 0 ? [cote(i), cote(i + 1)] : [cote(i + 1), cote(i)]
      g.positions.push(r * s0, sens / 2, r * c0, r * s1, sens / 2, r * c1, 0, sens / 2, 0)
      for (let k = 0; k < 3; k++) g.normales.push(0, sens, 0)
    }
  }
  return g
}

/** Un demi-anneau dressé, à sa vraie taille. */
export const demiAnneau = (rayon: number, fer: number, cotes: number, pans: number): Gabarit => arche(rayon, fer, cotes, pans, 1, NUE)

export const tourner = (g: Gabarit, angle: number): Gabarit => pivoter({ positions: [...g.positions], normales: [...g.normales], matiere: NUE, ombre: false }, angle)

const peintures = new Map<string, Matiere>()
/** Une simple teinte. */
export function teinte(couleur: string): Matiere {
  let m = peintures.get(couleur)
  if (!m) peintures.set(couleur, (m = { couleur, rugosite: 0.85, sorte: 'peinte' }))
  return m
}

/** Fenêtres et lampes : éteintes le jour, allumées la nuit. */
export const VITRE: Matiere = { couleur: '#bfe3f2', rugosite: 0.4, sorte: 'vitre' }

interface Reglage {
  ombre?: boolean
  /** La pièce tourne autour de son milieu, sur un seul axe, en radians. */
  tour?: { x: number } | { y: number } | { z: number }
}

/** Une forme étirée, tournée, puis posée par son milieu. */
export function piece(g: Gabarit, matiere: Matiere | string, [sx, sy, sz]: V3, [x, y, z]: V3, { ombre = false, tour }: Reglage = {}): Solide {
  const s: Solide = { positions: [], normales: [], matiere: typeof matiere === 'string' ? teinte(matiere) : matiere, ombre }
  for (let i = 0; i < g.positions.length; i += 3) {
    s.positions.push(g.positions[i]! * sx, g.positions[i + 1]! * sy, g.positions[i + 2]! * sz)
    // Une forme qu'on étire a ses normales qui se resserrent d'autant.
    const [a, b, c] = [g.normales[i]! / sx, g.normales[i + 1]! / sy, g.normales[i + 2]! / sz]
    const l = Math.hypot(a, b, c)
    s.normales.push(a / l, b / l, c / l)
  }
  if (tour) {
    if ('x' in tour) basculer(s, tour.x)
    else if ('y' in tour) pivoter(s, tour.y)
    else rouler(s, tour.z)
  }
  return deplacer(s, x, y, z)
}

/** Une boîte posée : `y` est sa base. */
export const bloc = (matiere: Matiere | string, l: number, h: number, p: number, x: number, y: number, z: number, ombre = false): Solide =>
  piece(CUBE, matiere, [l, h, p], [x, y + h / 2, z], { ombre })

/** Tourne puis déplace tout un groupe, sur place ; `angle` autour de la verticale, en radians. */
export function poser(solides: Solide[], [x, y, z]: V3, angle = 0): Solide[] {
  for (const s of solides) deplacer(pivoter(s, angle), x, y, z)
  return solides
}

/** Un point du même groupe, une fois celui-ci posé. */
export function poserPoint([a, b, c]: V3, [x, y, z]: V3, angle: number): V3 {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return [a * cos + c * sin + x, b + y, c * cos - a * sin + z]
}
