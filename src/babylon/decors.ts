/**
 * Le pays autour de la voie : gare, maisons, ferme, moulin, étang, arbres, tunnel de feuillage, collines, nuages,
 * ballon, avion. Les formes sont écrites ici une seule fois, sans moteur 3D : la vue « En relief » d'aujourd'hui, la
 * nouvelle et le jeu les dessinent toutes. Millimètres ; x vers la droite du plan, y vers le haut, z vers le bas du plan.
 */
import { creerAlea } from '../domaine/alea'
import { BORD_DECOR, type Decor, type GenreDecor } from '../domaine/decor'
import { bloc, boule, demiAnneau, piece, poser, poserPoint, tourner, tronc, VITRE } from './atelier'
import { basculer, rouler, type Matiere, type Solide, type V3 } from './solides'

const BOULE = boule(14, 10)
// Les petites boules n'ont pas besoin d'être aussi rondes : bêtes et nuages, puis fleurs et pommes, plus petites encore.
const PERLE = boule(7, 5)
const GRAIN = boule(6, 4)
/** Une fleur aplatie, grosse comme un pois : douze triangles de moins, et la vue reste légère. */
const PETALES = boule(6, 3)
const FEUILLAGE = boule(10, 7)
const CONE = tronc(0, 10)
const PYRAMIDE = tronc(0, 4)
const ROND = tronc(1, 12)
const FUT = tronc(0.72, 12)
const ARCHE = demiAnneau(80, 13, 7, 14)
/** Prisme à trois faces, une arête en l'air une fois couché : le toit de la grange. */
const PRISME = tourner(tronc(1, 3), -Math.PI / 6)

export const EAU: Matiere = { couleur: '#4aa3d8', rugosite: 0.25, sorte: 'eau' }
export const NUAGE: Matiere = { couleur: '#ffffff', rugosite: 1, sorte: 'nuage' }

const BOIS = '#8a4a2b'
const ENCRE = '#22302a'
const OR = '#f2b632'
const ROUGE = '#d63a2f'

/** Un canard et sa ronde : le rayon de son cercle, et où il en est à l'ouverture. */
export interface Canard {
  forme: Solide[]
  rayon: number
  phase: number
}

/** Une chose du pays, dans son propre repère. Ce qui bouge est à part, autour du point qui le fait bouger. */
export interface FormeDecor {
  fixe: Solide[]
  /** Les bêtes de la ferme : elles sautent toutes ensemble. */
  betes: Solide[]
  /** La vache posée à la main : on la touche, elle saute. */
  vache: Solide[]
  /** Les ailes du moulin, autour de leur moyeu (`MOYEU`). */
  ailes: Solide[]
  canards: Canard[]
}

export const MOYEU: V3 = [0, 66, -22]
/** Hauteur des canards sur l'eau. */
export const FLOTTE = 1.4

function maison(variante: number): Solide[] {
  const murs = ['#fff1d6', '#f7c9b0', '#cfe3f7', '#ffe08a'][variante % 4]!
  const toit = [ROUGE, '#2a5fb0', BOIS, ROUGE][(variante >> 2) % 4]!
  return [
    bloc(murs, 44, 34, 38, 0, 0, 0, true),
    piece(PYRAMIDE, toit, [36, 24, 36], [0, 46, 0], { ombre: true, tour: { y: Math.PI / 4 } }),
    bloc(BOIS, 9, 17, 1.5, -9, 0, -19.4),
    bloc(VITRE, 10, 10, 1.5, 9, 14, -19.4),
    bloc(VITRE, 1.5, 10, 10, 22.4, 14, 0),
    bloc(toit, 6, 14, 6, 10, 44, 6),
  ]
}

/** Le quai longe la voie (côté -z), le bâtiment est derrière. */
const gare = (): Solide[] => [
  bloc('#c9c4b8', 118, 6, 26, 0, 0, -45),
  bloc(OR, 118, 0.6, 3, 0, 6, -55),
  bloc('#fff1d6', 86, 36, 34, 0, 0, 2, true),
  bloc('#4d5d73', 100, 5, 62, 0, 36, -10, true),
  bloc('#4d5d73', 22, 16, 22, 0, 41, 2, true),
  bloc(BOIS, 12, 20, 1.5, 0, 6, -15.4),
  bloc(VITRE, 14, 11, 1.5, -26, 15, -15.4),
  bloc(VITRE, 14, 11, 1.5, 26, 15, -15.4),
  bloc('#f4dc3a', 30, 8, 1.5, 0, 43, -9.4),
  bloc(BOIS, 22, 2, 7, -36, 11, -40),
  bloc(ENCRE, 2, 30, 2, 50, 6, -42),
  piece(ROND, '#ffffff', [5, 1.2, 5], [0, 49, -9.4], { tour: { x: Math.PI / 2 } }),
  piece(PERLE, VITRE, [4, 4, 4], [50, 38, -42]),
  bloc(ENCRE, 3, 28, 3, 48, 36, -37),
  bloc(ENCRE, 3, 28, 3, -48, 36, -37),
]

const animal = (corps: string, tete: string, t: number): Solide[] => [
  piece(PERLE, corps, [8 * t, 6 * t, 5.5 * t], [0, 9 * t, 0]),
  piece(PERLE, tete, [3.6 * t, 3.6 * t, 3.4 * t], [8.5 * t, 12 * t, 0]),
  bloc('#3a2a20', 10 * t, 5 * t, 6 * t, 0, 0, 0),
]

const ferme = (): Solide[] => [
  bloc('#c0392b', 54, 34, 44, -20, 0, 14, true),
  piece(PRISME, '#5b4636', [16, 58, 28], [-20, 42, 14], { ombre: true, tour: { z: Math.PI / 2 } }),
  bloc('#ffffff', 18, 22, 1.5, -20, 0, -8.4),
  bloc(VITRE, 9, 8, 1.5, -20, 25, -8.4),
  // L'enclos des bêtes.
  ...([[30, -40, 80, 2.5], [30, 30, 80, 2.5], [-10, -5, 2.5, 70], [70, -5, 2.5, 70]] as const).map(([x, z, l, p]) => bloc('#e8d6b0', l, 3, p, x, 6, z)),
  // Ses poteaux, plus hauts que la lisse : sans eux, au ras du sol, le cadre flottait.
  ...([[-10, -40], [30, -40], [70, -40], [-10, -5], [70, -5], [-10, 30], [30, 30], [70, 30]] as const).map(([x, z]) => bloc('#d9c08f', 4.4, 12, 4.4, x, 0, z)),
]

const troupeau = (): Solide[] => [
  ...poser([...animal('#ffffff', '#3a2a20', 1.25), piece(PERLE, '#3a2a20', [4.5, 3, 4], [-3, 15, 3.5])], [38, 0, -18]),
  ...poser(animal('#b0703c', '#ffffff', 1.15), [52, 0, 12], 2.2),
  ...poser(animal('#f4a7b9', '#f4a7b9', 0.8), [18, 0, 10], -1),
  ...([[26, -26, 0.5], [60, -24, 2.6], [44, 20, 4]] as const).flatMap(([x, z, r]) => poser(animal('#fdfdf6', '#2b2b2b', 0.75), [x, 0, z], r)),
]

const moulin = (): Solide[] => [
  piece(FUT, '#fff8ea', [22, 74, 22], [0, 37, 0], { ombre: true }),
  piece(CONE, ROUGE, [21, 22, 21], [0, 85, 0], { ombre: true }),
  bloc(BOIS, 9, 16, 1.5, 0, 0, -21.6),
  bloc(VITRE, 7, 8, 1.5, 0, 42, -18.4),
]

// La toile part du bord de son bâton : devant lui, elle le cachait de dos, et il la perçait d'un pointillé sombre.
const ailes = (): Solide[] => [
  ...[0, 1, 2, 3].flatMap((i) => [bloc(BOIS, 2.4, 46, 1.6, 0, 0, 0), bloc('#ffffff', 10.8, 34, 1, 6.6, 10, 0.6, true)].map((s) => rouler(s, (i * Math.PI) / 2))),
  piece(PERLE, OR, [4, 4, 4], [0, 0, 0]),
]

const etang = (): Solide[] => [
  piece(ROND, '#d9c79a', [60, 1, 50], [0, 0.5, 0]),
  // Un bon millimètre plus haut que la berge : au même niveau ou presque, un appareil modeste les mélangeait en pointillé.
  piece(ROND, EAU, [54, 1.4, 44], [0, 1.7, 0]),
  ...([[-40, 22], [-34, 30], [44, -18]] as const).flatMap(([x, z]) => [bloc('#4f9a4a', 1.6, 20, 1.6, x, 0, z), bloc('#6b4a2b', 3, 8, 3, x, 18, z)]),
  piece(ROND, '#5fb060', [8, 0.6, 8], [14, 2.8, 16]),
  piece(PERLE, '#f48fb1', [3, 2.4, 3], [14, 4.4, 16]),
]

const canard = (i: number): Canard => {
  const robe = i === 0 ? '#ffffff' : '#f2d02b'
  return {
    forme: [piece(PERLE, robe, [5, 3.6, 3.6], [0, 4, 0]), piece(PERLE, robe, [2.6, 2.6, 2.6], [4, 7.6, 0]), piece(CONE, '#f2932b', [1.2, 3, 1.2], [7, 7.4, 0], { tour: { z: -Math.PI / 2 } })],
    rayon: 18 + i * 9,
    phase: i * 2.1,
  }
}

/** Où se tient un canard, autour du milieu de son étang, et vers où il nage. */
export const surLEau = ({ rayon, phase }: Pick<Canard, 'rayon' | 'phase'>, avance: number): { lieu: V3; tour: number } => {
  const a = avance + phase
  return { lieu: [Math.cos(a) * rayon, FLOTTE, Math.sin(a) * rayon * 0.8], tour: -a - Math.PI / 2 }
}

function arbre(variante: number): Solide[] {
  const h = 62 + (variante % 46)
  if (variante % 3 === 0) {
    // Un pommier rond, avec ses pommes.
    return [
      piece(ROND, '#8a6234', [5, h * 0.45, 5], [0, h * 0.22, 0]),
      piece(FEUILLAGE, '#4fae4f', [h * 0.36, h * 0.34, h * 0.36], [0, h * 0.68, 0], { ombre: true }),
      ...([[0.4, 0.5], [2.4, 0.9], [4.4, 0.6], [5.6, 1.1]] as const).map(([a, b]) => piece(GRAIN, ROUGE, [3.4, 3.4, 3.4], [Math.cos(a) * h * 0.33, h * (0.52 + b * 0.2), Math.sin(a) * h * 0.33])),
    ]
  }
  const vert = variante % 2 ? '#2f8f4e' : '#3fa45a'
  return [
    piece(ROND, '#8a6234', [5, h * 0.3, 5], [0, h * 0.15, 0]),
    piece(CONE, vert, [h * 0.4, h * 0.6, h * 0.4], [0, h * 0.52, 0], { ombre: true }),
    piece(CONE, vert, [h * 0.3, h * 0.5, h * 0.3], [0, h * 0.86, 0], { ombre: true }),
  ]
}

const tunnel = (): Solide[] => [
  ...[0, 1, 2, 3, 4].map((i) => piece(ARCHE, ['#3fa45a', '#2f8f4e', '#57b860'][i % 3]!, [1, 1, 1], [(i - 2) * 23, 0, 0], { ombre: true, tour: { y: Math.PI / 2 } })),
  // Quelques fleurs piquées dans le feuillage.
  ...Array.from({ length: 9 }, (_, i) => {
    const a = 0.35 + (i * 2.4) / 8
    return piece(GRAIN, ['#ffffff', '#f48fb1', '#ffd54a'][i % 3]!, [4, 4, 4], [((i * 37) % 100) - 50, Math.sin(a) * 92, Math.cos(a) * 92])
  }),
]

const FLEURS = ['#ffffff', '#f48fb1', '#ffd54a', '#e2483d', '#b48be8']
/** Un coussin de feuilles, et quatre fleurs aplaties au cœur jaune (orange sur les jaunes) : des boules nues passaient pour des billes. */
const bouquet = (variante: number): Solide[] => [
  piece(GRAIN, '#4f9a4a', [13, 5, 13], [0, 0.5, 0]),
  ...Array.from({ length: 4 }, (_, k) => {
    const a = k * 1.57 + variante
    const r = k === 0 ? 0 : 7 + ((variante + k * 13) % 5)
    const t = 3 + ((variante + k) % 3) * 0.6
    const petales = FLEURS[(variante + k) % FLEURS.length]!
    const [x, y, z] = [Math.cos(a) * r, 4.2 + (k === 0 ? 3.5 : (k % 2) * 1.6), Math.sin(a) * r]
    return [piece(PETALES, petales, [t * 1.2, t * 0.6, t * 1.2], [x, y, z]), bloc(petales === '#ffd54a' ? '#e8862e' : '#ffd54a', t * 0.8, t * 0.5, t * 0.8, x, y + t * 0.35, z)]
  }).flat(),
]

/**
 * La vache posée à la main, comme sur le bouton et le plan : blanche ou brune, à cornes et museau rose. Bien plus
 * grosse que dans l'enclos, pour se voir sur un téléphone ; centrée, elle tient dans la place qui lui est réservée.
 */
function vachePosee(variante: number): Solide[] {
  const [corps, tete, t] = ([['#ffffff', '#3a2a20', 2.8], ['#b0703c', '#b0703c', 2.7]] as const)[variante % 2]!
  const g = [
    ...animal(corps, tete, t),
    ...[-2, 2].flatMap((z) => [
      piece(GRAIN, ENCRE, [1.4, 1.4, 1.4], [11.4 * t, 13.4 * t, z * t]),
      piece(CONE, '#e8d6b0', [0.9 * t, 3.2 * t, 0.9 * t], [8 * t, 16.2 * t, z * 1.2 * t], { tour: { x: Math.sign(z) * 0.6 } }),
    ]),
    piece(PERLE, '#f4a7b9', [1.8 * t, 1.6 * t, 2.4 * t], [11.6 * t, 10.8 * t, 0]),
  ]
  // La tête et le museau dépassent devant : la bête recule d'autant.
  return poser(g, [-2.7 * t, 0, 0])
}

/** Une bête du jeu en deux morceaux, pour qu'elle baisse la tête et broute : `cou` est le point qui la fait pivoter, `taille` son pas de dessin. */
export interface Bete {
  corps: Solide[]
  tete: Solide[]
  cou: V3
  taille: number
}
export type Espece = 'blanche' | 'brune' | 'tachetee' | 'mouton'

/** Les vaches qu'on pose à la main (`tachetee` : la blanche, avec des taches qui la distinguent d'un mouton vue d'en haut), et le mouton de l'enclos, agrandi comme elles et avec sa houppe. */
export function bete(espece: Espece): Bete {
  const taille = espece === 'mouton' ? 2.4 : espece === 'brune' ? 2.7 : 2.8
  const tout =
    espece === 'mouton' ?
      poser([...animal('#fdfdf6', '#2b2b2b', taille), piece(PERLE, '#fdfdf6', [2.4 * taille, 1.8 * taille, 2.6 * taille], [7.6 * taille, 15 * taille, 0])], [-2.7 * taille, 0, 0])
    : vachePosee(espece === 'brune' ? 1 : 0)
  // Vue d'en haut au téléphone, la tête noire dit que c'est un mouton, pas un caillou.
  if (espece === 'mouton') tout[1] = piece(PERLE, '#2b2b2b', [4.9 * taille, 4.4 * taille, 4.4 * taille], [(9.2 - 2.7) * taille, 12 * taille, 0])
  // `animal` donne le corps, la tête, puis les pattes ; tout ce qu'on lui ajoute tient à la tête.
  const taches = espece === 'tachetee' ? ([[-3.4, 1.8, 3.2], [1.2, -2, 2.8], [-6, -1.6, 2.2]] as const).map(([x, z, r]) => piece(PERLE, '#3a2a20', [r * taille, 2 * taille, r * 0.9 * taille], [(x - 2.7) * taille, 13.2 * taille, z * taille])) : []
  return { corps: [tout[0]!, tout[2]!, ...taches], tete: tout.filter((_, i) => i !== 0 && i !== 2), cou: [3.6 * taille, 10 * taille, 0], taille }
}

const FIXES: Record<GenreDecor, (variante: number) => Solide[]> = {
  maison,
  gare,
  ferme,
  moulin,
  etang,
  arbre,
  tunnel,
  fleurs: bouquet,
  // Elle bouge : elle est à part, dans `vache`.
  animal: () => [],
  // La route et ses barrières se dessinent avec la voie.
  passage: () => [],
}

export function construireDecor({ genre, variante }: Pick<Decor, 'genre' | 'variante'>): FormeDecor {
  return {
    fixe: FIXES[genre](variante),
    betes: genre === 'ferme' ? troupeau() : [],
    vache: genre === 'animal' ? vachePosee(variante) : [],
    ailes: genre === 'moulin' ? ailes() : [],
    canards: genre === 'etang' ? [0, 1, 2].map(canard) : [],
  }
}

/** Où se pose une chose, et de combien elle tourne autour de la verticale. Un bouquet n'a pas de côté. */
export const placeDe = (d: Pick<Decor, 'genre' | 'x' | 'y' | 'cap'>): { lieu: V3; tour: number } => ({ lieu: [d.x, 0, -d.y], tour: d.genre === 'fleurs' ? 0 : (d.cap * Math.PI) / 180 })

/** Tout d'une seule pièce et immobile, à sa place, comme à l'ouverture de la vue : pour le jeu. */
export function figurine(d: Decor): Solide[] {
  const f = construireDecor(d)
  const { lieu, tour } = placeDe(d)
  const canards = f.canards.flatMap((c) => {
    const ici = surLEau(c, 0)
    return poser(c.forme, ici.lieu, ici.tour)
  })
  return poser([...f.fixe, ...f.betes, ...f.vache, ...poser(f.ailes, MOYEU), ...canards], lieu, tour)
}

/** Les bonshommes sont plus gros que nature : sur un téléphone, à leur taille de jouet, ils ne faisaient que 15 pixels de haut. */
export const GROS = 1.75
/** Où ils attendent sur le quai, dans le repère de la gare. */
export const ATTENTE: readonly V3[] = [[-22, 6, -47], [4, 6, -51], [28, 6, -47]]
export const VOYAGEURS = ATTENTE.length

/** De gros bonshommes de coffre à jouets : un fût de couleur, une tête ronde, deux yeux tournés vers la voie. */
export const voyageur = (rang: number): Solide[] => [
  piece(FUT, [ROUGE, '#2a5fb0', OR][rang % 3]!, [8, 20, 8], [0, 10, 0], { ombre: true }),
  piece(PERLE, '#f3c9a5', [6.5, 6.5, 6.5], [0, 25.5, 0], { ombre: true }),
  ...[-2.4, 2.4].map((x) => piece(GRAIN, ENCRE, [1, 1, 1], [x, 26.5, -5.8])),
]

/** Le signal du quai : une flèche orange (l'enseigne est jaune) qui danse au-dessus de ceux qui attendent. Elle dit « arrête-toi là » sans un mot. */
export const fleche = (): Solide[] => [basculer(piece(CONE, '#ff6a1f', [10, 15, 10], [0, 0, 0], { ombre: true }), Math.PI)]
export const SIGNAL: V3 = [4, 80, -47]

/** Au loin : collines, montagnes enneigées, autour du milieu du circuit. Assez loin pour ne jamais toucher la voie. */
export function lointain(taille: number): Solide[] {
  const collines = Array.from({ length: 9 }, (_, i) => {
    const a = i * 0.7 + 0.3
    const l = taille * (0.42 + ((i * 3) % 4) * 0.1)
    // Autour d'un petit circuit, les arbres vont plus loin que lui : la colline commence après le dernier.
    const r = Math.max(taille * (1.9 + ((i * 7) % 5) * 0.16), Math.SQRT2 * (taille / 2 + BORD_DECOR) + 48 + l)
    return piece(BOULE, ['#5fb060', '#6cbd68', '#4fa458'][i % 3]!, [l, l * 0.42, l], [Math.cos(a) * r, 0, Math.sin(a) * r])
  })
  const montagnes = ([[2.3, 1], [2.75, 0.72], [5.1, 0.85]] as const).flatMap(([a, h]) => {
    const r = taille * 3.1
    const haut = taille * 1.15 * h
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]
    return [
      piece(CONE, '#7f93a8', [haut * 0.75, haut, haut * 0.75], [x, haut / 2, z]),
      piece(CONE, '#ffffff', [haut * 0.75 * 0.36, haut * 0.36, haut * 0.75 * 0.36], [x, haut * 0.823, z]),
    ]
  })
  return [...collines, ...montagnes]
}

/** Les nuages, autour du milieu du circuit : ils dérivent tous ensemble. */
export const nuages = (taille: number): Solide[] =>
  Array.from({ length: 8 }, (_, i) => {
    const a = i * 0.785 + 0.4
    const r = taille * (1.5 + (i % 3) * 0.55)
    const s = taille * (0.1 + (i % 3) * 0.03)
    const nuage = [
      piece(PERLE, NUAGE, [s * 1.5, s * 0.6, s], [0, 0, 0]),
      piece(PERLE, NUAGE, [s, s * 0.7, s * 0.8], [s * 0.9, s * 0.2, 0]),
      piece(PERLE, NUAGE, [s * 0.9, s * 0.55, s * 0.7], [-s, s * 0.1, 0]),
    ]
    return poser(nuage, [Math.cos(a) * r, taille * (0.42 + (i % 4) * 0.1), Math.sin(a) * r], -a + Math.PI / 2)
  }).flat()

export function ballon(taille: number): Solide[] {
  const c = taille * 0.11
  return [
    piece(BOULE, '#e2483d', [c, c * 1.15, c], [0, 0, 0]),
    piece(BOULE, '#ffd54a', [c * 1.01, c * 0.4, c * 1.01], [0, 0, 0]),
    bloc(BOIS, c * 0.4, c * 0.32, c * 0.4, 0, -c * 1.75, 0),
    bloc(BOIS, c * 0.05, c * 0.7, c * 0.05, 0, -c * 1.5, 0),
  ]
}

/** Le nez vers +x, penché dans son virage. */
export function avion(taille: number): Solide[] {
  const c = taille * 0.05
  return [
    piece(BOULE, OR, [c * 2, c * 0.5, c * 0.5], [0, 0, 0]),
    bloc(ROUGE, c * 0.8, c * 0.1, c * 3.4, c * 0.2, 0, 0),
    bloc(ROUGE, c * 0.5, c * 0.1, c * 1.3, -c * 1.7, c * 0.1, 0),
    bloc(ROUGE, c * 0.5, c * 0.6, c * 0.1, -c * 1.7, c * 0.1, 0),
  ].map((s) => basculer(s, -0.25))
}

/** Le soleil ou la lune, un disque de lumière autour du milieu du circuit ; et les étoiles, toujours les mêmes. */
export const astre = (quoi: 'soleil' | 'lune', taille: number): Solide => {
  const [couleur, a, hauteur] = quoi === 'soleil' ? (['#ffe27a', 4.0, 2.2] as const) : (['#fff6d0', 4.4, 1.9] as const)
  const r = taille * 0.32
  return piece(BOULE, couleur, [r, r, r], [Math.cos(a) * taille * 6, taille * hauteur, Math.sin(a) * taille * 6])
}

export function etoiles(taille: number): number[] {
  const hasard = creerAlea(1912)
  return Array.from({ length: 260 }, () => {
    const a = hasard() * Math.PI * 2
    const elevation = 0.06 + hasard() * 1.3
    const r = taille * 7
    return [Math.cos(a) * Math.cos(elevation) * r, Math.sin(elevation) * r, Math.sin(a) * Math.cos(elevation) * r]
  }).flat()
}

/** Un point qu'on retrouve à l'écran : ce qui se touche, et ce que les parcours regardent. */
export interface Repere {
  niveau: string
  point: V3
}

/** Hauteur du point regardé, et fenêtres, dans le repère de chaque chose. */
const VISEES: Record<GenreDecor, { point: V3; fenetres: V3[] }> = {
  maison: { point: [0, 17, 0], fenetres: [[9, 14, -20.4], [23.4, 14, 0]] },
  gare: { point: [0, 18, 2], fenetres: [[-26, 15, -16.4], [26, 15, -16.4]] },
  ferme: { point: [-20, 17, 14], fenetres: [[-20, 25, -9.4]] },
  moulin: { point: [0, 37, 0], fenetres: [[0, 42, -19.4]] },
  etang: { point: [0, 1.6, 0], fenetres: [] },
  tunnel: { point: [0, 93, 0], fenetres: [] },
  arbre: { point: [0, 40, 0], fenetres: [] },
  fleurs: { point: [0, 3.5, 0], fenetres: [] },
  animal: { point: [0, 16, 0], fenetres: [] },
  passage: { point: [0, 12, 0], fenetres: [] },
}

export function reperesDuPays(decor: readonly Decor[]): Repere[] {
  const sur = (d: Decor, niveau: string, point: V3): Repere => ({ niveau, point: poserPoint(point, placeDe(d).lieu, placeDe(d).tour) })
  return [
    ...decor.filter((d) => d.genre === 'gare').flatMap((d) => [sur(d, 'voyageur-pied', [4, 6, -47]), sur(d, 'voyageur-tete', [4, 6 + 32 * GROS, -47]), sur(d, 'quai', [4, 26, -47])]),
    ...decor.flatMap((d) => [
      sur(d, d.genre, VISEES[d.genre].point),
      ...(d.genre === 'ferme' ? [sur(d, 'betes', [38, 12, -10])] : []),
      ...VISEES[d.genre].fenetres.map((f) => sur(d, 'fenetre', f)),
    ]),
  ]
}
