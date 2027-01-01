import type { Catalogue, Circuit } from './circuit'
import { morceaux, RIEN } from './coloriage'
import { boiteDe, type Boite, type Forme } from './contours'

/** Le bois seul du circuit, à l'échelle 1, en millimètres (issue 63) : peint d'un bloc, aucun joint ne s'y voit. */
export interface Silhouette {
  formes: Forme[]
  boite: Boite
}

/** Le blanc autour du bois, pour que le trait du contour tienne sur la feuille. En millimètres. */
const MARGE = 5
/** Le pas auquel on suit un bord pour savoir quelles feuilles il traverse. En millimètres. */
const PAS = 5

export function silhouette(c: Circuit, cat: Catalogue, largeur: number, sens = 0): Silhouette {
  const formes = morceaux(c, cat, largeur, RIEN, sens)
    .flatMap((m) => m.rail)
    .filter((f) => !f.rainure && !f.ouvert)
  const b = boiteDe(formes)
  return { formes, boite: { minX: b.minX - MARGE, minY: b.minY - MARGE, maxX: b.maxX + MARGE, maxY: b.maxY + MARGE } }
}

export interface Feuille {
  rang: number
  colonne: number
  x: number
  y: number
}

/** Les feuilles de `l` × `h` millimètres à accoler, rang par rang ; celles que le bois ne touche pas ne sortent pas. */
export function feuillesDe({ formes, boite }: Silhouette, l: number, h: number): Feuille[] {
  const prises = new Map<string, Feuille>()
  const marquer = (px: number, py: number) => {
    const colonne = Math.floor((px - boite.minX) / l)
    const rang = Math.floor((py - boite.minY) / h)
    prises.set(`${rang} ${colonne}`, { rang, colonne, x: boite.minX + colonne * l, y: boite.minY + rang * h })
  }
  for (const { points } of formes) {
    points.forEach(([x, y], i) => {
      const [sx, sy] = points[(i + 1) % points.length]!
      const n = Math.max(1, Math.ceil(Math.hypot(sx - x, sy - y) / PAS))
      for (let k = 0; k < n; k++) marquer(x + ((sx - x) * k) / n, y + ((sy - y) * k) / n)
    })
  }
  return [...prises.values()].sort((a, b) => a.rang - b.rang || a.colonne - b.colonne)
}
