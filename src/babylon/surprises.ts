/**
 * Les formes des surprises du paysage (`domaine/surprises.ts`), sans moteur 3D : la vue « En relief » et la nouvelle
 * les dessinent toutes deux. Millimètres, mêmes axes que `decors.ts` ; de face, elles regardent vers +z, le bas du plan.
 */
import { RAYON, type GenreSurprise, type Surprise } from '../domaine/surprises'
import { bloc, boule, piece, poser, teinte, tronc } from './atelier'
import { agrandir, feuille, pivoter, type Solide, type V2, type V3 } from './solides'

const CORPS = boule(10, 7)
const PERLE = boule(7, 5)
const GRAIN = boule(6, 4)
const ROND = tronc(1, 14)
const FUT = tronc(0.8, 10)
const CONE = tronc(0, 6)

const ENCRE = '#22302a'
/** Une herbe à l'ombre, sous ce qui est posé : elles ne portent pas d'ombre, et sembleraient flotter. */
const ombre = (l: number, p: number, x = 0): Solide => piece(ROND, '#4c9455', [l, 0.6, p], [x, 0.3, 0])
/** La même chose des deux côtés. */
const paire = (f: (cote: 1 | -1) => Solide): Solide[] => [f(1), f(-1)]

/** Un robot de fer-blanc qui fait bonjour. */
const robot = (): Solide[] => [
  ombre(25, 17),
  ...paire((c) => bloc('#5d6f86', 9, 16, 12, c * 8, 0, 0)),
  bloc('#7fb2d9', 34, 28, 20, 0, 14, 0),
  bloc('#fff1d6', 22, 14, 1.5, 0, 21, 10.4),
  ...([['#e2483d', -6], ['#f2b632', 0], ['#4fae4f', 6]] as const).map(([c, x]) => piece(GRAIN, c, [2.2, 2.2, 1.6], [x, 28, 11.4])),
  bloc('#5d6f86', 10, 4, 10, 0, 42, 0),
  bloc('#a9cfe8', 28, 21, 19, 0, 46, 0),
  ...paire((c) => piece(PERLE, '#ffffff', [4.6, 4.6, 2.6], [c * 6.5, 58.5, 9.6])),
  ...paire((c) => piece(GRAIN, ENCRE, [2.2, 2.2, 1.6], [c * 6.5, 58.5, 11.8])),
  bloc('#e2483d', 12, 2.2, 1.5, 0, 50, 9.8),
  bloc('#5d6f86', 1.6, 9, 1.6, 0, 67, 0),
  piece(PERLE, '#e2483d', [3.4, 3.4, 3.4], [0, 78, 0]),
  // Un bras le long du corps, l'autre en l'air.
  bloc('#5d6f86', 6, 20, 7, -20.5, 18, 0),
  piece(PERLE, '#f2b632', [4.4, 4.4, 4.4], [-20.5, 16, 0]),
  bloc('#5d6f86', 6, 24, 7, 20.5, 34, 0),
  piece(PERLE, '#f2b632', [4.8, 4.8, 4.8], [20.5, 61, 0]),
]

/** Un petit dinosaure au long cou, vu de côté. */
const dinosaure = (): Solide[] => [
  ombre(28, 14, -2),
  ...([[-13, 1], [-13, -1], [7, 1], [7, -1]] as const).map(([x, c]) => piece(FUT, '#7d5fbd', [5, 20, 5], [x, 10, c * 7])),
  piece(CORPS, '#9a7bd6', [22, 14, 12.5], [-3, 25, 0]),
  piece(PERLE, '#e9dcf7', [15, 8, 10], [-2, 18.5, 0]),
  piece(CONE, '#9a7bd6', [6.5, 20, 6.5], [-23.5, 22, 0], { tour: { z: 1.9 } }),
  piece(FUT, '#9a7bd6', [6.5, 40, 6.5], [17, 45, 0], { tour: { z: -0.2 } }),
  piece(PERLE, '#9a7bd6', [11, 7.6, 7.6], [22, 67, 0]),
  ...paire((c) => piece(GRAIN, ENCRE, [1.8, 2, 1.4], [25, 69.5, c * 6.6])),
  // Une crête de jouet, du cou à la queue.
  ...([[10, 52, 0.9], [4, 40, 0.6], [-6, 42, 0], [-16, 37, 0.4]] as const).map(([x, y, a]) => piece(CONE, '#f2932b', [4, 9, 2.4], [x, y, 0], { tour: { z: a } })),
]

/** Un ours en peluche assis sur sa nappe, un pot de miel à côté. */
const ours = (): Solide[] => [
  bloc('#e2483d', 58, 0.8, 34, 0, 0, 0),
  ...([[-19.3, -8.5], [0, -8.5], [19.3, -8.5], [-9.6, 8.5], [9.6, 8.5]] as const).map(([x, z]) => bloc('#ffffff', 9.7, 0.4, 17, x, 0.8, z)),
  piece(CORPS, '#a8703c', [14, 17, 12], [-5, 16, -3]),
  piece(PERLE, '#e6c08d', [9, 11, 4], [-5, 15, 6]),
  piece(CORPS, '#a8703c', [12.5, 11.5, 11], [-5, 41, -2]),
  ...paire((c) => piece(PERLE, '#a8703c', [5, 5, 3], [-5 + c * 9.5, 51, -3])),
  piece(PERLE, '#e6c08d', [6, 4.6, 4], [-5, 38, 8]),
  piece(GRAIN, ENCRE, [2.4, 1.8, 1.6], [-5, 40, 12]),
  ...paire((c) => piece(GRAIN, ENCRE, [1.7, 1.9, 1.4], [-5 + c * 5, 45, 7.6])),
  ...paire((c) => piece(PERLE, '#8f5c2f', [5, 5.5, 9], [-5 + c * 10, 5.5, 9])),
  ...paire((c) => piece(PERLE, '#a8703c', [4.4, 9, 4.6], [-5 + c * 14, 22, 2])),
  piece(FUT, '#f2b632', [7, 11, 7], [20, 6.5, 6]),
  bloc('#fff1d6', 13, 2, 13, 20, 12, 6),
]

const COULEURS = ['#e2483d', '#f2932b', '#f7dc4a', '#5fbf5f', '#4a93dc', '#9b6fd0']
/** De quoi l'arc est arrondi. */
const PANS = 18

/** Six bandes de couleur, à plat, visibles des deux côtés. */
function arcEnCiel(rayon: number): Solide[] {
  const bande = rayon * 0.042
  const point = (r: number, i: number): V2 => [Math.cos((i / PANS) * Math.PI) * r, Math.sin((i / PANS) * Math.PI) * r * 0.86]
  const tour = Array.from({ length: PANS + 1 }, (_, i) => i)
  return COULEURS.flatMap((couleur, k) => {
    const [dehors, dedans] = [rayon - k * bande, rayon - (k + 1) * bande]
    const contour = [...tour.map((i) => point(dehors, i)), ...tour.map((i) => point(dedans, PANS - i))]
    return [feuille(contour, teinte(couleur)), pivoter(feuille(contour, teinte(couleur)), Math.PI)]
  })
}

const FORMES: Record<GenreSurprise, (rayon: number) => Solide[]> = { robot, dinosaure, ours, 'arc-en-ciel': arcEnCiel }

/** Dessinées pour `RAYON`, elles suivent la taille de leur place ; l'arc-en-ciel se construit à la sienne. */
export const construireSurprise = (genre: GenreSurprise, rayon: number): Solide[] => {
  const solides = FORMES[genre](rayon)
  return genre === 'arc-en-ciel' || rayon === RAYON ? solides : solides.map((s) => agrandir(s, rayon / RAYON))
}

/** À sa place dans le pays. */
export const surpriseEnPlace = (s: Surprise): Solide[] => poser(construireSurprise(s.genre, s.rayon), [s.x, 0, -s.y], (s.cap * Math.PI) / 180)

/** Le plus qu'on en voie : on devine le pays à travers l'arc-en-ciel. */
export const opacite = (genre: GenreSurprise): number => (genre === 'arc-en-ciel' ? 0.72 : 1)

/** Le point que les parcours visent, à mi-hauteur. */
export const viseeDe = (s: Surprise): V3 => [s.x, s.genre === 'arc-en-ciel' ? s.rayon * 0.76 : s.rayon, -s.y]

/** Ce qu'une surprise ajoute au plus à l'image, en triangles ; au-delà de `PLAFOND` avec elle, elle attend une autre fois. */
export const TRIANGLES = 1000
export const PLAFOND = 32_000
