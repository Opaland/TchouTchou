import { avancerPartiel, echantillonner, emprise, tracer, type Catalogue, type Circuit } from './circuit'
import { creerAlea, type Alea } from './alea'
import type { Decor } from './decor'
import { ranger } from './voisins'

/**
 * Les jouets d'un coffret de décor pour rails en bois : grue, véhicules, maisons du village,
 * personnages, arbres. Ils se posent après le reste du pays, dans la place qu'il laisse.
 */
export type GenreJouet = 'grue' | 'eglise' | 'boutique' | 'voiture' | 'camion' | 'bus' | 'pompiers' | 'promeneurs' | 'sapin' | 'boule' | 'feu' | 'banc'

export interface Jouet {
  genre: GenreJouet
  x: number
  y: number
  /** Orientation en degrés, comme le cap d'une pose. */
  cap: number
  /** Rayon de la place occupée au sol. */
  rayon: number
  variante: number
}

/** Combien de chacun au plus, sa place au sol, et s'il est assez haut pour cacher la voie de derrière. */
const VOULUS: { genre: GenreJouet; nombre: number; rayon: number; haut?: boolean }[] = [
  { genre: 'grue', nombre: 1, rayon: 62, haut: true },
  { genre: 'eglise', nombre: 1, rayon: 42, haut: true },
  { genre: 'boutique', nombre: 1, rayon: 36 },
  { genre: 'camion', nombre: 1, rayon: 40 },
  { genre: 'bus', nombre: 1, rayon: 40 },
  { genre: 'pompiers', nombre: 1, rayon: 38 },
  { genre: 'voiture', nombre: 2, rayon: 32 },
  { genre: 'promeneurs', nombre: 3, rayon: 22 },
  { genre: 'sapin', nombre: 4, rayon: 18 },
  { genre: 'boule', nombre: 4, rayon: 18 },
  { genre: 'feu', nombre: 1, rayon: 9 },
  { genre: 'banc', nombre: 2, rayon: 17 },
]

const VEHICULES: ReadonlySet<GenreJouet> = new Set(['voiture', 'camion', 'bus', 'pompiers'])
/** Ce qui ne doit avoir aucun jouet devant lui : la vue s'ouvre du côté des y négatifs. */
const A_VOIR: ReadonlySet<Decor['genre']> = new Set(['gare', 'ferme', 'moulin', 'etang'])
/** Le quai de la gare et l'enclos de la ferme débordent du rond qu'ils annoncent. */
const DEBORDE: Partial<Record<Decor['genre'], number>> = { gare: 84, ferme: 82 }
/** Distance gardée entre un jouet et l'axe de la voie, en plus de la demi-largeur du rail. */
const MARGE = 8
/** L'écart de plus : collé au rail, un jouet remplirait l'image depuis la locomotive et toucherait les clochettes. */
const DEGAGEMENT = 32
const BORD = 200
const ESSAIS = 300

/**
 * Cherche où poser quelque chose de plus dans le pays : `libre` donne la distance à la voie, ou `null` si la place est
 * prise ; `tirer` un point au hasard autour du circuit, et `dehors` de combien il en déborde sur les côtés.
 */
export function chercherPlace(c: Circuit, cat: Catalogue, largeur: number, decor: readonly Decor[], places: readonly Pick<Jouet, 'x' | 'y' | 'rayon'>[]) {
  const voie = echantillonner(c, cat, 12)
  const rails = ranger(voie)
  const { poses } = tracer(c, cat)
  // Passage à niveau, clochette, arcs, aiguillage : ce qui dépasse du rail a sa propre zone.
  const habits = c.elements.flatMap((el, i) => {
    const piece = cat.get(el.piece)
    if (!piece?.habit) return []
    const m = avancerPartiel(poses[i]!, el, cat, 0.5)
    return [{ x: m.x, y: m.y, rayon: (piece.longueur ?? 0) * 0.75 + 8 }]
  })
  const e = emprise(c, cat, largeur)
  const milieu = { x: e.minX + e.largeur / 2, y: e.minY + e.profondeur / 2 }

  /** La distance à la voie, ou `null` si la place est prise, ou à plus de `auPlus` millimètres de la voie. Le moins coûteux d'abord : le téléphone attend. */
  const libre = (x: number, y: number, rayon: number, haut: boolean, auPlus = Infinity): number | null => {
    if (habits.some((h) => Math.hypot(h.x - x, h.y - y) < rayon + h.rayon)) return null
    if (decor.some((d) => Math.hypot(d.x - x, d.y - y) < rayon + (DEBORDE[d.genre] ?? d.rayon))) return null
    if (places.some((j) => Math.hypot(j.x - x, j.y - y) < rayon + j.rayon)) return null
    if (decor.some((d) => A_VOIR.has(d.genre) && Math.abs(d.x - x) < d.rayon * 0.6 + rayon && d.y > y && d.y - y < d.rayon + 130)) return null
    const min = (rayon + largeur / 2 + MARGE + DEGAGEMENT) ** 2
    const proche = rails.proche(x, y, auPlus)
    if (proche < min || proche === Infinity) return null
    // Et rien de haut juste devant la voie : il la cacherait.
    if (haut && rails.parmi(x - rayon, x + rayon, y, y + rayon + 100, (p) => Math.abs(p.x - x) < rayon && p.y > y && p.y - y < rayon + 100)) return null
    return Math.sqrt(proche)
  }
  const tirer = (alea: Alea) => {
    const x = e.minX - BORD + alea() * (e.largeur + 2 * BORD)
    return { x, y: e.minY - BORD + alea() * (e.profondeur + 2 * BORD) }
  }
  return { voie, e, milieu, libre, tirer, dehors: (x: number) => Math.max(0, Math.abs(x - milieu.x) - e.largeur / 2) }
}

export function placerCoffret(c: Circuit, cat: Catalogue, largeur: number, decor: readonly Decor[]): Jouet[] {
  const places: Jouet[] = []
  const { voie, milieu, libre, tirer, dehors } = chercherPlace(c, cat, largeur, decor, places)
  if (voie.length === 0) return []
  const alea = creerAlea(20261227)

  for (const { genre, nombre, rayon, haut = false } of VOULUS) {
    for (let n = 0; n < nombre; n++) {
      // Parmi les places tirées, la plus près de la voie et de l'image : un jouet au loin ne se voit pas.
      let mieux: { x: number; y: number; loin: number } | null = null
      for (let essai = 0; essai < ESSAIS; essai++) {
        const { x, y } = tirer(alea)
        // Les grands vont derrière, les petits n'importe où.
        const ailleurs = 2 * dehors(x) + (haut ? Math.max(0, milieu.y - y) : 0)
        // Les arbres bordent le paysage, les autres prennent les places près des rails.
        const part = genre === 'sapin' || genre === 'boule' ? 0.5 : 1
        // Plus loin que cela de la voie, elle ne serait pas la meilleure : inutile de mesurer jusqu'au bout.
        const auPlus: number = mieux ? (mieux.loin - ailleurs) / part : Infinity
        const proche: number | null = auPlus > 0 ? libre(x, y, rayon, haut, auPlus) : null
        if (proche === null) continue
        const loin: number = part * proche + ailleurs
        if (mieux && loin >= mieux.loin) continue
        mieux = { x, y, loin }
      }
      if (!mieux) break
      const variante = Math.floor(alea() * 1000)
      let cap = ((variante % 5) - 2) * 20
      if (VEHICULES.has(genre)) {
        // Un véhicule roule le long de la voie, comme sur une route à côté.
        const { x, y } = mieux
        const voisin = voie.reduce((a, p) => (Math.hypot(p.x - x, p.y - y) < Math.hypot(a.x - x, a.y - y) ? p : a))
        cap = voisin.cap + (variante % 2) * 180
      }
      places.push({ genre, x: mieux.x, y: mieux.y, cap, rayon, variante })
    }
  }
  return places
}
