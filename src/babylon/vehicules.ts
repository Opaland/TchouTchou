/**
 * Les véhicules du train, dessinés une seule fois pour toute l'application : la nouvelle vue en relief, le jeu, et
 * la vue three.js tant qu'elle existe. Construits l'avant vers +z, posés sur le dessus du rail (y = 0), en
 * millimètres. Rien ne dépasse 46 mm : le train passe sous le pont.
 */
import { suiteAssortie, type GenreVehicule } from '../domaine/materiel'
import { locomotive, type ModeleLoco } from '../domaine/locomotives'
import {
  basculer, boite as cube, cylindre, deplacer, disque, feuille, peau, pivoter, planche, refleter, reunir, rouler, tournage,
  type Lot, type Matiere, type Solide, type V2, type V3,
} from './solides'

export interface Roue {
  /** Sa place : le centre est à la hauteur de son rayon. */
  x: number
  z: number
  rayon: number
  /** Le pneu et son moyeu, autour de l'axe ; toutes les roues de même taille d'un véhicule partagent cette forme. */
  forme: Lot
}

/** La barre qui relie les grandes roues d'une locomotive à vapeur. Elle ne tourne pas : elle suit en rond leurs boutons. */
export interface Bielle {
  /** Autour du point qui suit le bouton de la roue du milieu. */
  forme: Lot
  /** L'axe de cette roue, et son rayon. */
  y: number
  z: number
  rayon: number
  /** Du milieu de la roue à son bouton. */
  course: number
}

/** Où est la bielle (hauteur, puis place le long de la voie) quand la locomotive a fait ce chemin. */
export function placerBielle({ y, z, rayon, course }: Bielle, chemin: number): [y: number, z: number] {
  return [y + course * Math.cos(chemin / rayon), z + course * Math.sin(chemin / rayon)]
}

export interface Forme {
  genre: GenreVehicule
  /** La caisse seule : c'est elle qui penche et tangue, pas les roues. */
  caisse: Lot[]
  roues: Roue[]
  bielle?: Bielle
  /** Demi-distance entre les deux essieux, le long de la voie. */
  empattement: number
  /** Sommet de la cheminée (locomotive à vapeur). */
  cheminee?: V3
  /** Phares et fenêtres, allumés la nuit. */
  lumieres: Matiere[]
  /** Longueur devant et derrière le milieu des essieux, quand elle n'est pas celle d'une locomotive (30) ou d'un wagon (24). */
  avant?: number
  arriere?: number
}

/**
 * Distance, le long de la voie, du milieu de chaque véhicule derrière celui de tête.
 * Bout à bout, avec le jeu d'un attelage : 62 mm puis 54 mm pour une locomotive et ses wagons de bois.
 */
export function reculsDeLaRame(train: Pick<Forme, 'avant' | 'arriere'>[]): number[] {
  const reculs = train.length > 0 ? [0] : []
  for (let i = 1; i < train.length; i++) reculs.push(reculs[i - 1]! + (train[i - 1]!.arriere ?? (i === 1 ? 30 : 24)) + (i === 1 ? 8 : 6) + (train[i]!.avant ?? 24))
  return reculs
}

const matiere = (couleur: string, rugosite = 0.55): Matiere => ({ couleur, rugosite, sorte: 'peinte' })
const lumiere = (): Matiere => ({ couleur: '#fff3b0', rugosite: 0.4, sorte: 'phare' })
/** À l'arrière, des feux éteints, d'un grenat sombre : le rouge franc est celui de la légende des hauteurs. */
const feuDeQueue = (): Matiere => matiere('#7c2340', 0.4)
const vitre = (): Matiere => ({ couleur: '#bfe3f2', rugosite: 0.3, sorte: 'vitre' })
/** Un grand pare-brise sombre. Il ne s'allume pas : la nuit, ce serait un aplat jaune, et un conducteur roule sans lumière. */
const pareBrise = (couleur: string): Matiere => matiere(couleur, 0.3)
/** Vitres sombres des trains d'aujourd'hui : elles s'allument la nuit comme les autres. */
const vitreSombre = (couleur = '#35506e'): Matiere => ({ ...vitre(), couleur })

const boite = (l: number, h: number, p: number, mat: Matiere, x = 0, y = 0, z = 0): Solide => deplacer(cube(l, h, p, mat), x, y, z)

/** Cylindre couché dans le sens de la marche. */
const tube = (rayon: number, longueur: number, mat: Matiere, y: number, z: number): Solide => deplacer(basculer(cylindre(rayon, rayon, longueur, 20, mat, true), Math.PI / 2), 0, y, z)

/**
 * Une tranche de caisse, à l'endroit `z` de la voie : demi-largeur, bas, haut, rayon des épaules, et les
 * hauteurs où la peinture change. D'une tranche à l'autre, la surface est tendue comme une peau : un nez
 * s'affine en largeur et en hauteur à la fois, sans boîtes empilées.
 */
type Tranche = [z: number, w: number, bas: number, haut: number, r: number, ...peinture: number[]]

/** Où l'on peint : un flanc (la bande `j`, comptée d'en bas), le dessus, ou la face d'un bout. */
type Lieu = 'flanc' | 'toit' | 'bout' | 'dessous'

/** Les bandes au-dessus des `n` hauteurs de peinture : au-delà, c'est l'arrondi de l'épaule. */
const epaule = (j: number, peintures: number) => j >= peintures + 2

function contourDe([, w, bas, haut, r, ...peinture]: Tranche): [x: number, y: number][] {
  const chanfrein = Math.min(1.2, w / 3, (haut - bas) / 4)
  const rayon = Math.min(r, w - 0.5, haut - bas - chanfrein)
  const serre = (y: number) => Math.min(Math.max(y, bas + chanfrein), haut - rayon)
  return [
    [w - chanfrein, bas],
    [w, bas + chanfrein],
    ...peinture.map((y): [number, number] => [w, serre(y)]),
    ...[0, 30, 60, 90].map((a): [number, number] => [w - rayon + rayon * Math.cos((a * Math.PI) / 180), haut - rayon + rayon * Math.sin((a * Math.PI) / 180)]),
  ]
}

/**
 * La caisse d'un véhicule, arrondie comme un jouet tourné dans le bois. Les tranches vont de l'arrière vers
 * l'avant. La peinture est posée sur la surface même (`peindre`), et non par des plaques en relief.
 * Quelques centaines de triangles.
 */
function caisseProfilee(tranches: Tranche[], peindre: (i: number, j: number, lieu: Lieu) => Matiere, bouts: { arriere?: boolean; avant?: boolean } = {}): Solide[] {
  const contours = tranches.map(contourDe)
  const rangs = contours[0]!.length
  const triangles: Parameters<typeof peau>[0] = []
  const sommet = (i: number, j: number, cote: number): V3 => [contours[i]![j]![0] * cote, contours[i]![j]![1], tranches[i]![0]]
  const triangle = (a: V3, b: V3, c: V3, mat: Matiere) => {
    // Les bandes écrasées par un nez bas ne font aucune surface : inutile de les donner à dessiner.
    const [u, v] = [b, c].map((p) => p.map((k, axe) => k - a[axe]!))
    const aire = Math.hypot(u![1]! * v![2]! - u![2]! * v![1]!, u![2]! * v![0]! - u![0]! * v![2]!, u![0]! * v![1]! - u![1]! * v![0]!) / 2
    if (aire >= 0.01) triangles.push({ sommets: [a, b, c], matiere: mat })
  }
  const carreau = (a: V3, b: V3, c: V3, d: V3, mat: Matiere) => {
    triangle(a, b, c, mat)
    triangle(a, c, d, mat)
  }
  const dernier = tranches.length - 1
  for (let i = 0; i < dernier; i++) {
    for (let j = 0; j < rangs - 1; j++) {
      const mat = peindre(i, j, 'flanc')
      carreau(sommet(i, j, 1), sommet(i, j + 1, 1), sommet(i + 1, j + 1, 1), sommet(i + 1, j, 1), mat)
      carreau(sommet(i, j, -1), sommet(i + 1, j, -1), sommet(i + 1, j + 1, -1), sommet(i, j + 1, -1), mat)
    }
    carreau(sommet(i, rangs - 1, -1), sommet(i + 1, rangs - 1, -1), sommet(i + 1, rangs - 1, 1), sommet(i, rangs - 1, 1), peindre(i, rangs - 1, 'toit'))
    carreau(sommet(i, 0, -1), sommet(i, 0, 1), sommet(i + 1, 0, 1), sommet(i + 1, 0, -1), peindre(i, 0, 'dessous'))
  }
  for (let j = 0; j < rangs - 1; j++) {
    if (bouts.avant !== false) carreau(sommet(dernier, j, -1), sommet(dernier, j, 1), sommet(dernier, j + 1, 1), sommet(dernier, j + 1, -1), peindre(dernier, j, 'bout'))
    if (bouts.arriere !== false) carreau(sommet(0, j, 1), sommet(0, j, -1), sommet(0, j + 1, -1), sommet(0, j + 1, 1), peindre(0, j, 'bout'))
  }
  return peau(triangles)
}

/** Un détail posé sur une caisse : il ne porte pas d'ombre, et ne coûte donc qu'une fois à dessiner. */
const detail = (l: number, h: number, p: number, mat: Matiere, x = 0, y = 0, z = 0): Solide => deplacer(cube(l, h, p, mat, false), x, y, z)

/** Un rectangle à une seule face, tournée vers +z, centré. */
const carre = (l: number, h: number, mat: Matiere): Solide => feuille([[-l / 2, -h / 2], [l / 2, -h / 2], [l / 2, h / 2], [-l / 2, h / 2]], mat)

/** Un trait posé sur un pare-brise en retrait, de [place, hauteur] en bas à [place, hauteur] en haut : il n'a qu'un côté. */
function montant(large: number, [z0, y0]: [number, number], [z1, y1]: [number, number], mat: Matiere): Solide {
  const penche = Math.atan2(z1 - z0, y1 - y0)
  return deplacer(basculer(carre(large, Math.hypot(z1 - z0, y1 - y0), mat), penche), 0, (y0 + y1) / 2 - Math.sin(penche) * 0.15, (z0 + z1) / 2 + Math.cos(penche) * 0.15)
}

/** Un plancher à une seule face, tournée vers le haut, entre deux places. */
const tablier = (large: number, z0: number, z1: number, y: number, mat: Matiere): Solide => deplacer(basculer(carre(large, z1 - z0, mat), -Math.PI / 2), 0, y, (z0 + z1) / 2)

/** Un rond posé sur une face qui regarde devant : il n'a qu'un côté. */
const pastille = (rayon: number, mat: Matiere, x: number, y: number, z: number): Solide => deplacer(disque(rayon, 12, mat), x, y, z)

/**
 * Une découpe de peinture, [place, hauteur], posée à l'identique sur les deux flancs, à `x` de l'axe.
 * Elle n'a que sa face du dehors : depuis le poste de la diesel, l'œil est dans la caisse, et l'envers
 * d'une plaque épaisse se peindrait en travers de la vue.
 */
function decoupe(x: number, points: V2[], mat: Matiere): Solide[] {
  const flanc = () => deplacer(pivoter(feuille(points, mat), -Math.PI / 2), -x, 0, 0)
  return [flanc(), refleter(flanc())]
}

/** Une plaque aux coins coupés sur les deux flancs : vitre, porte, carénage de bogie. */
function flancs(x: number, y: number, z: number, long: number, haut: number, mat: Matiere, coin = 1.5, epais = 0.6, penche = 0): Solide[] {
  const [a, b, c] = [long / 2, haut / 2, Math.min(coin, long / 2.2, haut / 2.2)]
  // Chaque coin passe par son milieu : un arrondi, pas un pan coupé.
  const d = c * 0.29
  const contour = (
    [
      [-a + c, -b], [a - c, -b], [a - d, -b + d], [a, -b + c],
      [a + penche, b - c], [a - d + penche, b - d], [a - c + penche, b],
      [-a + c + penche, b], [-a + d + penche, b - d], [-a + penche, b - c],
      [-a, -b + c], [-a + d, -b + d],
    ] satisfies V2[]
  ).filter(([u, v], i, tous) => u !== tous.at(i - 1)![0] || v !== tous.at(i - 1)![1])
  // Une plaque mince (vitre, porte, nervure) n'a que sa face du dehors : sa tranche ne se voit pas, et elle
  // coûtait à dessiner quatre fois plus que la face elle-même.
  if (epais <= 0.8) return decoupe(x + epais / 2, contour, mat).map((s) => deplacer(s, 0, y, z))
  return [-1, 1].map((cote) => deplacer(pivoter(planche(contour, epais, mat), -Math.PI / 2), epais / 2 + cote * x, y, z))
}

/** Les carénages arrondis qui coiffent les deux roues d'un bogie. */
function bogies(mat: Matiere, centres: number[], long = 17, y = 10): Solide[] {
  return centres.flatMap((z) => flancs(15.6, y, z, long, 6, mat, 2.6, 1.4))
}

/** Une pièce ronde « au tour » : son profil [rayon, hauteur], tourné autour de l'axe. */
function tour(profil: V2[], mat: Matiere, x: number, y: number, z: number, axe: 'y' | 'z' = 'y', pans = 14): Solide {
  const s = tournage(profil, pans, mat)
  return deplacer(axe === 'z' ? basculer(s, Math.PI / 2) : s, x, y, z)
}

/** Une plaque couchée sur une face en pente, de `bas` à `haut` : pare-brise, vitre de cabine. */
function plaque(largeur: number, bas: [number, number], haut: [number, number], mat: Matiere, x = 0): Solide {
  const [dz, dy] = [haut[0] - bas[0], haut[1] - bas[1]]
  return deplacer(basculer(cube(largeur, Math.hypot(dz, dy), 0.7, mat, false), Math.atan2(dz, dy)), x, (bas[1] + haut[1]) / 2, (bas[0] + haut[0]) / 2)
}

/** Un petit cylindre : tampon, ventilateur, aimant, feu. `axe` dit dans quel sens il se dresse. */
function plot(rayon: number, hauteur: number, mat: Matiere, x: number, y: number, z: number, axe: 'y' | 'z' = 'y', pans = 10): Solide {
  const s = cylindre(rayon, rayon, hauteur, pans, mat)
  return deplacer(axe === 'z' ? basculer(s, Math.PI / 2) : s, x, y, z)
}

/** La traverse et les deux tampons au bout d'une caisse ; `sens` vaut 1 à l'avant, -1 à l'arrière. */
function tampons(traverse: Matiere, metal: Matiere, z: number, sens: 1 | -1, y = 12.5): Solide[] {
  return [detail(27, 4, 2, traverse, 0, y, z), ...[-9, 9].map((x) => plot(2.3, 2.6, metal, x, y, z + sens * 2, 'z'))]
}

/** La jupe sous un bout de caisse : de face, les roues ne font plus deux poteaux sous le train. */
const jupe = (mat: Matiere, z: number, large = 19, bas = 6, haut = 11): Solide => detail(large, haut - bas, 2.4, mat, 0, (bas + haut) / 2, z)

/** Les phares : deux petites pastilles bombées, à fleur de la face. */
const phares = (mat: Matiere, y: number, z: number, ecart = 8, rayon = 2.2): Solide[] => [-1, 1].map((c) => plot(rayon, 1.4, mat, c * ecart, y, z, 'z'))

/**
 * Les roues : [place le long de la voie, rayon]. Elles se tiennent sous la caisse, comme sur un jouet de
 * bois, leur face extérieure à 14,4 mm de l'axe.
 */
function creerRoues(essieux: [z: number, rayon?: number][], couleurPneu = '#22302a', couleurMoyeu = '#d9a860'): Roue[] {
  // Le pneu et un moyeu clair à six pans : sans ses pans, on ne verrait pas la roue tourner.
  const [pneu, moyeu] = [matiere(couleurPneu, 0.7), matiere(couleurMoyeu, 0.7)]
  const tailles = new Map<number, Lot>()
  const taille = (rayon: number): Lot => {
    let forme = tailles.get(rayon)
    if (!forme) {
      // Douze pans suffisent aux petites roues, cachées sous la caisse ; les grandes de la vapeur se voient.
      const bandage = cylindre(rayon, rayon, 4, rayon > 6 ? 14 : 12, pneu)
      const centre = cylindre(rayon * 0.46, rayon * 0.46, 4.6, 6, moyeu)
      forme = reunir([bandage, centre].map((s) => rouler(s, Math.PI / 2)))[0]!
      tailles.set(rayon, forme)
    }
    return forme
  }
  return [-1, 1].flatMap((cote) => essieux.map(([z, rayon = 5.5]) => ({ x: cote * 12.4, z, rayon, forme: taille(rayon) })))
}

function assembler(caisse: Solide[], roues: Roue[], empattement: number, lumieres: Matiere[], cheminee?: V3): Omit<Forme, 'genre'> {
  return { caisse: reunir(caisse), roues, empattement, lumieres, cheminee }
}

/** La locomotive à piles : le jouet de bois, capot rond, cabine au toit bombé, gros bouton et aimants. */
function electrique(): Omit<Forme, 'genre'> {
  const l = locomotive('electrique')
  const robe = matiere(l.caisse)
  const blanc = matiere(l.toit)
  const sombre = matiere('#22302a')
  const jaune = matiere('#f4dc3a')
  const feu = lumiere()
  const verre = vitre()
  const c: Solide[] = []
  c.push(
    // Le socle de bois clair sur toute la longueur.
    ...caisseProfilee([[-30, 12.5, 8, 15, 3], [-28, 14.8, 8, 15, 3], [28, 14.8, 8, 15, 3], [30, 12.5, 8, 15, 3]], () => blanc),
    // Le capot, rond devant.
    ...caisseProfilee([[-6, 12.5, 14, 30, 9], [23, 12.5, 14, 30, 9], [26.5, 11, 14, 28, 8], [28.5, 8, 15, 24, 5]], () => robe),
    // La cabine et son toit bombé, qui déborde.
    ...caisseProfilee([[-29, 13, 14, 39, 4], [-27, 14.4, 14, 39, 4], [-7, 14.4, 14, 39, 4], [-5, 13, 14, 39, 4]], () => robe),
    ...caisseProfilee([[-31, 12, 38.5, 42, 3], [-28, 15.8, 38.5, 44, 5], [-6, 15.8, 38.5, 44, 5], [-3, 12, 38.5, 42, 3]], () => blanc),
    ...flancs(14.5, 31, -17, 15, 11, verre, 3),
    detail(20, 9, 0.6, verre, 0, 32, -4.8),
    // Les aimants qui accrochent les wagons, devant et derrière.
    plot(3.6, 2.6, sombre, 0, 12, 31, 'z', 12),
    plot(3.6, 2.6, sombre, 0, 12, -31, 'z', 12),
    ...phares(feu, 22, 29, 4.6, 2.8),
    // La molette de marche, et la trappe à pile.
    plot(7, 1.6, blanc, 0, 30.6, 13, 'y', 16),
    tour([[5.4, 0], [5.4, 3], [4, 4.4], [0.1, 4.6]], jaune, 0, 31, 13),
    detail(14, 1, 8, sombre, 0, 30.2, 0),
  )
  return assembler(c, creerRoues([[-18, 6.5], [18, 6.5]]), 18, [feu, verre])
}

/**
 * La locomotive à vapeur : grosse chaudière, porte ronde de la boîte à fumée, écrans pare-fumée,
 * trois grandes roues motrices reliées par une bielle rouge et une petite roue porteuse devant.
 */
function vapeur(): Omit<Forme, 'genre'> {
  const l = locomotive('vapeur')
  const vert = matiere(l.caisse)
  const noir = matiere(l.toit)
  const or = matiere('#f2b632', 0.4)
  // Un rouge sombre, loin du rouge « tout en haut » de la légende des hauteurs.
  const bordeaux = matiere('#a8244c')
  const feu = lumiere()
  const verre = vitre()
  const c: Solide[] = []
  c.push(
    detail(18, 8, 56, noir, 0, 12, -1),
    // Le tablier, au-dessus des grandes roues.
    boite(30, 2.4, 41, noir, 0, 16.8, 2),
    tube(9.8, 33, vert, 26.4, 6.5),
    // La boîte à fumée noire et sa porte bombée.
    tube(10.2, 7, noir, 26.4, 26),
    tour([[10.2, 0], [9, 1.6], [6, 2.8], [0.1, 3.4]], noir, 0, 26.4, 29.4, 'z'),
    plot(2, 1.2, or, 0, 26.4, 32.8, 'z'),
    ...[-4, 10].map((z) => plot(10.4, 1.4, or, 0, 26.4, z, 'z', 16)),
    // La cabine, large et arrondie, et son toit débordant.
    ...caisseProfilee([[-30, 14, 13, 39, 4], [-10, 14, 13, 39, 4]], () => vert),
    ...caisseProfilee([[-31.5, 14.5, 38, 41.5, 3.4], [-29, 15.8, 38, 43.5, 5], [-11, 15.8, 38, 43.5, 5], [-8.5, 14.5, 38, 41.5, 3.4]], () => noir),
    ...flancs(14.1, 31, -19, 11, 10, verre, 3),
    ...[-6.5, 6.5].map((x) => plot(3, 0.6, verre, x, 34, -9.8, 'z', 12)),
    // La cheminée évasée, le sablier et le dôme doré.
    tour([[3.6, 0], [2.8, 2], [3.2, 6], [4.4, 8.4], [3.6, 9], [0.1, 9]], noir, 0, 35, 25),
    tour([[4.6, 0], [4.4, 3.4], [2.6, 5.4], [0.1, 6]], or, 0, 34.6, 3),
    tour([[3.4, 0], [3.2, 3], [1.8, 4.4], [0.1, 4.8]], vert, 0, 34.8, 14),
    // Les deux grands écrans de part et d'autre, à l'avant. Pas plus hauts : depuis la cabine,
    // ils se dresseraient au milieu de la voie.
    ...flancs(12.4, 24, 23, 13, 13, noir, 4.5, 1.6, -2),
    // Le cylindre, à l'extérieur des roues : la bielle y entre et en sort.
    ...flancs(15.4, 10, 22.5, 9, 6.5, noir, 2.5, 2.4),
    ...tampons(bordeaux, noir, 30, 1),
    ...phares(feu, 17.5, 31.4, 5.5, 2),
    plot(2.6, 1.4, feu, 0, 34, 31, 'z'),
  )
  const roues = creerRoues([[-17, 7.5], [-1.5, 7.5], [14, 7.5], [26.5, 4.5]], '#22302a', '#c8405f')
  // La bielle et les trois boutons dorés qui la tiennent aux roues.
  const barre = [...flancs(15.6, 0, 0, 34, 2.4, bordeaux, 1.2, 0.8), ...[-15.5, 0, 15.5].flatMap((z) => flancs(16, 0, z, 3, 3, or, 1.4, 0.2))]
  return { ...assembler(c, roues, 19, [feu, verre], [0, 45, 25]), bielle: { forme: reunir(barre)[0]!, y: 7.5, z: -1.5, rayon: 7.5, course: 3.8 } }
}

/**
 * La diesel de ligne au « nez cassé » : un museau avancé, le pare-brise en retrait qui remonte vers
 * l'avant sous une casquette, et le grand éclair blanc sur le flanc.
 */
function diesel(): Omit<Forme, 'genre'> {
  const l = locomotive('diesel')
  const robe = matiere(l.caisse, 0.4)
  const toit = matiere(l.toit, 0.55)
  const blanc = matiere('#f4f6f8', 0.45)
  const nuit = matiere('#26313f', 0.45)
  const noir = matiere('#22302a')
  const feu = lumiere()
  const queue = feuDeQueue()
  const verre = pareBrise('#1d2f45')
  const c: Solide[] = []
  // Les bandes du flanc, d'en bas : la jupe, le blanc, le bleu-gris, le filet blanc sous le toit.
  const P = [15, 18, 32.5, 34]
  c.push(
    detail(18, 5, 56, noir, 0, 9, 0),
    ...caisseProfilee(
      [-20.5, -13, 13, 20.5].map((z): Tranche => [z, 14.6, 11, 40, 5, ...P]),
      (i, j, lieu) => {
        if (lieu === 'toit' || epaule(j, P.length)) return toit
        if (j === 2 || j === 4) return blanc
        // La portière de cabine, sombre, derrière chaque pare-brise.
        return j === 3 && i !== 1 ? nuit : robe
      },
    ),
  )
  for (const sens of [1, -1]) {
    // Le museau, puis la cabine en porte-à-faux : son dessous, incliné à rebours, est le pare-brise.
    // Ni l'un ni l'autre n'a de fond : depuis le poste de conduite, on regarde au travers.
    const museau: Solide[] = []
    const lampe = sens === 1 ? feu : queue
    museau.push(
      ...caisseProfilee(
        [
          [20.5, 14.4, 11, 27, 3.5, 17, 21, 22],
          [26, 13.6, 11, 26.5, 4, 17, 21, 22],
          [31, 11.5, 12, 24, 3, 16.5, 20, 20.5],
        ],
        (_i, j, lieu) => (lieu !== 'toit' && j === 2 ? blanc : robe),
        { arriere: false },
      ),
      // La casquette : des joues bleu-gris, le pare-brise dessous, qui remonte vers l'avant.
      ...caisseProfilee(
        [
          [20.5, 14.6, 27, 40, 5, 34, 36],
          [23.2, 13.8, 35.5, 39.8, 3, 36, 37],
        ],
        (_i, _j, lieu) => (lieu === 'dessous' ? verre : lieu === 'toit' ? toit : robe),
        { arriere: false },
      ),
      // Le tablier du poste de conduite : une face tournée vers le haut, sans quoi l'œil verrait la voie sous lui.
      tablier(28.6, 8, 20.6, 27, robe),
      // Le montant qui partage le pare-brise : une face tournée vers le dehors, qu'on ne voit pas du poste.
      montant(1.4, [20.5, 27], [23.2, 35.5], robe),
      // Le phare du front, lui aussi à une seule face : derrière lui, il y a l'œil.
      pastille(2.4, noir, 0, 37.6, 23.35),
      pastille(1.6, lampe, 0, 37.6, 23.5),
      ...phares(lampe, 19, 31.3, 6.8, 1.9),
      ...phares(lampe, 19, 31.3, 3.4, 1.3),
      jupe(nuit, 29.5, 22, 7, 11.5),
      ...tampons(nuit, noir, 30.6, 1, 10),
    )
    c.push(...(sens === -1 ? museau.map((s) => pivoter(s, Math.PI)) : museau))
  }
  c.push(
    // L'éclair : un grand trait blanc brisé, de la cabine avant à la jupe et retour.
    ...decoupe(15.05, [[20.5, 28], [13, 28], [17, 34], [13, 34], [7, 25.5], [15, 25.5], [12, 22], [20.5, 24.5]], blanc),
    ...decoupe(15.05, [[-20.5, 28], [-16, 34], [-12.5, 34], [-17, 26.5], [-8, 19], [8, 19], [8, 17.5], [-9, 17.5], [-20.5, 26]], blanc),
    // La grille d'aération, entre les éclairs.
    ...decoupe(14.9, [[-9, 22], [6, 22], [9, 31], [-12, 31]], nuit),
    ...[-7, -3, 1, 5].flatMap((z) => flancs(14.95, 26.5, z, 1.6, 7.5, noir, 0.4, 0.4)),
    // Sur le toit, les deux ventilateurs.
    // Sans fond, comme les découpes : l'œil du conducteur est juste dessous.
    ...[-11, 7].map((z) => tour([[5.5, 0], [5.5, 1], [0.1, 1]], noir, 0, 39.7, z, 'y', 16)),
    ...bogies(noir, [-17, 17], 19),
  )
  return assembler(c, creerRoues([[-22.5], [-12], [12], [22.5]]), 20, [feu])
}

/**
 * Une motrice du train à grande vitesse de la première génération : orange, filets blancs, toit sombre,
 * et un long nez en coin, droit, au pare-brise couché sur la pente.
 * Celle de tête porte le pantographe ; celle de queue, retournée, est plus courte à son attelage.
 */
function motrice(tete: boolean): Omit<Forme, 'genre'> {
  const t = peintureDeGrandeVitesse()
  const sombre = matiere('#22302a')
  const feu = tete ? lumiere() : feuDeQueue()
  const verre = vitreSombre('#203450')
  const devant = pareBrise('#203450')
  const c: Solide[] = []
  const dos = tete ? -32 : -24
  c.push(
    detail(18, 5, 20 - dos, sombre, 0, 9, (20 + dos) / 2),
    ...caisseProfilee(
      [
        [dos, 14.6, 9, 36, 5, ...BANDES_GV],
        [5, 14.6, 9, 36, 5, ...BANDES_GV],
        [11, 14.4, 9, 33.5, 5, ...BANDES_GV],
        [19, 13.6, 9, 27.5, 4.5, 13, 16, 24, 25.5],
        [28, 11.6, 9, 22.5, 4, 13, 16, 19, 20],
        [34, 9, 9.5, 19, 3.5, 13, 15.5, 16, 16.5],
        [36, 6.5, 11, 17, 2.5, 13, 14.5, 15, 15.5],
      ],
      (i, j, lieu) => {
        if (j <= 1) return t.gris
        if (j === 2 || (j === 4 && i < 3)) return t.blanc
        if (lieu === 'toit') return i === 2 ? devant : i < 2 ? t.gris : t.orange
        return epaule(j, BANDES_GV.length) && i === 0 ? t.gris : t.orange
      },
    ),
    // La petite vitre de la cabine, puis les vitres des salles dans leur bandeau.
    ...flancs(14.5, 27.5, 7, 6, 4, verre, 1.2, 0.8, -3),
    ...flancs(14.7, 25.5, -7, 13, 5.5, verre, 1.4),
    ...flancs(14.7, 25.5, -21, 9, 5.5, verre, 1.4).filter(() => tete),
    ...bogies(sombre, tete ? [-19, 13] : [-11, 13], tete ? 20 : 17),
    jupe(t.gris, 28, 17, 6.5, 10.5),
    ...phares(feu, 14.5, 36.2, 3.6, 1.6),
  )
  if (tete) c.push(...caisseProfilee([[-20, 8, 35.5, 37, 1], [-2, 8, 35.5, 37, 1]], () => t.gris), ...pantographe(sombre, 37.6, -16, 6.5))
  const v = assembler(tete ? c : c.map((s) => pivoter(s, Math.PI)), creerRoues(tete ? [[-24], [-14], [13]] : [[-13], [13]]), tete ? 18 : 15, tete ? [feu, verre] : [verre])
  return tete ? v : { ...v, avant: 24, arriere: 36 }
}

/** Les bandes d'un flanc, d'en bas : jupe sombre, filet blanc, orange, second filet, orange, toit sombre. */
const BANDES_GV = [13, 16, 29, 30.5]

/** Les couleurs du train à grande vitesse, communes à ses motrices et à ses voitures. */
function peintureDeGrandeVitesse() {
  const l = locomotive('grandeVitesse')
  return { orange: matiere(l.caisse, 0.35), blanc: matiere(l.toit, 0.4), gris: matiere('#4a515c', 0.55) }
}

/** Le pantographe en losange : il prend le courant au fil, et reste sous le pont. */
function pantographe(mat: Matiere, y: number, z: number, hauteur: number): Solide[] {
  const bras = (y0: number, z0: number, y1: number, z1: number) => {
    const b = basculer(cube(1.6, 1.6, Math.hypot(y1 - y0, z1 - z0), mat, false), Math.atan2(y0 - y1, z1 - z0))
    return deplacer(b, 0, (y0 + y1) / 2, (z0 + z1) / 2)
  }
  const genou = y + hauteur / 2
  return [
    detail(12, 1.4, 12, mat, 0, y - 0.3, z),
    bras(y, z, genou, z + 5),
    bras(y, z, genou, z - 5),
    bras(genou, z + 5, y + hauteur, z),
    bras(genou, z - 5, y + hauteur, z),
    detail(16, 1.3, 2.4, mat, 0, y + hauteur, z),
  ]
}

/** Les couleurs du tram-train, communes à ses cabines et à ses caisses du milieu. */
function peintureDeTram() {
  const l = locomotive('tramtrain')
  return {
    bleu: matiere(l.caisse, 0.3),
    fonce: matiere(l.toit, 0.45),
    blanc: matiere('#f4f6f8', 0.45),
    noir: matiere('#141c2b', 0.3),
    sombre: matiere('#22302a'),
    verre: vitreSombre('#1c2f4a'),
  }
}

/** Les bandes d'un flanc de tram-train, d'en bas : jupe foncée, bleu, longues baies, filet blanc, toit. */
const BAIES_TRAM = [12.5, 20, 29.5, 31]

/**
 * Une cabine du tram-train : un nez rond et court, un grand pare-brise noir d'un seul tenant au-dessus
 * d'un menton bleu, un plancher bas qui cache les roues. Elle sert à l'avant, avec le pantographe, et retournée.
 */
function boutDeTram(tete: boolean): Omit<Forme, 'genre'> {
  const t = peintureDeTram()
  const feu = tete ? lumiere() : feuDeQueue()
  const c: Solide[] = []
  c.push(
    ...caisseProfilee(
      [
        [-23, 14.6, 8, 34, 5, ...BAIES_TRAM],
        [4, 14.6, 8, 34, 5, ...BAIES_TRAM],
        [13, 14.3, 8, 34, 7, ...BAIES_TRAM],
        [19, 13.2, 8, 31.5, 8, ...BAIES_TRAM],
        [23.5, 11.2, 8.5, 26.5, 7, 12.5, 18.5, 23, 24],
        [26, 7.5, 9.5, 19.5, 4, 12.5, 17, 18, 18.5],
      ],
      (i, j, lieu) => {
        if (j <= 1) return t.fonce
        // Le pare-brise : la face noire, du toit jusqu'au menton.
        if (lieu === 'toit') return i >= 3 ? t.noir : t.bleu
        if (lieu === 'bout') return j >= 3 ? t.noir : t.bleu
        if (i >= 3 && j >= 4) return t.noir
        if (j === 3 && i < 3) return t.verre
        return j === 4 && i < 2 ? t.blanc : t.bleu
      },
    ),
    // Les montants des longues baies et la porte.
    ...[-12, -1].flatMap((z) => flancs(14.7, 24.8, z, 1.2, 9.5, t.noir, 0)),
    ...flancs(14.75, 20.5, 8, 7, 18, t.bleu, 2),
    ...flancs(15, 23, 8, 5, 11, t.verre, 1.5),
    ...caisseProfilee([[-20, 9, 33, 35.8, 2], [-6, 9, 33, 35.8, 2]], () => t.blanc),
    // Le soufflet qui relie cette caisse à sa voisine.
    detail(24, 20, 4, t.sombre, 0, 22, -25),
    ...bogies(t.fonce, [-14, 13], 15, 9.6),
    jupe(t.fonce, 22.5, 19, 5.5, 10),
    // Le bloc noir des phares, au milieu du menton.
    detail(12, 4.6, 1, t.noir, 0, 14.5, 26),
    ...phares(feu, 14.5, 26.6, 3.8, 1.7),
  )
  if (tete) c.push(...pantographe(t.sombre, 36, -13, 8.8))
  const v = assembler(tete ? c : c.map((s) => pivoter(s, Math.PI)), creerRoues(tete ? [[-15], [13]] : [[-13], [15]]), 15, tete ? [feu, t.verre] : [t.verre])
  return { ...v, avant: tete ? 26 : 24, arriere: tete ? 24 : 26 }
}

/**
 * Le train régional à étage : une haute caisse bleue à deux rangées de vitres, un museau courbe au grand
 * pare-brise, le tablier argenté en bas et les portes vert clair.
 */
function regional(): Omit<Forme, 'genre'> {
  const l = locomotive('regional')
  const robe = matiere(l.caisse, 0.4)
  const clair = matiere(l.toit, 0.45)
  const porte = matiere('#b4d957', 0.45)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre('#8fb4d6')
  const nez = pareBrise('#1b2a44')
  const c: Solide[] = []
  const P = [17, 23, 26, 32]
  // La bande 2 est la rangée de vitres basse, la bande 4 la haute ; devant la cabine, elles s'écrasent avec le museau.
  c.push(
    detail(18, 5, 56, sombre, 0, 9, -1),
    ...caisseProfilee(
      [
        [-31, 13, 9, 44, 6, ...P],
        [-29, 14.6, 9, 44, 6, ...P],
        [2, 14.6, 9, 44, 6, ...P],
        // Au droit de l'œil du conducteur, le museau reste 5 mm sous lui : plus près, on verrait à travers.
        [9, 14.5, 9, 35, 6, ...P],
        [21, 13.8, 9, 33.5, 7, ...P],
        [27.5, 12.2, 9, 30, 6, 17, 21, 22.5, 23.5],
        [31, 9, 10, 21.5, 4, 14, 16, 17, 18],
      ],
      (i, j, lieu) => {
        if (j <= 1 && (lieu === 'bout' || i >= 4)) return clair
        // Le grand pare-brise courbe, sur le dessus du museau.
        if (lieu === 'toit') return i < 2 ? clair : robe
        // La vitre de cabine, qui enveloppe l’épaule du museau.
        if (i === 3 && epaule(j, P.length)) return nez
        if (lieu === 'flanc' && i === 1 && (j === 2 || j === 4)) return verre
        if (lieu === 'flanc' && i <= 2 && j === 3) return clair
        return robe
      },
    ),
    ...flancs(14.75, 25, 6.5, 6, 29, porte, 1.8),
    ...flancs(15, 30, 6.5, 3.6, 9, verre, 1.2),
    ...flancs(14.75, 25, -15, 5, 29, porte, 1.8),
    ...flancs(15, 30, -15, 3, 9, verre, 1.2),
    ...flancs(14.3, 27.5, 17, 5, 6, verre, 1.8, 0.8, -3),
    plaque(12, [31.2, 21.8], [27.8, 29], nez),
    ...bogies(sombre, [-17, 14], 19),
    jupe(clair, 27.5, 17, 6, 11),
    ...phares(feu, 16, 30.4, 6, 2),
  )
  return assembler(c, creerRoues([[-22], [-12], [14]]), 18, [feu, verre])
}

/**
 * La locomotive de marchandises : cabine droite au grand pare-brise d'une pièce, la moitié avant verte,
 * la moitié arrière grise à nervures, un large biais blanc entre les deux, et les tampons.
 */
function marchandises(): Omit<Forme, 'genre'> {
  const l = locomotive('marchandises')
  const vert = matiere(l.caisse, 0.45)
  const gris = matiere(l.toit)
  const clair = matiere('#cfd5da', 0.5)
  const blanc = matiere('#f4f6f8', 0.45)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const queue = feuDeQueue()
  const verre = vitreSombre('#24405c')
  const devant = pareBrise('#24405c')
  const c: Solide[] = []
  const P = [17, 20]
  c.push(
    detail(18, 5, 56, sombre, 0, 10, 0),
    ...caisseProfilee(
      [
        [-30, 13, 11, 34, 3, ...P],
        [-27, 14.6, 11, 38, 4, ...P],
        [-17, 14.6, 11, 38, 4, ...P],
        [4, 14.6, 11, 38, 4, ...P],
        [28, 14.6, 11, 38, 4, ...P],
        [30.5, 13, 11, 35, 3, ...P],
      ],
      (i, j, lieu) => {
        if (j <= 1) return gris
        if (lieu === 'toit' || epaule(j, P.length)) return i >= 3 ? vert : gris
        return lieu === 'flanc' && i <= 2 && i >= 1 && j === 3 ? clair : vert
      },
    ),
    // Le biais blanc, et les nervures de la moitié grise.
    ...decoupe(15.05, [[2, 20], [12, 20], [6, 33.8], [-4, 33.8]], blanc),
    ...[-23, -18.5, -14, -9.5].flatMap((z) => flancs(14.75, 27, z, 1.6, 11, gris, 0.4)),
    ...flancs(14.7, 27, 14, 7, 10, sombre, 1),
    ...flancs(14.7, 29.5, 23.5, 4.5, 7, verre, 1.5),
    ...flancs(14.7, 29.5, -23.5, 4.5, 7, verre, 1.5),
  )
  for (const sens of [1, -1]) {
    c.push(
      // Le pare-brise d'une pièce, sa visière, la grille et les deux paires de phares.
      detail(21, 8.5, 0.8, devant, 0, 29.5, sens * 30.7),
      detail(23, 1.2, 1.6, gris, 0, 34.6, sens * 30.6),
      detail(9, 3.6, 0.8, sombre, 0, 20.5, sens * 30.7),
      ...phares(sens === 1 ? feu : queue, 17, sens * 30.9, 8.6, 1.8),
      ...phares(sens === 1 ? feu : queue, 17, sens * 30.9, 5.4, 1.2),
      jupe(sombre, sens * 29, 22, 6.5, 11.5),
      ...tampons(sombre, gris, sens * 30.6, sens as 1 | -1),
    )
  }
  c.push(
    // Sur le toit, les bouches d'air et l'échappement : c'est une diesel, sans pantographe.
    detail(16, 1.6, 14, sombre, 0, 38.4, -16),
    plot(4.5, 1.6, sombre, 0, 38.6, -2, 'y', 14),
    ...bogies(sombre, [-17, 17], 21),
  )
  return assembler(c, creerRoues([[-23], [-11], [11], [23]]), 20, [feu, verre])
}

/**
 * Le petit autorail : une longue caisse grise d'un seul tenant, aux nez fuyants, une arche bleue
 * autour d'un grand pare-brise couché et un long bandeau de vitres. Il roule seul.
 */
function autorail(): Omit<Forme, 'genre'> {
  const l = locomotive('autorail')
  const gris = matiere(l.caisse, 0.35)
  const bleu = matiere(l.toit, 0.3)
  const fonce = matiere('#4a515c', 0.5)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre('#1c2f4a')
  const devant = pareBrise('#1c2f4a')
  // Le bas du nez, le menton bleu, le bandeau des phares, le gris, puis la bande des vitres.
  const milieu = [13.5, 16, 21, 24, 32]
  const c: Solide[] = []
  c.push(
    detail(18, 5, 58, sombre, 0, 9.5, 0),
    ...caisseProfilee(
      [
        [-36, 9, 10.5, 23, 4, 13.5, 16, 20, 21, 22],
        [-34, 12.4, 10, 28, 5, ...milieu],
        [-27, 14.4, 10, 34, 7, ...milieu],
        [-18, 14.6, 10, 38, 7, ...milieu],
        [18, 14.6, 10, 38, 7, ...milieu],
        [27, 14.4, 10, 34, 7, ...milieu],
        [34, 12.4, 10, 28, 5, ...milieu],
        [36, 9, 10.5, 23, 4, 13.5, 16, 20, 21, 22],
      ],
      (i, j, lieu) => {
        const nez = i <= 1 || i >= 5
        if (j <= 1) return fonce
        if (lieu === 'bout') return j === 3 ? sombre : bleu
        if (lieu === 'toit') return i === 0 || i === 6 ? bleu : nez ? devant : gris
        // L'arche bleue : sur les deux nez, le menton, les montants du pare-brise et les épaules.
        if (nez) return j === 3 ? sombre : j === 4 && (i === 1 || i === 5) ? gris : bleu
        return j === 5 ? verre : gris
      },
    ),
    // Les montants des vitres, et les deux portes.
    ...[-9, 0, 9].flatMap((z) => flancs(14.7, 28, z, 1, 8, gris, 0)),
    ...[-14, 14].flatMap((z) => [...flancs(14.75, 22, z, 6, 21, fonce, 1.6), ...flancs(14.95, 27, z, 3.6, 8, verre, 1.2)]),
    ...caisseProfilee([[-12, 8, 37, 39.8, 2], [8, 8, 37, 39.8, 2]], () => fonce),
    ...bogies(fonce, [-22, 22], 17),
    ...[1, -1].map((s) => jupe(fonce, s * 33.5, 20, 6, 11)),
    ...[1, -1].map((s) => detail(6, 4, 3, sombre, 0, 11.5, s * 36.4)),
    ...phares(feu, 18.5, 36.2, 5.6, 1.7),
    ...phares(feuDeQueue(), 18.5, -36.2, 5.6, 1.7),
  )
  return assembler(c, creerRoues([[-27], [-17], [17], [27]]), 19, [feu, verre])
}

export function construireLocomotive(modele: ModeleLoco): Forme {
  return { ...formeDeTete(modele), genre: 'locomotive' }
}

/** Aux couleurs d'un profil (issue 17) : ce qui portait la couleur de la locomotive prend celle-là. `robe` absente : la forme telle quelle. */
export function repeindre(forme: Forme, modele: ModeleLoco, robe: string | undefined): Forme {
  if (!robe) return forme
  const { caisse } = locomotive(modele)
  return { ...forme, caisse: forme.caisse.map((lot) => ({ ...lot, teintes: lot.teintes.map((t) => (t === caisse ? robe : t)) })) }
}

function formeDeTete(modele: ModeleLoco): Omit<Forme, 'genre'> {
  if (modele === 'tramtrain') return boutDeTram(true)
  if (modele === 'regional') return regional()
  if (modele === 'marchandises') return marchandises()
  if (modele === 'autorail') return autorail()

  if (modele === 'vapeur') return vapeur()
  if (modele === 'diesel') return diesel()
  if (modele === 'grandeVitesse') return motrice(true)
  return electrique()
}

/** Une caisse de wagon ou de voiture : un pavé aux bouts et aux épaules arrondis. */
function pave(demi: number, bas: number, haut: number, r: number, mat: Matiere, long = 23): Solide[] {
  return caisseProfilee([[-long, demi - 1.6, bas, haut, r], [-long + 1.8, demi, bas, haut, r], [long - 1.8, demi, bas, haut, r], [long, demi - 1.6, bas, haut, r]], () => mat)
}

/**
 * Un véhicule derrière celui de tête. Le modèle dit à quoi il ressemble : caisse de tram, voiture à
 * étage, conteneur ou citerne pour les trains qui n'ont qu'une forme ; wagon ou voiture de bois,
 * selon `genre`, aux couleurs de la locomotive pour les autres.
 */
export function construireWagon(modele: ModeleLoco, rang: number, genre: 'wagon' | 'voiture' = suiteAssortie(modele)): Forme {
  const l = locomotive(modele)
  // La dernière caisse du tram-train est une cabine, tournée vers l'arrière.
  if (modele === 'tramtrain' && rang === l.voitures - 1) {
    return { ...boutDeTram(false), genre: 'voiture' }
  }
  // La rame à grande vitesse se termine elle aussi par une motrice, nez vers l'arrière.
  if (modele === 'grandeVitesse' && genre === 'voiture' && rang === l.voitures - 1) {
    return { ...motrice(false), genre: 'voiture' }
  }
  const couleur = l.wagons[rang % 2]!
  const c: Solide[] = []
  const sombre = matiere('#22302a')
  const lumieres: Matiere[] = []
  let forme: 'wagon' | 'voiture'
  if (modele === 'tramtrain') {
    forme = 'voiture'
    // Caisse du milieu : basse, longues baies, un soufflet à chaque bout.
    const t = peintureDeTram()
    lumieres.push(t.verre)
    c.push(
      ...caisseProfilee(
        [-22, -20, 20, 22].map((z): Tranche => [z, 14.6, 8, 34, 5, ...BAIES_TRAM]),
        (i, j, lieu) => (j <= 1 ? t.fonce : lieu === 'flanc' && i === 1 ? (j === 3 ? t.verre : j === 4 ? t.blanc : t.bleu) : t.bleu),
      ),
      ...[-10, 10].flatMap((z) => flancs(14.7, 24.8, z, 1.2, 9.5, t.noir, 0)),
      ...flancs(14.75, 20.5, 0, 8, 18, t.bleu, 2),
      ...flancs(15, 23, 0, 6, 11, t.verre, 1.5),
      ...caisseProfilee([[-12, 9, 33, 35.8, 2], [12, 9, 33, 35.8, 2]], () => t.blanc),
      detail(24, 20, 4, t.sombre, 0, 22, 24),
      detail(24, 20, 4, t.sombre, 0, 22, -24),
      ...bogies(t.fonce, [-14, 14], 14, 9.6),
    )
  } else if (modele === 'regional') {
    forme = 'voiture'
    // Voiture à étage : deux rangées de fenêtres l'une sur l'autre.
    const verre = vitreSombre('#8fb4d6')
    const robe = matiere(couleur, 0.4)
    const clair = matiere(l.toit, 0.45)
    lumieres.push(verre)
    c.push(
      detail(18, 5, 44, sombre, 0, 9, 0),
      ...caisseProfilee(
        [-23, -20.5, 20.5, 23].map((z, i): Tranche => [z, i === 0 || i === 3 ? 13 : 14.6, 9, 44, 6, 17, 23, 26, 32]),
        (i, j, lieu) => (lieu === 'toit' ? clair : lieu === 'flanc' && i === 1 && (j === 2 || j === 4) ? verre : lieu === 'flanc' && j === 3 ? clair : robe),
      ),
      ...[-13, 13].flatMap((z) => [...flancs(14.75, 25, z, 5, 29, matiere('#b4d957', 0.45), 1.8), ...flancs(15, 30, z, 3, 9, verre, 1.2)]),
      ...bogies(sombre, [-15, 15], 16),
    )
  } else if (modele === 'marchandises') {
    forme = 'wagon'
    const charge = matiere(couleur)
    c.push(...pave(14.7, 8, 16, 2.5, matiere(l.toit)), ...bogies(sombre, [-15, 15], 16))
    if (rang % 2 === 0) {
      // Un conteneur, avec ses nervures et ses portes au bout.
      c.push(...pave(13.2, 16, 39, 2.5, charge, 21), ...[-14, -7, 0, 7, 14].flatMap((z) => flancs(13.3, 27.5, z, 2.4, 19, sombre, 1)), detail(20, 19, 1, matiere(l.caisse), 0, 27.5, -21))
    } else {
      // Une citerne aux fonds bombés, tenue par deux berceaux.
      c.push(
        tour([[0.1, -22], [6, -21], [10, -19], [11.4, -16], [11.4, 16], [10, 19], [6, 21], [0.1, 22]], charge, 0, 27.6, 0, 'z', 18),
        plot(4, 4, sombre, 0, 39.6, 0, 'y', 14),
        detail(24, 8, 3, sombre, 0, 19.5, 13),
        detail(24, 8, 3, sombre, 0, 19.5, -13),
        plot(11.6, 4, matiere(l.caisse), 0, 27.6, 0, 'z', 18),
      )
    }
  } else if (modele === 'grandeVitesse' && genre === 'voiture') {
    forme = 'voiture'
    // Une rangée de vitres dans l'orange, les filets blancs et le soufflet : la suite des motrices.
    const verre = vitreSombre('#203450')
    const t = peintureDeGrandeVitesse()
    lumieres.push(verre)
    c.push(
      detail(18, 5, 44, sombre, 0, 9, 0),
      ...caisseProfilee([-23, 23].map((z): Tranche => [z, 14.6, 9, 36, 5, ...BANDES_GV]), (_i, j, lieu) =>
        j <= 1 || lieu === 'toit' || epaule(j, BANDES_GV.length) ? t.gris : j === 2 || j === 4 ? t.blanc : t.orange,
      ),
      ...[-15, -5, 5, 15].flatMap((z) => flancs(14.7, 23, z, 8, 7, verre, 1.4)),
      detail(24, 20, 2, sombre, 0, 22, 23.4),
      detail(24, 20, 2, sombre, 0, 22, -23.4),
      ...bogies(sombre, [-15, 15], 17),
    )
  } else if (genre === 'voiture') {
    // Voiture de voyageurs : une rangée de fenêtres, un toit bombé qui déborde.
    forme = 'voiture'
    const verre = vitre()
    lumieres.push(verre)
    c.push(
      ...pave(14.6, 9, 36, 3, matiere(couleur, 0.45)),
      ...pave(15.6, 35, 40.5, 5, matiere(l.toit, 0.45), 24),
      ...[-13.5, -4.5, 4.5, 13.5].flatMap((z) => flancs(14.7, 27, z, 7, 9, verre, 2.4)),
    )
  } else {
    // Wagon ouvert : des rondins derrière la vapeur, des caisses derrière la diesel.
    forme = 'wagon'
    const bord = matiere(couleur)
    c.push(...pave(14.7, 9, 17, 3, bord), boite(2, 9, 42, bord, 13, 20, 0), boite(2, 9, 42, bord, -13, 20, 0), boite(27, 9, 2.4, bord, 0, 20, 21.6), boite(27, 9, 2.4, bord, 0, 20, -21.6))
    if (modele === 'vapeur') {
      const bois = matiere('#c99a5b', 0.8)
      const coeur = matiere('#e8c48a', 0.8)
      for (const [x, y] of [[-6, 22.5], [6, 22.5], [0, 32]] as const) {
        c.push(deplacer(tube(5.8, 40, bois, y, 0), x, 0, 0), ...[-20.3, 20.3].map((z) => plot(4.2, 0.6, coeur, x, y, z, 'z')))
      }
    } else {
      c.push(boite(16, 14, 16, matiere('#e86aa6'), -2, 24, 10), boite(14, 10, 14, matiere('#f4f6f8'), 3, 22, -9), boite(10, 9, 10, matiere('#12a5a0'), -6, 21.5, -3))
    }
  }
  return { ...assembler(c, creerRoues([[-15], [15]]), 15, lumieres), genre: forme }
}
