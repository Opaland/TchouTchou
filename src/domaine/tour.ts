import { longueurElement, tracer, type Catalogue, type Element } from './circuit'
import { seRejoignent, TOLERANCE_DEFAUT } from './validation'

/** Le cadran : de combien le train a tourné, en huitièmes de tour. Une grande courbe en vaut un. */
export const HUITIEME = 45

export interface Tour {
  /** Huitièmes de tour tournés à gauche, puis à droite ; jamais négatifs. */
  gauche: number
  droite: number
  /** Ce qu'il en reste : positif à gauche, négatif à droite. */
  net: number
}

/** Au demi-huitième près : une petite courbe en vaut un demi. Des courbes mesurées à la maison tombent entre deux. */
const arrondir = (degres: number) => Math.round((2 * degres) / HUITIEME) / 2 + 0

export function tourDe(elements: Element[], cat: Catalogue): Tour {
  let gauche = 0
  let droite = 0
  for (const e of elements) {
    const p = cat.get(e.piece)
    if (p?.genre !== 'courbe') continue
    if ((e.sens ?? 1) === 1) gauche += p.angle ?? 0
    else droite += p.angle ?? 0
  }
  return { gauche: arrondir(gauche), droite: arrondir(droite), net: arrondir(gauche - droite) }
}

const NOMS = ['', 'un huitième de tour', 'un quart de tour', 'trois huitièmes de tour', 'un demi-tour', 'cinq huitièmes de tour', 'trois quarts de tour', 'sept huitièmes de tour']
const DEMIS = ['un demi-huitième de tour', 'un huitième et demi de tour', 'deux huitièmes et demi de tour', 'trois huitièmes et demi de tour', 'quatre huitièmes et demi de tour', 'cinq huitièmes et demi de tour', 'six huitièmes et demi de tour', 'sept huitièmes et demi de tour']

/** « trois huitièmes de tour », « un tour complet », « un tour complet et un quart de tour » ; vide pour zéro. */
export function direHuitiemes(h: number): string {
  const v = Math.abs(h)
  const tours = Math.floor(v / 8)
  const reste = v - 8 * tours
  const petit = Number.isInteger(reste) ? NOMS[reste]! : DEMIS[Math.floor(reste)]!
  if (tours === 0) return petit
  const entiers = tours === 1 ? 'un tour complet' : `${tours} tours complets`
  return petit ? `${entiers} et ${petit}` : entiers
}

/** « d’un quart de tour », « de trois huitièmes de tour ». */
export const deHuitiemes = (h: number) => {
  const dit = direHuitiemes(h)
  return `${dit.startsWith('un') ? 'd’' : 'de '}${dit}`
}

/** « 3/8 », « 2,5/8 » : ce que montre le cadran en petit. */
export const ecrireHuitiemes = (h: number) => `${Math.abs(h).toString().replace('.', ',')}/8`

export interface Fermeture extends Tour {
  /** La voie se referme : même endroit, même direction, même hauteur. */
  ferme: boolean
  /** L'aiguille est revenue en haut : le train regarde comme au départ. */
  face: boolean
  /** Ce qui sépare encore les deux bouts, en millimètres. */
  ecart: number
  /** Une droite est posée en diagonale par rapport au départ : c'est là que les longueurs tombent rarement juste. */
  diagonale: boolean
}

/** Pourquoi ce circuit se referme, ou pas encore. */
export function fermeture(elements: Element[], cat: Catalogue): Fermeture {
  const { poses, ecart } = tracer({ id: '', nom: '', elements }, cat)
  const face = ecart.angle <= TOLERANCE_DEFAUT.angle
  return {
    ...tourDe(elements, cat),
    face,
    ecart: ecart.distance,
    ferme: elements.length > 0 && face && seRejoignent(ecart.distance) && ecart.hauteur <= 1,
    diagonale: elements.some((e, i) => {
      if (cat.get(e.piece)?.genre === 'courbe') return false
      const cran = Math.abs(poses[i]!.cap % 90)
      return Math.min(cran, 90 - cran) > 1
    }),
  }
}

/** Pour les grands : ce que mesurent une grande courbe et une droite longue, et ce dont avance celle-ci en diagonale. */
export function longueursDuTour(cat: Catalogue): { courbe: number; droite: number; diagonale: number } {
  const droite = longueurElement({ piece: 'droite-longue' }, cat)
  return { courbe: longueurElement({ piece: 'courbe-grande' }, cat), droite, diagonale: droite * Math.SQRT1_2 }
}
