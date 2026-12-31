/**
 * Le très grand circuit, sur demande : un mille-pattes qui prend presque toute la caisse.
 *
 * Il est fait de deux moitiés identiques qui tournent chacune d'un demi-tour : mises bout à bout,
 * elles se referment exactement, quelles que soient les longueurs des rails. Tout ce qui reste à
 * choisir est donc libre : le nombre de dents, leur profondeur, les vagues qui emploient les courbes
 * en trop, et un pont. Rien n'est jugé ici : `valider` tranche ensuite, comme pour les autres formes.
 */
import { entier, type Alea } from './alea'
import { emprise, type Catalogue, type Element } from './circuit'
import { C, D, d, DESCEND, G, g, L, MONTE } from './formes'
import { MAX_PIECES } from './partage'
import { PILIER_TUNNEL } from './validation'
import type { Inventaire } from './pieces'

export interface Geant {
  elements: Element[]
  /** Nombre de dents de chaque côté : deux géants de même `dents` et de même `pont` se ressemblent. */
  dents: number
  pont: boolean
}

/**
 * La silhouette : des dents à peu près égales, un sapin (les plus longues au milieu), un escalier, ou une dent
 * longue puis une courte. Sans elle, tous les géants d'une même caisse se ressemblaient.
 */
export const PROFILS = ['egales', 'sapin', 'escalier', 'alterne'] as const
export type Profil = (typeof PROFILS)[number]

interface Stock {
  G: number
  g: number
}

const fois = (e: Element, n: number): Element[] => Array<Element>(Math.max(0, n)).fill(e)

/** Un virage de 45° ou de 90°, les petites courbes d'abord : elles font plus de rails posés. */
function virage(stock: Stock, pas: 2 | 4, sens: 1 | -1): Element[] {
  const petites = Math.min(pas, stock.g - (stock.g % 2), 2 * pas)
  const grandes = (pas - petites) / 2
  stock.g -= petites
  stock.G -= grandes
  const [grande, petite] = sens === 1 ? [G, g] : [D, d]
  return [...fois(petite, petites / 2), ...fois(grande, grandes), ...fois(petite, petites / 2)]
}

/** Une vague : la voie s'écarte et revient, sans changer de direction. Elle emploie deux virages de 90°. */
function vague(stock: Stock): Element[] {
  return [...virage(stock, 2, -1), ...virage(stock, 2, 1), ...virage(stock, 2, 1), ...virage(stock, 2, -1)]
}

/** Le même côté parcouru dans l'autre sens : ainsi les deux côtés d'une dent restent parallèles. */
const retour = (els: Element[]): Element[] => [...els].reverse().map((e) => (e.sens ? { piece: e.piece, sens: e.sens === 1 ? -1 : 1 } : e))

/** La profondeur relative de la dent `i` sur `n`. */
function poidsDent(profil: Exclude<Profil, 'egales'>, i: number, n: number): number {
  if (profil === 'sapin') return 1 + 2 * Math.min(i, n - 1 - i)
  if (profil === 'escalier') return 1 + 2 * i
  return i % 2 === 0 ? 4 : 1
}

/** Partage `total` en `n` parts, selon le profil ou inégales au hasard, sans rien perdre. */
function partager(total: number, n: number, alea: Alea, profil: Profil = 'egales'): number[] {
  const poids = Array.from({ length: n }, (_, i) => (profil === 'egales' ? 3 + entier(alea, 0, 2) : poidsDent(profil, i, n)))
  const somme = poids.reduce((s, p) => s + p, 0)
  const parts = poids.map((p) => Math.floor((total * p) / somme))
  let reste = total - parts.reduce((s, p) => s + p, 0)
  for (let i = entier(alea, 0, n - 1); reste > 0; i = (i + 1) % n, reste--) parts[i]!++
  return parts
}

/** Le pont : la voie finit par un tour de trois virages et repasse sous elle-même. Ce qu'il prend en droites. */
const PONT = { longues: 9, courtes: 2 }

/**
 * Une moitié du géant. `budget` : ce que la moitié peut employer. `hauteur` : la part des droites
 * qui allonge les dents, le reste élargit le circuit. `null` si le budget n'y suffit pas.
 */
function moitie(budget: { G: number; g: number; L: number; C: number; max: number }, dents: number, pont: boolean, hauteur: number, profil: Profil, alea: Alea): Element[] | null {
  const stock: Stock = { G: budget.G, g: budget.g }
  const quarts = Math.floor((2 * stock.G + stock.g - (stock.g % 2)) / 4)
  // Quatre virages par dent, deux pour revenir, deux de plus pour le tour du pont.
  const coins = 4 * dents + (pont ? 4 : 2)
  if (quarts < coins) return null
  let longues = budget.L - (pont ? PONT.longues : 0)
  let courtes = budget.C - (pont ? PONT.courtes : 0)
  if (longues < 0 || courtes < 0) return null
  // Ce qui reste de courbes après les coins part en vagues, sans dépasser le nombre de pièces permis.
  const fixes = (pont ? PONT.longues + PONT.courtes + 2 : 0) + coins * 4
  const vagues = Math.min(Math.floor((quarts - coins) / 2), 3 * dents, Math.max(0, Math.floor((budget.max - fixes) / 8)))
  const parDent = partager(Math.floor(vagues / 2), dents, alea, profil)
  const auBout = vagues % 2

  const q = (sens: 1 | -1) => virage(stock, 4, sens)
  const ondes = (n: number) => Array.from({ length: n }, () => vague(stock)).flat()

  // Les coins d'abord, ils sont indispensables ; les vagues prennent ce qui reste.
  const coinsDents = Array.from({ length: dents }, () => [q(-1), q(1), q(1), q(-1)])
  const coinsBout = Array.from({ length: pont ? 4 : 2 }, (_, i) => q(pont && i < 3 ? -1 : 1))
  const cotes = parDent.map((n) => ondes(n))
  const boutOndes = ondes(auBout)

  // Trop de droites pour le nombre de pièces permis : on en laisse dans la caisse, les courtes d'abord.
  const courbes = [...coinsDents.flat(2), ...coinsBout.flat(), ...cotes.flat(), ...cotes.flat(), ...boutOndes].length
  let place = budget.max - courbes - (pont ? PONT.longues + PONT.courtes + 2 : 0)
  if (place < 0) return null
  longues = Math.min(longues, place)
  place -= longues
  courtes = Math.min(courtes, place)

  // Les deux côtés d'une dent reçoivent autant de droites l'un que l'autre.
  const paires = (total: number) => partager(Math.floor((total * hauteur) / 2), dents, alea, profil)
  const profL = paires(longues)
  const profC = paires(courtes)
  const restL = longues - 2 * profL.reduce((s, n) => s + n, 0)
  const restC = courtes - 2 * profC.reduce((s, n) => s + n, 0)
  // Le reste élargit : entre les dents et au bout de chacune.
  const platL = partager(restL, 2 * dents, alea)
  const platC = partager(restC, 2 * dents, alea)

  const sortie: Element[] = []
  for (let i = 0; i < dents; i++) {
    const [a, b, c, e] = coinsDents[i]!
    const cote = [...cotes[i]!, ...fois(L, profL[i]!), ...fois(C, profC[i]!)]
    sortie.push(...fois(L, platL[2 * i]!), ...fois(C, platC[2 * i]!), ...a!, ...cote, ...b!, ...fois(L, platL[2 * i + 1]!), ...fois(C, platC[2 * i + 1]!), ...c!, ...retour(cote), ...e!)
  }
  if (!pont) {
    sortie.push(...coinsBout[0]!, ...boutOndes, ...coinsBout[1]!)
  } else {
    const [a, b, c, e] = coinsBout
    // La voie monte, passe, redescend ; fait le tour ; revient en travers, au sol, sous la pièce du milieu.
    sortie.push(MONTE, L, DESCEND, C, C, ...a!, L, L, ...b!, L, L, ...c!, L, L, L, L, ...boutOndes, ...e!)
  }
  return sortie
}

export interface PlaceGeant {
  largeur: number
  profondeur: number
  /** Côté au-delà duquel un géant n'est gardé que s'il porte plus de rails que ceux qui tiennent en deçà. */
  aise?: number
}

/**
 * Au-delà de ce nombre de rails, on essaie aussi des géants bridés à moins de pièces : les courbes y restent
 * entières et les droites restent dans la caisse, ce qui les ramasse assez pour tenir là où le géant entier ne tient pas.
 */
const PLAFONDS = [500, 400]
/** Parts du budget essayées, de la plus grande à la plus petite, quand le géant entier ne tient pas. */
const PARTS = [1, 0.88, 0.76, 0.64, 0.52, 0.42, 0.33]
const HAUTEURS = [1, 0.8, 0.6, 0.4, 0.2]
const DENTS_MAX = 14
/**
 * Ce qu'un rail posé occupe de sol, en mm² : deux voies voisines sont à deux rayons l'une de l'autre.
 * Une part qui ne peut visiblement pas tenir dans la place n'est même pas dessinée.
 */
const SOL_PAR_RAIL = 45_000

/** Ce que `geants` lit de la caisse, et rien d'autre : deux caisses qui ont la même clé ont les mêmes géants. */
export const cleDesGeants = (inv: Inventaire): number[] =>
  ['courbe-grande', 'courbe-petite', 'droite-longue', 'droite-courte', 'rampe', 'pilier', PILIER_TUNNEL].map((id) => inv[id] ?? 0)

/**
 * Les géants que la caisse permet et qui tiennent dans le rectangle `place`. Ils viennent par paquets,
 * d'une part du budget à la suivante, du plus fourni au moins fourni : qui en a assez s'arrête là et
 * ne paie pas le reste. Une caisse de plus de 400 rails n'en fait qu'un paquet : une petite part peut y
 * porter plus de rails qu'une grande. Dans un paquet, à nombre de rails égal (à 3 % près), avec pont d'abord, puis le
 * plus ramassé. `inv` est la caisse telle que la fabrique la voit (droites longues et courtes).
 */
export function* geants(inv: Inventaire, cat: Catalogue, alea: Alea, place: PlaceGeant, largeurVoie: number, profil: Profil = 'egales'): Generator<Geant> {
  const q = (id: string) => inv[id] ?? 0
  const rampes = q('rampe')
  const appuis = q('pilier') + q(PILIER_TUNNEL)
  const voie = q('courbe-grande') + q('courbe-petite') + q('droite-longue') + q('droite-courte')
  const [petit, grand] = [Math.min(place.largeur, place.profondeur), Math.max(place.largeur, place.profondeur)]
  const aise = place.aise ?? grand
  let aLAise = 0
  const plafonds = [MAX_PIECES, ...PLAFONDS.filter((p) => p < voie)]
  for (const paquet of plafonds.length > 1 ? [PARTS] : PARTS.map((p) => [p])) {
    const trouves: Array<Geant & { rails: number; aire: number; cote: number }> = []
    for (const part of paquet) {
      for (const plafond of plafonds) {
        if (Math.min(voie, plafond) * part * SOL_PAR_RAIL > petit * grand) continue
        const moit = (n: number) => Math.floor((n * part) / 2)
        const budget = { G: moit(q('courbe-grande')), g: moit(q('courbe-petite')), L: moit(q('droite-longue')), C: moit(q('droite-courte')), max: moit(plafond) }
        // Une dent seule n'a pas de silhouette : elle ne serait que le géant ordinaire.
        for (let dents = profil === 'egales' ? 1 : 2; dents <= DENTS_MAX; dents++) {
          for (const pont of rampes >= 4 && appuis >= 4 ? [true, false] : [false]) {
            // Une silhouette ne se voit que si les droites vont dans les dents.
            for (const hauteur of profil === 'egales' ? HAUTEURS : HAUTEURS.slice(0, 2)) {
              const demi = moitie(budget, dents, pont, hauteur, profil, alea)
              if (!demi) continue
              const elements = [...demi, ...demi]
              const e = emprise({ id: '', nom: '', elements }, cat, largeurVoie)
              if (Math.min(e.largeur, e.profondeur) > petit || Math.max(e.largeur, e.profondeur) > grand) continue
              trouves.push({ elements, dents, pont, rails: elements.length, aire: e.largeur * e.profondeur, cote: Math.max(e.largeur, e.profondeur) })
            }
          }
        }
      }
    }
    aLAise = Math.max(aLAise, ...trouves.filter((t) => t.cote <= aise).map((t) => t.rails))
    const gardes = trouves.filter((t) => t.cote <= aise || t.rails > aLAise)
    const record = Math.max(0, ...gardes.map((t) => t.rails))
    const palier = (t: { rails: number }) => Math.floor((record - t.rails) / Math.max(1, 0.03 * record))
    yield* gardes.sort((a, b) => palier(a) - palier(b) || Number(b.pont) - Number(a.pont) || a.aire - b.aire)
  }
}
