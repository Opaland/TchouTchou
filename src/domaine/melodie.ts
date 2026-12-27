import type { Parcours } from './conduite'

/**
 * Les clochettes le long de la voie : huit places, une note ou un silence à chacune. Le train les fait tinter
 * dans l'ordre où il les croise. Millimètres le long de la voie. Sans interface ni son.
 */

export const NOTES = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'] as const
/** Numéros MIDI des sept notes, du do au si. */
const MIDI = [72, 74, 76, 77, 79, 81, 83]
export const midi = (note: number): number => MIDI[note]!

/** Une place sans clochette. */
export const SILENCE = -1
export const PLACES = 8
export type Melodie = readonly number[]

/** Des airs du domaine public, réduits à leurs huit premiers temps. */
export const AIRS: { nom: string; notes: Melodie }[] = [
  { nom: 'Frère Jacques', notes: [0, 1, 2, 0, 0, 1, 2, 0] },
  { nom: 'Au clair de la lune', notes: [0, 0, 0, 1, 2, -1, 1, -1] },
  { nom: 'Ah ! vous dirai-je, maman', notes: [0, 0, 4, 4, 5, 5, 4, -1] },
]

/** Ce qu'on relit d'un appareil : huit places valables, sinon rien. */
export function lireMelodie(brut: unknown): Melodie | null {
  if (!Array.isArray(brut) || brut.length !== PLACES) return null
  return brut.every((n) => Number.isInteger(n) && n >= SILENCE && n < NOTES.length) ? (brut as number[]) : null
}

export const muette = (m: Melodie): boolean => m.every((n) => n === SILENCE)

/** Entre deux clochettes : à « Vite » cela fait trois notes par seconde, à « Doucement » une et demie. */
const ECART = 110

/**
 * Où se tiennent les clochettes, en distance le long de la voie. Elles commencent un peu après `depart` et se
 * serrent si le tour est trop court, pour que l'air finisse toujours avant de recommencer.
 */
export function placerClochettes(tour: number, depart = 0): number[] {
  if (tour <= 0) return []
  const ecart = Math.min(ECART, tour / (PLACES + 1))
  return Array.from({ length: PLACES }, (_, i) => (depart + ecart * (i + 1)) % tour)
}

/** Du milieu de la voie à la clochette, et de quoi loger son poteau autour. */
export const DE_COTE = 40
const LOGE = 16
/** Une autre voie à moins de cela, au sol ou au-dessus : la clochette la toucherait, ou serait cachée dessous. */
const AUTRE_VOIE = 42
const PAS = 20

export interface Clochette {
  /** Distance le long de la voie. */
  place: number
  /** De quel côté, dans le sens de la marche. */
  cote: 'droite' | 'gauche'
}

/** Le point où se tient une clochette. */
export function pointClochette(parcours: Parcours, { place, cote }: Clochette, ecart = DE_COTE): { x: number; y: number; cap: number } {
  const [a, b, c] = [parcours.position(place - 4), parcours.position(place), parcours.position(place + 4)]
  const cap = Math.atan2(c.y - a.y, c.x - a.x)
  const s = cote === 'droite' ? 1 : -1
  return { x: b.x + Math.sin(cap) * ecart * s, y: b.y - Math.cos(cap) * ecart * s, cap }
}

/**
 * Où poser les huit clochettes : au plus près après `depart`, là où elles ne sont ni dans le décor, ni contre
 * une autre voie, ni sous un pont, ni au-delà de `longueur` : une voie ouverte revient à son départ par le vide.
 * Le groupe avance le long du circuit, et chacune choisit son côté.
 */
export function choisirClochettes(parcours: Parcours, depart: number, decor: readonly { x: number; y: number; rayon: number }[], longueur = parcours.total): Clochette[] {
  const tour = parcours.total
  if (tour <= 0) return []
  const voie = Array.from({ length: Math.ceil(tour / PAS) }, (_, i) => ({ d: i * PAS, ...parcours.position(i * PAS) }))
  const libre = (c: Clochette) => {
    if (c.place > longueur) return false
    const { x, y } = pointClochette(parcours, c, DE_COTE + 6)
    if (decor.some((o) => Math.hypot(o.x - x, o.y - y) < o.rayon + LOGE)) return false
    return voie.every((v) => {
      const loin = Math.abs(v.d - c.place)
      return Math.min(loin, tour - loin) < 90 || Math.hypot(v.x - x, v.y - y) >= AUTRE_VOIE
    })
  }
  let mieux: { gene: number; clochettes: Clochette[] } | null = null
  // Sur un circuit immense, on essaie moins de départs plutôt que de faire attendre.
  for (let avance = 0; avance < tour; avance += Math.max(PAS, tour / 100)) {
    let gene = 0
    const clochettes = placerClochettes(tour, depart + avance).map((place): Clochette => {
      for (const cote of ['droite', 'gauche'] as const) if (libre({ place, cote })) return { place, cote }
      gene++
      return { place, cote: 'droite' }
    })
    if (!mieux || gene < mieux.gene) mieux = { gene, clochettes }
    if (gene === 0) break
  }
  return mieux!.clochettes
}

/** Deux airs aux mêmes notes. */
export const pareils = (a: Melodie, b: Melodie) => a.every((n, i) => n === b[i])

/**
 * Les airs dessinés, après une retouche. Retoucher son dernier air le remplace ; partir d'un autre (un air connu,
 * la page blanche) en commence un nouveau, sans perdre le précédent.
 */
export function retenir(mesAirs: readonly Melodie[], avant: Melodie, apres: Melodie, auPlus: number): Melodie[] {
  const suite = mesAirs[0] && pareils(mesAirs[0], avant) ? mesAirs.slice(1) : mesAirs
  return [apres, ...suite.filter((m) => !pareils(m, apres))].slice(0, auPlus)
}

/** Les places que le train vient de croiser en allant de `avant` à `apres`, dans l'ordre où il les croise. */
export function croisees(avant: number, apres: number, tour: number, places: readonly number[]): number[] {
  if (tour <= 0 || apres <= avant) return []
  return places
    .map((place, i) => ({ i, dans: ((((place - avant) % tour) + tour) % tour) || tour }))
    .filter(({ dans }) => dans <= apres - avant)
    .sort((a, b) => a.dans - b.dans)
    .map(({ i }) => i)
}
