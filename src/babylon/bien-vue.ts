/**
 * Une surprise ne vient que là où on peut la voir : entière dans l'image, et hors des boutons, du compteur de voyageurs
 * et des phrases posés dessus. Sans moteur 3D : chaque vue prête sa projection. Pixels CSS depuis le coin de la toile.
 */
import { RAYON, type GenreSurprise, type Surprise } from '../domaine/surprises'
import { bornes, type V3 } from './solides'
import { construireSurprise } from './surprises'

export interface Rectangle {
  gauche: number
  haut: number
  droite: number
  bas: number
}
/** Le point à l'écran, ou `null` s'il est derrière l'œil. */
export type Projection = (p: V3) => { x: number; y: number } | null

/** L'air gardé autour d'elle, en pixels. */
const AIR = 6
/** L'arc-en-ciel se juge morceau par morceau : un bouton sous l'arche ne le cache pas. */
const MORCEAUX = 12

const hauteurs = new Map<GenreSurprise, number>()
const hauteurDe = (genre: GenreSurprise): number => {
  const h = hauteurs.get(genre) ?? bornes(construireSurprise(genre, RAYON)).max[1]
  hauteurs.set(genre, h)
  return h
}

/** Les volumes qui l'enferment, chacun par ses coins. */
function volumes(s: Surprise): V3[][] {
  if (s.genre === 'arc-en-ciel') {
    const coin = (i: number, part: number): V3 => {
      const a = (i / MORCEAUX) * Math.PI
      return [s.x + Math.cos(a) * s.rayon * part, Math.sin(a) * s.rayon * part * 0.86, -s.y]
    }
    return Array.from({ length: MORCEAUX }, (_, i) => [coin(i, 1), coin(i + 1, 1), coin(i, 0.7), coin(i + 1, 0.7)])
  }
  const h = (hauteurDe(s.genre) * s.rayon) / RAYON
  return [[-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [0, h].map((y): V3 => [s.x + x * s.rayon, y, -s.y + z * s.rayon])))]
}

/** La place qu'elle prend à l'écran ; `null` si une partie est derrière l'œil. */
export function aLEcran(s: Surprise, projeter: Projection): Rectangle[] | null {
  const cadres: Rectangle[] = []
  for (const coins of volumes(s)) {
    const cadre = { gauche: Infinity, haut: Infinity, droite: -Infinity, bas: -Infinity }
    for (const coin of coins) {
      const p = projeter(coin)
      if (!p) return null
      cadre.gauche = Math.min(cadre.gauche, p.x)
      cadre.droite = Math.max(cadre.droite, p.x)
      cadre.haut = Math.min(cadre.haut, p.y)
      cadre.bas = Math.max(cadre.bas, p.y)
    }
    cadres.push(cadre)
  }
  return cadres
}

/** L'arc-en-ciel est plat : tourné de côté, il n'est plus qu'un trait. */
const parLaTranche = (cadres: readonly Rectangle[]) =>
  Math.max(...cadres.map((c) => c.droite)) - Math.min(...cadres.map((c) => c.gauche)) < Math.max(...cadres.map((c) => c.bas)) - Math.min(...cadres.map((c) => c.haut))

/** Entière dans l'image, et rien de posé dessus. */
export function bienVue(s: Surprise, image: { largeur: number; hauteur: number }, commandes: readonly Rectangle[], projeter: Projection): boolean {
  const cadres = aLEcran(s, projeter)
  return cadres !== null && !(s.genre === 'arc-en-ciel' && parLaTranche(cadres)) && cadres.every((c) =>
    c.gauche >= AIR && c.haut >= AIR && c.droite <= image.largeur - AIR && c.bas <= image.hauteur - AIR &&
    !commandes.some((r) => r.gauche < c.droite + AIR && r.droite > c.gauche - AIR && r.haut < c.bas + AIR && r.bas > c.haut - AIR))
}

/** Tout ce qui est peint par-dessus la toile en ce moment : boutons, dessins (la petite carte en est un), et ce qui a un fond ou des mots à soi. */
export function commandesPosees(toile: HTMLElement): Rectangle[] {
  const surface = toile.closest('.scene')
  if (!surface) return []
  const coin = toile.getBoundingClientRect()
  return [...surface.querySelectorAll('*')].flatMap((e) => {
    if (e === toile || e.contains(toile) || (e instanceof SVGElement && e.ownerSVGElement)) return []
    const style = getComputedStyle(e)
    if (style.visibility === 'hidden' || style.opacity === '0') return []
    const peint = e.matches('button, canvas, svg') || !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor) || [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== '')
    const r = e.getBoundingClientRect()
    if (!peint || r.width < 2 || r.height < 2) return []
    return [{ gauche: r.left - coin.left, haut: r.top - coin.top, droite: r.right - coin.left, bas: r.bottom - coin.top }]
  })
}
