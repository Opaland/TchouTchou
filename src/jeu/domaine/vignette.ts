/** La vignette d'un niveau au menu : le vrai réseau, vu d'en haut, et le tour que le petit train y fait. */
import type { DefReseau, Reseau } from './reseau'

/** La grande boucle : on part de la première voie et, à chaque nœud, on prend la première qui en repart. */
export function grandeBoucle(def: DefReseau): string[] {
  const voies: string[] = []
  let voie = def.segments[0]
  while (voie && !voies.includes(voie.id)) {
    voies.push(voie.id)
    const noeud = voie.vers
    voie = def.segments.find((s) => s.de === noeud)
  }
  return voies
}

const point = (p: { x: number; y: number }) => `${Math.round(p.x)} ${Math.round(p.y)}`

/** Le tracé SVG des voies nommées, bout à bout s'il y en a plusieurs. */
export function trace(r: Reseau, voies: string[]): string {
  return voies.map((id, i) => r.segments.get(id)!.points.map((p, k) => `${k === 0 && i === 0 ? 'M' : 'L'}${point(p)}`).join('')).join('')
}

/** Le cadre qui contient tout le réseau, avec une marge : la `viewBox` de la vignette. */
export function cadre(r: Reseau, marge: number): string {
  const points = [...r.segments.values()].flatMap((s) => s.points)
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x = Math.min(...xs) - marge
  const y = Math.min(...ys) - marge
  return [x, y, Math.max(...xs) + marge - x, Math.max(...ys) + marge - y].map(Math.round).join(' ')
}
