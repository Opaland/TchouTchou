import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { suiteAssortie } from '../domaine/materiel'
import { locomotive, type ModeleLoco } from '../domaine/locomotives'
import { fusionner } from './fusion'

/**
 * Les véhicules du train. Construits l'avant vers +z, posés sur le dessus du
 * rail (y = 0). Rien ne dépasse 46 mm : le train passe sous le pont.
 */
export interface Vehicule {
  groupe: THREE.Group
  /** La caisse seule : c'est elle qui penche et tangue, pas les roues. */
  caisse: THREE.Group
  roues: THREE.Object3D[]
  /** Demi-distance entre les deux essieux, le long de la voie. */
  empattement: number
  /** Sommet de la cheminée, dans le repère du véhicule (locomotive à vapeur). */
  cheminee?: THREE.Vector3
  /** Phares et fenêtres, allumés la nuit. */
  lumieres: THREE.MeshStandardMaterial[]
  /** Longueur devant et derrière le milieu des essieux, quand elle n'est pas celle d'une locomotive (30) ou d'un wagon (24). */
  avant?: number
  arriere?: number
}

/**
 * Distance, le long de la voie, du milieu de chaque véhicule derrière celui de tête.
 * Bout à bout, avec le jeu d'un attelage : 62 mm puis 54 mm pour une locomotive et ses wagons de bois.
 */
export function reculsDeLaRame(train: Pick<Vehicule, 'avant' | 'arriere'>[]): number[] {
  const reculs = train.length > 0 ? [0] : []
  for (let i = 1; i < train.length; i++) reculs.push(reculs[i - 1]! + (train[i - 1]!.arriere ?? (i === 1 ? 30 : 24)) + (i === 1 ? 8 : 6) + (train[i]!.avant ?? 24))
  return reculs
}

/** Ce qu'un véhicule est, écrit sur l'objet au moment où sa forme est dessinée : les parcours le relisent là. */
export function genreDessine(v: Vehicule): string {
  return String(v.groupe.userData.genre ?? 'inconnu')
}

/** Le rayon sur lequel la scène règle la rotation de toutes les roues, petites ou grandes. */
const RAYON_ROUE = 7

/** Les matières qui ne sont qu'une teinte : elles se réunissent. Vitres et phares, qui s'allument, restent à part. */
const PEINTE = 'peinte'

function matiere(couleur: string, rugosite = 0.55): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: couleur, roughness: rugosite })
  m.name = PEINTE
  return m
}

function boite(l: number, h: number, p: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  return m
}

/** Cylindre couché dans le sens de la marche. */
function tube(rayon: number, longueur: number, mat: THREE.Material, y: number, z: number, rayonAvant = rayon): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rayonAvant, rayon, longueur, 20), mat)
  m.rotation.x = Math.PI / 2
  m.position.set(0, y, z)
  m.castShadow = true
  return m
}

/**
 * Une tranche de caisse, à l'endroit `z` de la voie : demi-largeur, bas, haut, rayon des épaules, et les
 * hauteurs où la peinture change. D'une tranche à l'autre, la surface est tendue comme une peau : un nez
 * s'affine en largeur et en hauteur à la fois, sans boîtes empilées.
 */
type Tranche = [z: number, w: number, bas: number, haut: number, r: number, ...peinture: number[]]

/** Où l'on peint : un flanc (la bande `j`, comptée d'en bas), le dessus, ou la face d'un bout. */
type Lieu = 'flanc' | 'toit' | 'bout'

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
function caisseProfilee(tranches: Tranche[], peindre: (i: number, j: number, lieu: Lieu) => THREE.Material): THREE.Mesh[] {
  const contours = tranches.map(contourDe)
  const rangs = contours[0]!.length
  const points: number[] = []
  const teintes: THREE.Material[] = []
  const sommet = (i: number, j: number, cote: number) => new THREE.Vector3(contours[i]![j]![0] * cote, contours[i]![j]![1], tranches[i]![0])
  const triangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, mat: THREE.Material) => {
    // Les bandes écrasées par un nez bas ne font aucune surface : inutile de les donner à dessiner.
    if (new THREE.Triangle(a, b, c).getArea() < 0.01) return
    for (const v of [a, b, c]) points.push(v.x, v.y, v.z)
    teintes.push(mat)
  }
  const carreau = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, mat: THREE.Material) => {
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
    carreau(sommet(i, 0, -1), sommet(i, 0, 1), sommet(i + 1, 0, 1), sommet(i + 1, 0, -1), peindre(i, 0, 'flanc'))
  }
  for (let j = 0; j < rangs - 1; j++) {
    carreau(sommet(dernier, j, -1), sommet(dernier, j, 1), sommet(dernier, j + 1, 1), sommet(dernier, j + 1, -1), peindre(dernier, j, 'bout'))
    carreau(sommet(0, j, 1), sommet(0, j, -1), sommet(0, j + 1, -1), sommet(0, j + 1, 1), peindre(0, j, 'bout'))
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geo.computeVertexNormals()
  // Lisse sur les arrondis, franc sur les arêtes.
  const lisse = toCreasedNormals(geo, Math.PI / 4)
  const p = lisse.getAttribute('position').array
  const n = lisse.getAttribute('normal').array
  const meshes = [...new Set(teintes)].map((mat) => {
    const garde = teintes.flatMap((t, k) => (t === mat ? [k] : []))
    const part = new THREE.BufferGeometry()
    for (const [nom, source] of [['position', p], ['normal', n]] as const) part.setAttribute(nom, new THREE.Float32BufferAttribute(garde.flatMap((k) => Array.from(source.slice(k * 9, k * 9 + 9))), 3))
    const m = new THREE.Mesh(part, mat)
    m.castShadow = true
    return m
  })
  geo.dispose()
  lisse.dispose()
  return meshes
}

/** Un détail posé sur une caisse : il ne porte pas d'ombre, et ne coûte donc qu'une fois à dessiner. */
function detail(l: number, h: number, p: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = boite(l, h, p, mat, x, y, z)
  m.castShadow = false
  return m
}

/** Une plaque aux coins coupés sur les deux flancs : vitre, porte, carénage de bogie. */
function flancs(x: number, y: number, z: number, long: number, haut: number, mat: THREE.Material, coin = 1.5, epais = 0.6, penche = 0): THREE.Mesh[] {
  const [a, b, c] = [long / 2, haut / 2, Math.min(coin, long / 2.2, haut / 2.2)]
  // Chaque coin passe par son milieu : un arrondi, pas un pan coupé.
  const d = c * 0.29
  const forme = new THREE.Shape(
    (
      [
        [-a + c, -b], [a - c, -b], [a - d, -b + d], [a, -b + c],
        [a + penche, b - c], [a - d + penche, b - d], [a - c + penche, b],
        [-a + c + penche, b], [-a + d + penche, b - d], [-a + penche, b - c],
        [-a, -b + c], [-a + d, -b + d],
      ] as const
    ).map(([u, v]) => new THREE.Vector2(u, v)),
  )
  const geo = new THREE.ExtrudeGeometry(forme, { depth: epais, bevelEnabled: false })
  geo.rotateY(-Math.PI / 2)
  geo.translate(epais / 2, 0, 0)
  return [-1, 1].map((cote) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(cote * x, y, z)
    return m
  })
}

/** Les carénages arrondis qui coiffent les deux roues d'un bogie. */
function bogies(mat: THREE.Material, centres: number[], long = 17, y = 10): THREE.Mesh[] {
  return centres.flatMap((z) => flancs(15.6, y, z, long, 6, mat, 2.6, 1.4))
}

/** Une pièce ronde « au tour » : son profil [rayon, hauteur], tourné autour de l'axe. */
function tour(profilTour: [number, number][], mat: THREE.Material, x: number, y: number, z: number, axe: 'y' | 'z' = 'y', pans = 14): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.LatheGeometry(profilTour.map(([r, h]) => new THREE.Vector2(r, h)), pans), mat)
  if (axe === 'z') m.rotation.x = Math.PI / 2
  m.position.set(x, y, z)
  return m
}

/** Une plaque couchée sur une face en pente, de `bas` à `haut` : pare-brise, vitre de cabine. */
function plaque(largeur: number, bas: [number, number], haut: [number, number], mat: THREE.Material, x = 0): THREE.Mesh {
  const dz = haut[0] - bas[0]
  const dy = haut[1] - bas[1]
  const m = detail(largeur, Math.hypot(dz, dy), 0.7, mat, x, (bas[1] + haut[1]) / 2, (bas[0] + haut[0]) / 2)
  m.rotation.x = Math.atan2(dz, dy)
  return m
}

/** Un petit cylindre : tampon, ventilateur, aimant, feu. `axe` dit dans quel sens il se dresse. */
function plot(rayon: number, hauteur: number, mat: THREE.Material, x: number, y: number, z: number, axe: 'y' | 'z' = 'y', pans = 10): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rayon, rayon, hauteur, pans), mat)
  if (axe === 'z') m.rotation.x = Math.PI / 2
  m.position.set(x, y, z)
  return m
}

/** La traverse et les deux tampons au bout d'une caisse ; `sens` vaut 1 à l'avant, -1 à l'arrière. */
function tampons(traverse: THREE.Material, metal: THREE.Material, z: number, sens: 1 | -1, y = 12.5): THREE.Mesh[] {
  return [detail(27, 4, 2, traverse, 0, y, z), ...[-9, 9].map((x) => plot(2.3, 2.6, metal, x, y, z + sens * 2, 'z'))]
}

/** La jupe sous un bout de caisse : de face, les roues ne font plus deux poteaux sous le train. */
function jupe(mat: THREE.Material, z: number, large = 19, bas = 6, haut = 11): THREE.Mesh {
  return detail(large, haut - bas, 2.4, mat, 0, (bas + haut) / 2, z)
}

/** Les phares : deux petites pastilles bombées, à fleur de la face. */
function phares(mat: THREE.Material, y: number, z: number, ecart = 8, rayon = 2.2): THREE.Mesh[] {
  return [-1, 1].map((c) => plot(rayon, 1.4, mat, c * ecart, y, z, 'z'))
}

/**
 * Les roues : [place le long de la voie, rayon]. Elles se tiennent sous la caisse, comme sur un jouet de
 * bois, leur face extérieure à 14,4 mm de l'axe.
 */
function creerRoues(essieux: [z: number, rayon?: number][], couleurPneu = '#22302a', couleurMoyeu = '#d9a860'): THREE.Object3D[] {
  // Le pneu et un moyeu clair à six pans (sans ses pans, on ne verrait pas la roue tourner),
  // réunis en un seul objet que toutes les roues de même taille partagent.
  const pneu = matiere(couleurPneu, 0.7)
  const moyeu = matiere(couleurMoyeu, 0.7)
  const commune = new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true })
  const tailles = new Map<number, THREE.Mesh>()
  const taille = (rayon: number) => {
    let roue = tailles.get(rayon)
    if (!roue) {
      const modele = new THREE.Group()
      const disque = new THREE.Mesh(new THREE.CylinderGeometry(rayon, rayon, 4, 14), pneu)
      disque.rotation.z = Math.PI / 2
      const centre = new THREE.Mesh(new THREE.CylinderGeometry(rayon * 0.46, rayon * 0.46, 4.6, 6), moyeu)
      centre.rotation.z = Math.PI / 2
      modele.add(disque, centre)
      roue = fusionner(modele, { peintes: new Set([pneu, moyeu]), commune }).children[0] as THREE.Mesh
      tailles.set(rayon, roue)
    }
    return roue
  }
  return [-1, 1].flatMap((cote) =>
    essieux.map(([z, rayon = 5.5]) => {
      const roue = taille(rayon)
      const r = new THREE.Mesh(roue.geometry, roue.material)
      r.position.set(cote * 12.4, rayon, z)
      return r
    }),
  )
}

function assembler(caisse: THREE.Group, roues: THREE.Object3D[], empattement: number, lumieres: THREE.MeshStandardMaterial[], cheminee?: THREE.Vector3): Vehicule {
  const groupe = new THREE.Group()
  // Une caisse, c'est une quinzaine de boîtes de quatre ou cinq teintes : on n'en garde qu'un objet peint, plus vitres et phares.
  const peintes = new Set<THREE.Material>()
  caisse.traverse((o) => {
    if (o instanceof THREE.Mesh && (o.material as THREE.Material).name === PEINTE) peintes.add(o.material as THREE.Material)
  })
  const corps = fusionner(caisse, { peintes, commune: new THREE.MeshStandardMaterial({ roughness: 0.45, vertexColors: true }) })
  groupe.add(corps, ...roues)
  return { groupe, caisse: corps, roues, empattement, lumieres, cheminee }
}

function lumiere(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffd75a', emissiveIntensity: 0.15, roughness: 0.4 })
}

function vitre(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: '#bfe3f2', emissive: '#ffd75a', emissiveIntensity: 0, roughness: 0.3 })
}

/** Vitres sombres des trains d'aujourd'hui : elles s'allument la nuit comme les autres. */
function vitreSombre(couleur = '#35506e'): THREE.MeshStandardMaterial {
  const verre = vitre()
  verre.color.set(couleur)
  return verre
}

/** La locomotive à piles : le jouet de bois, capot rond, cabine au toit bombé, gros bouton et aimants. */
function electrique(): Vehicule {
  const l = locomotive('electrique')
  const robe = matiere(l.caisse)
  const blanc = matiere(l.toit)
  const sombre = matiere('#22302a')
  const jaune = matiere('#f4dc3a')
  const feu = lumiere()
  const verre = vitre()
  const c = new THREE.Group()
  c.add(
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
function vapeur(): Vehicule {
  const l = locomotive('vapeur')
  const vert = matiere(l.caisse)
  const noir = matiere(l.toit)
  const or = matiere('#f2b632', 0.4)
  // Un rouge sombre, loin du rouge « tout en haut » de la légende des hauteurs.
  const bordeaux = matiere('#a8244c')
  const feu = lumiere()
  const verre = vitre()
  const c = new THREE.Group()
  c.add(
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
    // La bielle et le cylindre, à l'extérieur des roues.
    ...flancs(15.6, 7.2, -1.5, 34, 2.4, bordeaux, 1.2, 0.8),
    ...flancs(15.4, 10, 22.5, 9, 6.5, noir, 2.5, 2.4),
    ...tampons(bordeaux, noir, 30, 1),
    ...phares(feu, 17.5, 31.4, 5.5, 2),
    plot(2.6, 1.4, feu, 0, 34, 31, 'z'),
  )
  const roues = creerRoues([[-17, 7.5], [-1.5, 7.5], [14, 7.5], [26.5, 4.5]], '#22302a', '#c8405f')
  return assembler(c, roues, 19, [feu, verre], new THREE.Vector3(0, 45, 25))
}

/**
 * La diesel de ligne : une seule longue caisse, une cabine à chaque bout au pare-brise incliné sous
 * une casquette, deux bogies, grilles sur les flancs.
 */
function diesel(): Vehicule {
  const l = locomotive('diesel')
  const jaune = matiere(l.caisse)
  const bleu = matiere(l.toit)
  const noir = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre()
  const c = new THREE.Group()
  c.add(
    detail(18, 5, 58, noir, 0, 10, 0),
    ...caisseProfilee(
      [
        [-31, 11, 12, 24, 3, 16, 19, 22, 31],
        [-29.5, 14.6, 11, 27, 2.5, 16, 19, 22, 31],
        [-23, 14.6, 11, 33.6, 3, 16, 19, 23.5, 31],
        [-17, 14.6, 11, 37, 3, 16, 19, 27, 32],
        [14, 14.6, 11, 37, 3, 16, 19, 27, 32],
        [23, 14.6, 11, 33.6, 3, 16, 19, 23.5, 31],
        [29.5, 14.6, 11, 27, 2.5, 16, 19, 22, 31],
        [31, 11, 12, 24, 3, 16, 19, 22, 31],
      ],
      (i, j, lieu) => {
        // Les deux pare-brise, couchés sur la pente de chaque cabine ; entre les cabines, l’épaule du toit est sombre.
        if (lieu === 'toit') return i === 1 || i === 5 ? verre : jaune
        if (i === 3 && epaule(j, 4)) return bleu
        if (lieu === 'bout') return j <= 1 ? bleu : jaune
        return j <= 1 || j === 3 ? bleu : jaune
      },
    ),
    // Le montant qui partage chaque pare-brise en deux.
    ...[1, -1].map((s) => plaque(1.6, [s * 29.6, 27.4], [s * 23.1, 34.9], jaune)),
    ...flancs(14.7, 27.5, 20, 5, 6, verre, 1.6),
    ...flancs(14.7, 27.5, -20, 5, 6, verre, 1.6),
    // Les grilles d'aération.
    ...flancs(14.7, 29, 0, 24, 9, bleu, 2),
    ...[-8, -4, 0, 4, 8].flatMap((z) => flancs(14.9, 29, z, 2.2, 6.5, noir, 1)),
    // Sur le toit : les deux ventilateurs et l'échappement.
    ...[-14, -3].map((z) => plot(5, 1.2, noir, 0, 37.4, z, 'y', 16)),
    plot(2.2, 1.8, noir, 0, 37.8, -9),
    ...bogies(noir, [-18.5, 18.5], 20),
    ...[1, -1].map((s) => jupe(noir, s * 29)),
    ...tampons(noir, bleu, 31, 1),
    ...tampons(noir, bleu, -31, -1),
    ...phares(feu, 22, 31.2, 7),
  )
  return assembler(c, creerRoues([[-24], [-13], [13], [24]]), 20, [feu, verre])
}

/**
 * Une motrice du train à grande vitesse : un long nez lisse qui plonge jusqu'au ras de la voie, le
 * pare-brise posé sur la courbe, le bas violet qui remonte jusqu'à la pointe.
 * Celle de tête porte le pantographe ; celle de queue, retournée, est plus courte à son attelage.
 */
function motrice(tete: boolean): Vehicule {
  const l = locomotive('grandeVitesse')
  const blanc = matiere(l.caisse, 0.3)
  const violet = matiere(l.toit, 0.35)
  const sombre = matiere('#22302a')
  const gris = matiere('#c3c9d2', 0.5)
  const feu = lumiere()
  const verre = vitreSombre('#203450')
  const c = new THREE.Group()
  const dos = tete ? -32 : -24
  c.add(
    detail(18, 5, 20 - dos, sombre, 0, 9, (20 + dos) / 2),
    ...caisseProfilee(
      [
        [dos, 14.6, 9, 35, 7, 18],
        [2, 14.6, 9, 35, 7, 18],
        [10, 14.3, 9, 33, 8, 18.5],
        [18, 13.2, 9, 28, 8, 19.5],
        [25, 11.4, 9, 22.5, 7, 19],
        [31, 8.4, 9.5, 18.5, 5.5, 17],
        [34.5, 5.4, 10.5, 16, 3.5, 15],
        [36, 2.6, 11.5, 14.6, 1.6, 13.6],
      ],
      (i, j, lieu) => {
        if (j <= 1) return violet
        // Le pare-brise, sur le dessus du nez.
        if (lieu === 'toit' && i === 2) return verre
        return blanc
      },
    ),
    // La petite vitre de la cabine, en goutte, puis les vitres des salles.
    ...flancs(13.7, 26.5, 10.5, 6, 3.6, verre, 1.8, 0.8, -3),
    ...flancs(14.7, 26.5, -7, 14, 5.5, verre, 1.8),
    ...flancs(14.7, 26.5, -20, 8, 5.5, verre, 1.8).filter(() => tete),
    ...bogies(sombre, tete ? [-19, 13] : [-11, 13], tete ? 20 : 17),
    jupe(violet, 28, 15, 6.5, 10.5),
    ...phares(feu, 16.4, 33.6, 3.2, 1.7),
  )
  if (tete) c.add(...caisseProfilee([[-20, 8, 34, 36, 1.5], [-2, 8, 34, 36, 1.5]], () => gris), ...pantographe(sombre, 36.8, -16, 7))
  const groupe = new THREE.Group()
  groupe.add(c)
  if (!tete) c.rotation.y = Math.PI
  const v = assembler(groupe, creerRoues(tete ? [[-24], [-14], [13]] : [[-13], [13]]), tete ? 18 : 15, [feu, verre])
  return tete ? v : { ...v, avant: 24, arriere: 36 }
}

/** Le pantographe en losange : il prend le courant au fil, et reste sous le pont. */
function pantographe(mat: THREE.Material, y: number, z: number, hauteur: number): THREE.Object3D[] {
  const bras = (y0: number, z0: number, y1: number, z1: number) => {
    const b = detail(1.6, 1.6, Math.hypot(y1 - y0, z1 - z0), mat, 0, (y0 + y1) / 2, (z0 + z1) / 2)
    b.rotation.x = Math.atan2(y0 - y1, z1 - z0)
    return b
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
    violet: matiere(l.caisse, 0.3),
    fonce: matiere(l.toit, 0.45),
    vert: matiere('#b4d957', 0.45),
    gris: matiere('#d5dae2', 0.5),
    sombre: matiere('#22302a'),
    verre: vitreSombre('#2c4766'),
  }
}

/** Les bandes d'un flanc de tram-train, d'en bas : jupe foncée, violet, liseré vert, violet, baies, toit. */
const BAIES_TRAM = [13, 17, 19.5, 21, 30]

/**
 * Une cabine du tram-train : un nez rond et court, une grande face noire d'un seul tenant qui enveloppe
 * le bout, un plancher bas qui cache les roues. Elle sert à l'avant, avec le pantographe, et retournée.
 */
function boutDeTram(tete: boolean): Vehicule {
  const t = peintureDeTram()
  const feu = lumiere()
  // La grande face du tram-train est presque noire, plus sombre que ses baies. C'est de la peinture : la nuit,
  // elle ne s'allume pas, sinon tout le nez deviendrait jaune.
  const face = matiere('#141c2b', 0.3)
  const c = new THREE.Group()
  c.add(
    ...caisseProfilee(
      [
        [-23, 14.6, 8, 34, 5, ...BAIES_TRAM],
        [4, 14.6, 8, 34, 5, ...BAIES_TRAM],
        [13, 14.3, 8, 34, 7, ...BAIES_TRAM],
        [19, 13.2, 8, 31.5, 8, ...BAIES_TRAM],
        [23.5, 11.2, 8.5, 26.5, 7, 13, 17, 19, 20, 23],
        [26, 7.5, 9.5, 18, 4, 12.5, 16.5, 17, 17.5, 18],
      ],
      (i, j, lieu) => {
        if (j <= 1) return t.fonce
        if (j === 3) return t.vert
        if (lieu === 'toit') return i >= 3 ? face : i === 0 ? t.gris : t.violet
        if (lieu === 'bout') return j >= 4 ? face : t.violet
        // La face noire descend de plus en plus bas vers le bout.
        if (i >= 3 && j >= 5) return face
        if (j === 5 && i < 3) return t.verre
        return t.violet
      },
    ),
    // Les montants des baies et la porte.
    ...[-12, -1].flatMap((z) => flancs(14.7, 25.5, z, 1.6, 9, t.violet, 0)),
    ...flancs(14.75, 21, 8, 7, 19, t.fonce, 2),
    ...flancs(15, 25, 8, 5, 9, t.verre, 1.5),
    ...caisseProfilee([[-20, 9, 33, 35.8, 2], [-6, 9, 33, 35.8, 2]], () => t.gris),
    // Le soufflet qui relie cette caisse à sa voisine.
    detail(24, 20, 4, t.sombre, 0, 22, -25),
    ...bogies(t.fonce, [-14, 13], 15, 9.6),
    jupe(t.fonce, 22.5, 19, 5.5, 10),
    ...phares(feu, 15.5, 25.8, 4.6, 1.8),
  )
  if (tete) c.add(...pantographe(t.sombre, 36, -13, 8.8))
  const groupe = new THREE.Group()
  groupe.add(c)
  if (!tete) c.rotation.y = Math.PI
  const v = assembler(groupe, creerRoues(tete ? [[-15], [13]] : [[-13], [15]]), 15, [feu, t.verre])
  return { ...v, avant: tete ? 26 : 24, arriere: tete ? 24 : 26 }
}

/**
 * Le train régional à étage : une haute caisse bleue à deux rangées de vitres, un museau courbe au grand
 * pare-brise, le tablier argenté en bas et les portes vert clair.
 */
function regional(): Vehicule {
  const l = locomotive('regional')
  const robe = matiere(l.caisse, 0.4)
  const clair = matiere(l.toit, 0.45)
  const porte = matiere('#b4d957', 0.45)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre('#8fb4d6')
  const nez = vitreSombre('#1b2a44')
  const c = new THREE.Group()
  const P = [17, 23, 26, 32]
  // La bande 2 est la rangée de vitres basse, la bande 4 la haute ; devant la cabine, elles s'écrasent avec le museau.
  c.add(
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
  return assembler(c, creerRoues([[-22], [-12], [14]]), 18, [feu, verre, nez])
}

/**
 * La locomotive électrique de marchandises : une caisse à pans, deux cabines aux grands pare-brise
 * inclinés, un bandeau gris, des grilles, deux bogies et deux pantographes.
 */
function marchandises(): Vehicule {
  const l = locomotive('marchandises')
  const vert = matiere(l.caisse, 0.45)
  const gris = matiere(l.toit)
  const clair = matiere('#e8ecef', 0.5)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre('#24405c')
  const c = new THREE.Group()
  const P = [17.5, 24, 26]
  c.add(
    detail(18, 5, 56, sombre, 0, 10, 0),
    ...caisseProfilee(
      [
        [-30, 13.6, 12, 26, 2, ...P],
        [-24, 14.6, 11, 38, 3.5, ...P],
        [-14, 14.6, 11, 38, 3.5, ...P],
        [14, 14.6, 11, 38, 3.5, ...P],
        [24, 14.6, 11, 38, 3.5, ...P],
        [30, 13.6, 12, 26, 2, ...P],
      ],
      (i, j, lieu) => {
        if (j <= 1) return gris
        // Le toit n'est gris qu'entre les cabines : depuis le poste de conduite, on voit devant soi du vert.
        if (lieu === 'toit') return i === 0 || i === 4 ? verre : i === 2 ? gris : vert
        return epaule(j, P.length) && i === 2 ? gris : vert
      },
    ),
    // Le grand trait clair en biais, sur les flancs.
    ...flancs(14.7, 25, -12, 7, 20, clair, 0.5, 0.5, 6),
    ...[-1, 4.5, 10, 15.5].flatMap((z) => flancs(14.8, 27.5, z, 3.4, 11, sombre, 1)),
    ...flancs(14.7, 29.5, 21.5, 5, 7, verre, 1.5),
    ...flancs(14.7, 29.5, -21.5, 5, 7, verre, 1.5),
    ...[1, -1].map((s) => plaque(1.6, [s * 30.2, 26.2], [s * 24.2, 38.2], vert)),
    ...bogies(sombre, [-17, 17], 21),
    ...[1, -1].map((s) => jupe(sombre, s * 28.6)),
    ...tampons(sombre, gris, 30.4, 1),
    ...tampons(sombre, gris, -30.4, -1),
    // Un pantographe levé à l'arrière, l'autre replié à l'avant.
    ...pantographe(sombre, 39, -13, 6),
    detail(14, 1.4, 10, sombre, 0, 39, 9),
    ...phares(feu, 21, 30.2, 8),
  )
  return assembler(c, creerRoues([[-23], [-11], [11], [23]]), 20, [feu, verre])
}

/**
 * Le petit autorail des années cinquante : long, bleu en bas et crème autour des vitres, bouts arrondis
 * à trois pare-brise, phare perché au bord du toit. Il roule seul.
 */
function autorail(): Vehicule {
  const l = locomotive('autorail')
  const bleu = matiere(l.caisse, 0.35)
  const creme = matiere(l.toit, 0.45)
  const sombre = matiere('#22302a')
  const gris = matiere('#9aa4ad', 0.6)
  const feu = lumiere()
  const verre = vitreSombre()
  const c = new THREE.Group()
  const P = [22.5, 31]
  c.add(
    detail(18, 5, 58, sombre, 0, 9.5, 0),
    ...caisseProfilee(
      [
        [-36, 10, 11, 28.5, 3.5, ...P],
        [-33.5, 13.4, 10, 30.5, 4, ...P],
        [-28, 14.6, 10, 33.5, 5, ...P],
        [-16, 14.6, 10, 38, 8, ...P],
        [16, 14.6, 10, 38, 8, ...P],
        [28, 14.6, 10, 33.5, 5, ...P],
        [33.5, 13.4, 10, 30.5, 4, ...P],
        [36, 10, 11, 28.5, 3.5, ...P],
      ],
      (_i, j, lieu) => (lieu !== 'toit' && j === 2 ? creme : bleu),
    ),
    // Les vitres des voyageurs, et les portes à chaque bout.
    ...[-15, -7.5, 0, 7.5, 15].flatMap((z) => flancs(14.7, 27, z, 5.4, 7, verre, 1.8)),
    ...[-24, 24].flatMap((z) => [...flancs(14.7, 22, z, 6.4, 21, bleu, 1.6), ...flancs(14.9, 27, z, 4, 7, verre, 1.4)]),
    // Trois pare-brise à chaque bout.
    ...[1, -1].flatMap((s) => [-6.2, 0, 6.2].map((x) => detail(5, 5, 0.8, verre, x, 25.6, s * 36.1))),
    // Les moustaches crème du bas de la face.
    ...[1, -1].map((s) => detail(17, 2, 0.6, creme, 0, 19, s * 36.1)),
    ...caisseProfilee([[-16, 9, 37, 40.5, 3], [2, 9, 37, 40.5, 3]], () => gris),
    plot(2, 3, sombre, 0, 41, -10),
    ...[1, -1].map((s) => tour([[2.6, 0], [2.4, 1.6], [0.1, 2.6]], feu, 0, 29.5, s * 33.6, 'z')),
    ...bogies(sombre, [-22, 22], 16),
    ...[1, -1].map((s) => jupe(sombre, s * 34.6, 19, 6.5)),
    ...tampons(sombre, gris, 36, 1, 13),
    ...tampons(sombre, gris, -36, -1, 13),
    ...phares(feu, 16, 36.2, 7.4, 1.8),
  )
  return assembler(c, creerRoues([[-27], [-17], [17], [27]]), 19, [feu, verre])
}

export function creerLocomotive(modele: ModeleLoco): Vehicule {
  const v = creerTete(modele)
  v.groupe.userData.genre = 'locomotive'
  return v
}

function creerTete(modele: ModeleLoco): Vehicule {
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
function pave(demi: number, bas: number, haut: number, r: number, mat: THREE.Material, long = 23): THREE.Mesh[] {
  return caisseProfilee([[-long, demi - 1.6, bas, haut, r], [-long + 1.8, demi, bas, haut, r], [long - 1.8, demi, bas, haut, r], [long, demi - 1.6, bas, haut, r]], () => mat)
}

/**
 * Un véhicule derrière celui de tête. Le modèle dit à quoi il ressemble : caisse de tram, voiture à
 * étage, conteneur ou citerne pour les trains qui n'ont qu'une forme ; wagon ou voiture de bois,
 * selon `genre`, aux couleurs de la locomotive pour les autres.
 */
export function creerWagon(modele: ModeleLoco, rang: number, genre: 'wagon' | 'voiture' = suiteAssortie(modele)): Vehicule {
  const l = locomotive(modele)
  // La dernière caisse du tram-train est une cabine, tournée vers l'arrière.
  if (modele === 'tramtrain' && rang === l.voitures - 1) {
    const queue = boutDeTram(false)
    queue.groupe.userData.genre = 'voiture'
    return queue
  }
  // La rame à grande vitesse se termine elle aussi par une motrice, nez vers l'arrière.
  if (modele === 'grandeVitesse' && genre === 'voiture' && rang === l.voitures - 1) {
    const queue = motrice(false)
    queue.groupe.userData.genre = 'voiture'
    return queue
  }
  const couleur = l.wagons[rang % 2]!
  const c = new THREE.Group()
  const sombre = matiere('#22302a')
  const lumieres: THREE.MeshStandardMaterial[] = []
  let forme: 'wagon' | 'voiture'
  if (modele === 'tramtrain') {
    forme = 'voiture'
    // Caisse du milieu : basse, grandes baies d'un seul tenant, un soufflet à chaque bout.
    const t = peintureDeTram()
    lumieres.push(t.verre)
    c.add(
      ...caisseProfilee(
        [-22, -20, 20, 22].map((z): Tranche => [z, 14.6, 8, 34, 5, ...BAIES_TRAM]),
        (i, j, lieu) => (j <= 1 ? t.fonce : j === 3 ? t.vert : lieu === 'toit' ? t.gris : lieu === 'flanc' && j === 5 && i === 1 ? t.verre : t.violet),
      ),
      ...[-10, 10].flatMap((z) => flancs(14.7, 25.5, z, 1.6, 9, t.violet, 0)),
      ...flancs(14.75, 21, 0, 8, 19, t.fonce, 2),
      ...flancs(15, 25, 0, 6, 9, t.verre, 1.5),
      ...caisseProfilee([[-12, 9, 33, 35.8, 2], [12, 9, 33, 35.8, 2]], () => t.gris),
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
    c.add(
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
    c.add(...pave(14.7, 8, 16, 2.5, matiere(l.toit)), ...bogies(sombre, [-15, 15], 16))
    if (rang % 2 === 0) {
      // Un conteneur, avec ses nervures et ses portes au bout.
      c.add(...pave(13.2, 16, 39, 2.5, charge, 21), ...[-14, -7, 0, 7, 14].flatMap((z) => flancs(13.3, 27.5, z, 2.4, 19, sombre, 1)), detail(20, 19, 1, matiere(l.caisse), 0, 27.5, -21))
    } else {
      // Une citerne aux fonds bombés, tenue par deux berceaux.
      c.add(
        tour([[0.1, -22], [6, -21], [10, -19], [11.4, -16], [11.4, 16], [10, 19], [6, 21], [0.1, 22]], charge, 0, 27.6, 0, 'z', 18),
        plot(4, 4, sombre, 0, 39.6, 0, 'y', 14),
        detail(24, 8, 3, sombre, 0, 19.5, 13),
        detail(24, 8, 3, sombre, 0, 19.5, -13),
        plot(11.6, 4, matiere(l.caisse), 0, 27.6, 0, 'z', 18),
      )
    }
  } else if (modele === 'grandeVitesse' && genre === 'voiture') {
    forme = 'voiture'
    // Deux étages de petites vitres, le bas violet et le soufflet : la suite des motrices.
    const verre = vitreSombre('#203450')
    const blanc = matiere(couleur, 0.3)
    const violet = matiere(l.toit, 0.35)
    lumieres.push(verre)
    c.add(
      detail(18, 5, 44, sombre, 0, 9, 0),
      ...caisseProfilee([-23, 23].map((z): Tranche => [z, 14.6, 9, 35, 7, 18]), (_i, j) => (j <= 1 ? violet : blanc)),
      ...[-13, 0, 13].flatMap((z) => [...flancs(14.7, 28.5, z, 10.5, 5, verre, 1.6), ...flancs(14.7, 21.5, z, 10.5, 4, verre, 1.4)]),
      detail(24, 20, 2, sombre, 0, 22, 23.4),
      detail(24, 20, 2, sombre, 0, 22, -23.4),
      ...bogies(sombre, [-15, 15], 17),
    )
  } else if (genre === 'voiture') {
    // Voiture de voyageurs : une rangée de fenêtres, un toit bombé qui déborde.
    forme = 'voiture'
    const verre = vitre()
    lumieres.push(verre)
    c.add(
      ...pave(14.6, 9, 36, 3, matiere(couleur, 0.45)),
      ...pave(15.6, 35, 40.5, 5, matiere(l.toit, 0.45), 24),
      ...[-13.5, -4.5, 4.5, 13.5].flatMap((z) => flancs(14.7, 27, z, 7, 9, verre, 2.4)),
    )
  } else {
    // Wagon ouvert : des rondins derrière la vapeur, des caisses derrière la diesel.
    forme = 'wagon'
    const bord = matiere(couleur)
    c.add(...pave(14.7, 9, 17, 3, bord), boite(2, 9, 42, bord, 13, 20, 0), boite(2, 9, 42, bord, -13, 20, 0), boite(27, 9, 2.4, bord, 0, 20, 21.6), boite(27, 9, 2.4, bord, 0, 20, -21.6))
    if (modele === 'vapeur') {
      const bois = matiere('#c99a5b', 0.8)
      const coeur = matiere('#e8c48a', 0.8)
      for (const [x, y] of [[-6, 22.5], [6, 22.5], [0, 32]] as const) {
        const rondin = tube(5.8, 40, bois, y, 0)
        rondin.position.x = x
        c.add(rondin, ...[-20.3, 20.3].map((z) => plot(4.2, 0.6, coeur, x, y, z, 'z')))
      }
    } else {
      c.add(boite(16, 14, 16, matiere('#e86aa6'), -2, 24, 10), boite(14, 10, 14, matiere('#f4f6f8'), 3, 22, -9), boite(10, 9, 10, matiere('#12a5a0'), -6, 21.5, -3))
    }
  }
  const v = assembler(c, creerRoues([[-15], [15]]), 15, lumieres)
  v.groupe.userData.genre = forme
  return v
}

/** Libère géométries et matériaux d'un véhicule retiré de la scène. */
export function liberer(objet: THREE.Object3D): void {
  objet.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
      o.geometry.dispose()
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose()
    }
  })
}

export { RAYON_ROUE }
