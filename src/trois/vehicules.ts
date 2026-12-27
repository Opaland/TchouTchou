import * as THREE from 'three'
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

const RAYON_ROUE = 7

function matiere(couleur: string, rugosite = 0.55): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: couleur, roughness: rugosite })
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

/** Un point de la silhouette d'une caisse, vue de côté : [le long de la voie, hauteur]. */
type Point = readonly [z: number, y: number]

/**
 * Une caisse découpée dans sa silhouette vue de côté, aux arêtes adoucies comme un jouet de bois.
 * `affine` la rétrécit vers la pointe : sa largeur au point `z` est multipliée par ce qu'il rend.
 * Quelques dizaines de triangles, là où une boule en coûtait des centaines.
 */
function profil(contour: readonly Point[], largeur: number, mat: THREE.Material, arrondi = 1.5, affine?: (z: number) => number): THREE.Mesh {
  const forme = new THREE.Shape(contour.map(([z, y]) => new THREE.Vector2(z, y)))
  const fond = largeur - 2 * arrondi
  const geo = new THREE.ExtrudeGeometry(forme, { depth: fond, bevelThickness: arrondi, bevelSize: arrondi, bevelOffset: -arrondi, bevelSegments: 1 })
  // La silhouette est tracée dans le plan (z, y) : on la tourne pour que l'épaisseur devienne la largeur.
  geo.rotateY(-Math.PI / 2)
  geo.translate(fond / 2, 0, 0)
  if (affine) {
    const p = geo.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * affine(p.getZ(i)))
    geo.computeVertexNormals()
  }
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = true
  return m
}

/** Une plaque couchée sur une face en pente, de `bas` à `haut` : pare-brise, vitre de cabine. */
function plaque(largeur: number, bas: Point, haut: Point, mat: THREE.Material, x = 0): THREE.Mesh {
  const dz = haut[0] - bas[0]
  const dy = haut[1] - bas[1]
  const m = boite(largeur, Math.hypot(dz, dy), 1, mat, x, (bas[1] + haut[1]) / 2, (bas[0] + haut[0]) / 2)
  m.rotation.x = Math.atan2(dz, dy)
  return m
}

/** Un petit cylindre : tampon, cheminée, ventilateur, aimant. `axe` dit dans quel sens il se dresse. */
function plot(rayon: number, hauteur: number, mat: THREE.Material, x: number, y: number, z: number, axe: 'y' | 'z' = 'y', pans = 8): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rayon, rayon, hauteur, pans), mat)
  if (axe === 'z') m.rotation.x = Math.PI / 2
  m.position.set(x, y, z)
  return m
}

/** La traverse et les deux tampons au bout d'une caisse ; `sens` vaut 1 à l'avant, -1 à l'arrière. */
function tampons(traverse: THREE.Material, metal: THREE.Material, z: number, sens: 1 | -1, y = 12): THREE.Mesh[] {
  return [boite(29, 4.5, 2.5, traverse, 0, y, z), ...[-9, 9].map((x) => plot(2.4, 3, metal, x, y, z + sens * 2.2, 'z'))]
}

function creerRoues(positions: number[]): THREE.Object3D[] {
  // Le pneu et un rayon clair en travers (sans lui, on ne voit pas la roue tourner),
  // réunis en un seul objet que toutes les roues du véhicule partagent.
  const modele = new THREE.Group()
  const pneu = matiere('#22302a', 0.7)
  const moyeu = matiere('#f2b632', 0.7)
  const disque = new THREE.Mesh(new THREE.CylinderGeometry(RAYON_ROUE, RAYON_ROUE, 5, 14), pneu)
  disque.rotation.z = Math.PI / 2
  modele.add(disque, new THREE.Mesh(new THREE.BoxGeometry(5.6, RAYON_ROUE * 1.5, 2.4), moyeu))
  const roue = fusionner(modele, { peintes: new Set([pneu, moyeu]), commune: new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }) }).children[0] as THREE.Mesh
  return [-1, 1].flatMap((cote) =>
    positions.map((z) => {
      const r = new THREE.Mesh(roue.geometry, roue.material)
      r.position.set(cote * 15, RAYON_ROUE, z)
      return r
    }),
  )
}

function assembler(caisse: THREE.Group, roues: THREE.Object3D[], empattement: number, lumieres: THREE.MeshStandardMaterial[], cheminee?: THREE.Vector3): Vehicule {
  const groupe = new THREE.Group()
  // Une caisse, c'est une quinzaine de boîtes : on n'en garde qu'un objet par matière.
  const corps = fusionner(caisse)
  groupe.add(corps, ...roues)
  return { groupe, caisse: corps, roues, empattement, lumieres, cheminee }
}

function lumiere(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffd75a', emissiveIntensity: 0.15, roughness: 0.4 })
}

function vitre(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: '#bfe3f2', emissive: '#ffd75a', emissiveIntensity: 0, roughness: 0.3 })
}

function phares(mat: THREE.Material, y: number, z: number, ecart = 8): THREE.Mesh[] {
  const geo = new THREE.SphereGeometry(3, 12, 8)
  return [-1, 1].map((c) => {
    const p = new THREE.Mesh(geo, mat)
    p.position.set(c * ecart, y, z)
    return p
  })
}

/** La locomotive à piles : un jouet rond, son gros bouton sur le dessus et ses aimants aux deux bouts. */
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
    boite(30, 5, 60, sombre, 0, 10.5, 0),
    // Le capot au bout arrondi.
    profil([[-28, 13], [28, 13], [28, 24], [23, 29], [-28, 29]], 28, robe, 2),
    boite(28, 12, 22, robe, 0, 35, -17),
    profil([[-30, 41], [-4, 41], [-7, 45], [-27, 45]], 31, blanc, 1),
    boite(24, 7, 1, verre, 0, 35.5, -5.6),
    boite(1, 7, 14, verre, 14.2, 35.5, -17),
    boite(1, 7, 14, verre, -14.2, 35.5, -17),
    boite(29, 3, 57, blanc, 0, 16, 0),
    // Les aimants qui accrochent les wagons, devant et derrière.
    plot(3.4, 2.5, blanc, 0, 12, 31, 'z', 10),
    plot(3.4, 2.5, blanc, 0, 12, -31, 'z', 10),
    ...phares(feu, 23, 27.5),
    // La molette de marche, et la trappe à pile.
    plot(7.5, 1.6, blanc, 0, 29.6, 12, 'y', 16),
    plot(5.5, 4, jaune, 0, 31.5, 12, 'y', 16),
    boite(18, 1, 9, sombre, 0, 29.2, -1),
  )
  return assembler(c, creerRoues([-18, 18]), 18, [feu, verre])
}

/** La locomotive à vapeur : boîte à fumée noire, écrans pare-fumée, bielles rouges, cheminée et dôme. */
function vapeur(): Vehicule {
  const l = locomotive('vapeur')
  const vert = matiere(l.caisse)
  const chassis = matiere(l.toit)
  const or = matiere('#f2b632', 0.4)
  // Un rouge sombre, loin du rouge « tout en haut » de la légende des hauteurs.
  const bordeaux = matiere('#a8244c')
  const feu = lumiere()
  const verre = vitre()
  const c = new THREE.Group()
  c.add(
    boite(30, 5, 60, chassis, 0, 10.5, 0),
    tube(10.5, 38, vert, 23.5, 9),
    // La face ronde et noire de la boîte à fumée.
    tube(11, 4, chassis, 23.5, 28.5),
    tube(11, 2.5, or, 23.5, 8),
    boite(28, 28, 20, vert, 0, 27, -19),
    boite(32, 3, 25, chassis, 0, 42.5, -19),
    boite(22, 8, 1, verre, 0, 34, -8.6),
    boite(1, 8, 12, verre, 14.2, 34, -19),
    boite(1, 8, 12, verre, -14.2, 34, -19),
    // Les deux grands écrans dressés de part et d'autre, à l'avant.
    ...[-11.8, 11.8].map((x) => {
      const ecran = profil([[16, 15], [31, 15], [31, 28], [26, 35], [16, 35]], 1.6, chassis, 0.4)
      ecran.position.x = x
      return ecran
    }),
    // Les bielles, qui relient les trois grandes roues.
    ...[-17.6, 17.6].map((x) => boite(0.7, 2.2, 40, bordeaux, x, 7, 0)),
    ...tampons(bordeaux, chassis, 30.5, 1),
  )
  const cheminee = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 3, 11, 16), chassis)
  cheminee.position.set(0, 38, 20)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), or)
  dome.position.set(0, 33, 6)
  const phare = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 8), feu)
  phare.position.set(0, 26, 30.6)
  c.add(cheminee, dome, phare)
  return assembler(c, creerRoues([-19, 0, 19]), 19, [feu, verre], new THREE.Vector3(0, 45, 20))
}

/** La diesel : long capot à grilles d'aération, cabine au bout, pot d'échappement et bogies. */
function diesel(): Vehicule {
  const l = locomotive('diesel')
  const orange = matiere(l.caisse)
  const bleu = matiere(l.toit)
  const noir = matiere('#22302a')
  const feu = lumiere()
  const verre = vitre()
  const c = new THREE.Group()
  c.add(
    boite(30, 6, 62, bleu, 0, 11, 0),
    profil([[-7, 14], [29, 14], [29, 27], [26, 31], [-7, 31]], 22, orange, 2),
    boite(23, 3, 37, bleu, 0, 18, 11),
    boite(28, 27, 20, orange, 0, 27.5, -20),
    profil([[-32, 41], [-8, 41], [-11, 45], [-29, 45]], 30, bleu, 1),
    boite(24, 8, 1, verre, 0, 35, -9.6),
    boite(1, 8, 13, verre, 14.2, 35, -20),
    boite(1, 8, 13, verre, -14.2, 35, -20),
    // Les grilles d'aération, sur les flancs du capot.
    ...[0, 5, 10, 15, 20].flatMap((z) => [-11.1, 11.1].map((x) => boite(0.8, 7, 2.6, noir, x, 25, z))),
    // Sur le capot : le pot d'échappement et les deux ventilateurs.
    plot(2.2, 3, noir, -6, 31.8, 22),
    plot(5.5, 1.2, noir, 0, 31.4, 9, 'y', 12),
    plot(5.5, 1.2, noir, 0, 31.4, -2, 'y', 12),
    // Les bogies, et les bandes de chantier sur la traverse avant.
    ...[-17.6, 17.6].flatMap((x) => [boite(0.7, 3, 14, noir, x, 8, -13), boite(0.7, 3, 14, noir, x, 8, 13)]),
    ...tampons(bleu, noir, 31, 1),
    ...[-10, 0, 10].map((x) => boite(5, 4.6, 0.6, orange, x, 12, 32.2)),
    ...phares(feu, 24, 28.6, 6),
  )
  return assembler(c, creerRoues([-20, -6, 6, 20]), 20, [feu, verre])
}

/** Le bas violet d'une rame à grande vitesse, et son toit caréné, partagés par toutes ses caisses. */
const effile = (z: number) => (z <= 10 ? 1 : Math.max(0.42, 1 - ((z - 10) / 26) * 0.58))

/**
 * Une motrice du train à grande vitesse : un long nez pointu et bas, des vitres petites et reculées.
 * Celle de tête porte le pantographe ; celle de queue, retournée, est plus courte à son attelage.
 */
function motrice(tete: boolean): Vehicule {
  const l = locomotive('grandeVitesse')
  const blanc = matiere(l.caisse, 0.35)
  const violet = matiere(l.toit, 0.4)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre()
  const c = new THREE.Group()
  const dos = tete ? -32 : -24
  c.add(
    boite(26, 4, 26 - dos, sombre, 0, 10, (26 + dos) / 2),
    profil([[dos, 12], [33, 12], [36, 16], [34, 19], [24, 26], [13, 32], [4, 36], [dos, 36]], 28, blanc, 2.5, effile),
    // La jupe violette, qui remonte en pointe jusqu'au bout du nez.
    profil([[dos - 0.2, 13], [33.3, 13], [36.2, 16.4], [30, 20], [18, 22], [6, 22.5], [dos - 0.2, 22.5]], 28.8, violet, 0.6, effile),
    plaque(12, [23, 27.3], [13.5, 32.7], verre),
    ...[-14.2, 14.2].map((x) => boite(0.6, 4.5, 7, verre, x, 30, 4)),
    ...[-14.2, 14.2].map((x) => boite(0.6, 3.5, 4 - dos - 12, verre, x, 29, (dos - 8) / 2)),
    ...phares(feu, 18.5, 32.4, 3.6),
  )
  if (tete) c.add(boite(18, 1.6, 20, matiere('#c3c9d2', 0.5), 0, 36.4, -8), ...pantographe(sombre, 37.6, -22, 7))
  const groupe = new THREE.Group()
  groupe.add(c)
  if (!tete) c.rotation.y = Math.PI
  const v = assembler(groupe, creerRoues(tete ? [-24, -12, 14] : [-14, 12]), tete ? 18 : 15, [feu, verre])
  return tete ? v : { ...v, avant: 24, arriere: 36 }
}

/** Vitres sombres des trains d'aujourd'hui : elles s'allument la nuit comme les autres. */
function vitreSombre(): THREE.MeshStandardMaterial {
  const verre = vitre()
  verre.color.set('#35506e')
  return verre
}

/** Le pantographe en losange : il prend le courant au fil, et reste sous le pont. */
function pantographe(mat: THREE.Material, y: number, z: number, hauteur: number): THREE.Object3D[] {
  const bras = (y0: number, z0: number, y1: number, z1: number) => {
    const b = boite(1.6, 1.6, Math.hypot(y1 - y0, z1 - z0), mat, 0, (y0 + y1) / 2, (z0 + z1) / 2)
    b.rotation.x = Math.atan2(y0 - y1, z1 - z0)
    return b
  }
  const genou = y + hauteur / 2
  return [
    boite(12, 1.4, 12, mat, 0, y - 0.3, z),
    bras(y, z, genou, z + 5),
    bras(y, z, genou, z - 5),
    bras(genou, z + 5, y + hauteur, z),
    bras(genou, z - 5, y + hauteur, z),
    boite(16, 1.3, 2.4, mat, 0, y + hauteur, z),
  ]
}

/**
 * Une caisse d'extrémité du tram-train : basse, long nez rond, grande face vitrée noire qui descend bas.
 * Elle sert à l'avant, avec le pantographe, et retournée à la queue de la rame.
 */
function boutDeTram(tete: boolean): Vehicule {
  const l = locomotive('tramtrain')
  const violet = matiere(l.caisse, 0.3)
  const fonce = matiere(l.toit, 0.45)
  const vert = matiere('#b4d957', 0.45)
  const gris = matiere('#c3c9d2', 0.5)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre()
  // La grande face du tram-train est presque noire, plus sombre que ses baies.
  const face = vitreSombre()
  face.color.set('#141c2b')
  const nez = (z: number) => (z <= 12 ? 1 : 1 - ((z - 12) / 14) * 0.2)
  const c = new THREE.Group()
  c.add(
    boite(26, 4, 46, sombre, 0, 11, -2),
    profil([[-24, 12], [22, 12], [26, 16], [25, 23], [19, 31], [11, 34], [-24, 34]], 28, violet, 2.5, nez),
    // La face noire et bombée, du toit jusque sous le pare-brise.
    profil([[17, 19], [26.3, 19], [25.4, 23.4], [19.4, 31.4], [16, 33], [15, 31]], 21, face, 1.5, nez),
    boite(28.4, 9, 30, verre, 0, 26.5, -8),
    boite(28.6, 9, 1.6, fonce, 0, 26.5, -13),
    boite(28.6, 2, 34, vert, 0, 19, -8),
    // Plancher bas : des jupes couvrent le haut des roues.
    ...[-17.6, 17.6].map((x) => boite(0.7, 5, 40, fonce, x, 12.5, -2)),
    boite(16, 2.4, 14, gris, 0, 34.6, -14),
    // Le soufflet qui relie cette caisse à sa voisine.
    boite(24, 18, 4, sombre, 0, 23, -25),
    ...phares(feu, 16.5, 23.6, 7),
  )
  if (tete) c.add(...pantographe(sombre, 36, -14, 8.8))
  const groupe = new THREE.Group()
  groupe.add(c)
  if (!tete) c.rotation.y = Math.PI
  const v = assembler(groupe, creerRoues(tete ? [-15, 13] : [-13, 15]), 15, [feu, verre, face])
  return { ...v, avant: tete ? 26 : 24, arriere: tete ? 24 : 26 }
}

/** Le train régional à étage : cabine basse au museau incliné, puis deux rangées de fenêtres et des portes claires. */
function regional(): Vehicule {
  const l = locomotive('regional')
  const robe = matiere(l.caisse, 0.45)
  const clair = matiere(l.toit, 0.45)
  const porte = matiere('#b4d957', 0.45)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre()
  const c = new THREE.Group()
  c.add(
    boite(26, 5, 58, sombre, 0, 10.5, -1),
    // La cabine, basse devant le conducteur.
    profil([[6, 13], [27, 13], [31, 18], [29, 26], [20, 34], [6, 35]], 28, robe, 2.5),
    profil([[-30, 13], [8, 13], [8, 44], [-27, 44], [-30, 40]], 28, robe, 2),
    plaque(19, [28.8, 26.8], [20.6, 34.2], verre),
    // La calandre claire, sous le pare-brise.
    boite(20, 5.5, 1.4, clair, 0, 16.5, 29.8),
    boite(28.8, 6, 28, verre, 0, 37, -13),
    boite(28.8, 6, 28, verre, 0, 21.5, -13),
    boite(28.6, 3, 35, clair, 0, 29.2, -10),
    boite(29, 23, 5, porte, 0, 27, 3.5),
    boite(29.2, 8, 2.5, verre, 0, 31, 3.5),
    boite(28.8, 5, 7, verre, 0, 28, 14),
    boite(18, 1.6, 26, clair, 0, 44.6, -13),
    ...phares(feu, 22, 28.8, 8),
  )
  return assembler(c, creerRoues([-22, -10, 14]), 18, [feu, verre])
}

/** La locomotive de marchandises : deux cabines aux faces inclinées, grilles, pantographes et tampons. */
function marchandises(): Vehicule {
  const l = locomotive('marchandises')
  const vert = matiere(l.caisse)
  const gris = matiere(l.toit)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitre()
  const c = new THREE.Group()
  c.add(
    boite(28, 5, 56, sombre, 0, 10.5, 0),
    profil([[-29, 13], [29, 13], [29, 26], [23, 38], [-23, 38], [-29, 26]], 28, vert, 1.5),
    // La jupe grise, et le toit avec ses appareils.
    boite(28.6, 6, 54, gris, 0, 16, 0),
    boite(22, 2, 40, gris, 0, 38.6, 0),
    // Les grilles d'aération, entre les deux cabines.
    ...[-12, -6, 0, 6, 12].map((z) => boite(28.6, 9, 3.4, sombre, 0, 28.5, z)),
    ...[1, -1].map((s) => plaque(22, [s * 29.2, 27], [s * 23.9, 37.2], verre)),
    ...[-20, 20].flatMap((z) => [boite(1, 7, 6, verre, 14.2, 30, z), boite(1, 7, 6, verre, -14.2, 30, z)]),
    ...tampons(sombre, gris, 29.6, 1),
    ...tampons(sombre, gris, -29.6, -1),
    ...[-17.6, 17.6].flatMap((x) => [boite(0.7, 3, 14, sombre, x, 8, -15), boite(0.7, 3, 14, sombre, x, 8, 15)]),
    // Un pantographe levé à l'arrière, l'autre replié à l'avant.
    ...pantographe(sombre, 40, -12, 5),
    boite(14, 1.4, 10, sombre, 0, 40.3, 8),
    ...phares(feu, 21, 29, 8),
  )
  return assembler(c, creerRoues([-21, -9, 9, 21]), 20, [feu, verre])
}

/** Le petit autorail des années cinquante : rond aux deux bouts, trois vitres de face, roule seul. */
function autorail(): Vehicule {
  const l = locomotive('autorail')
  const bleu = matiere(l.caisse, 0.4)
  const blanc = matiere(l.toit, 0.45)
  const sombre = matiere('#22302a')
  const gris = matiere('#9aa4ad', 0.6)
  const feu = lumiere()
  const verre = vitreSombre()
  const c = new THREE.Group()
  c.add(
    boite(26, 5, 52, sombre, 0, 11, 0),
    profil([[-27, 13], [27, 13], [30, 19], [28, 30], [23, 36], [14, 39], [-14, 39], [-23, 36], [-28, 30], [-30, 19]], 28, bleu, 3),
    // La ceinture claire des fenêtres, qui fait le tour des deux bouts.
    profil([[-29, 24], [29, 24], [28.2, 30], [24, 35], [-24, 35], [-28.2, 30]], 28.6, blanc, 0.8),
    boite(29, 6.5, 40, verre, 0, 29.5, 0),
    ...[-14, -5, 5, 14].map((z) => boite(29.2, 6.5, 1.4, blanc, 0, 29.5, z)),
    // Trois vitres à chaque bout.
    ...[1, -1].flatMap((s) => [-7.6, 0, 7.6].map((x) => plaque(6.4, [s * 28.7, 28.4], [s * 24.2, 34.6], verre, x))),
    profil([[-17, 38], [3, 38], [0, 40.4], [-14, 40.4]], 20, gris, 0.8),
    // Le radiateur sur le toit.
    boite(14, 3.4, 12, gris, 0, 42, -5),
    ...tampons(sombre, gris, 29.6, 1, 13),
    ...tampons(sombre, gris, -29.6, -1, 13),
    ...phares(feu, 19.5, 28.6, 8),
    plot(1.4, 1.2, feu, 0, 34.7, 25, 'z'),
  )
  return assembler(c, creerRoues([-19, 19]), 19, [feu, verre])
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
  c.add(boite(28, 5, 48, sombre, 0, 10.5, 0))
  let forme: 'wagon' | 'voiture'
  if (modele === 'tramtrain') {
    forme = 'voiture'
    // Caisse du milieu : basse, grandes baies sombres, un soufflet à chaque bout.
    const verre = vitreSombre()
    const fonce = matiere(l.toit, 0.45)
    lumieres.push(verre)
    c.add(
      profil([[-22, 12], [22, 12], [22, 34], [-22, 34]], 28, matiere(couleur, 0.3), 2.5),
      boite(28.4, 9, 38, verre, 0, 26.5, 0),
      ...[-11, 0, 11].map((z) => boite(28.6, z === 0 ? 17 : 9, 1.6, fonce, 0, z === 0 ? 22 : 26.5, z)),
      boite(28.6, 2, 42, matiere('#b4d957', 0.45), 0, 19, 0),
      ...[-17.6, 17.6].map((x) => boite(0.7, 5, 40, fonce, x, 12.5, 0)),
      boite(16, 2.4, 24, matiere('#c3c9d2', 0.5), 0, 34.6, 0),
      boite(24, 18, 4, sombre, 0, 23, 24),
      boite(24, 18, 4, sombre, 0, 23, -24),
    )
  } else if (modele === 'regional') {
    forme = 'voiture'
    // Voiture à étage : deux rangées de fenêtres l'une sur l'autre.
    const verre = vitreSombre()
    const clair = matiere(l.toit, 0.45)
    lumieres.push(verre)
    c.add(
      boite(28, 30, 46, matiere(couleur, 0.45), 0, 28, 0),
      boite(28.8, 6, 38, verre, 0, 37, 0),
      boite(28.8, 6, 38, verre, 0, 21, 0),
      boite(28.6, 3, 46.2, clair, 0, 29, 0),
      boite(26, 2.5, 44, clair, 0, 44, 0),
      ...[-13, 13].flatMap((z) => [boite(29, 23, 5, matiere('#b4d957', 0.45), 0, 27, z), boite(29.2, 8, 2.5, verre, 0, 31, z)]),
    )
  } else if (modele === 'marchandises') {
    forme = 'wagon'
    const charge = matiere(couleur)
    c.add(boite(28, 4, 46, matiere(l.toit), 0, 15, 0))
    if (rang % 2 === 0) {
      // Un conteneur, avec ses nervures et ses portes au bout.
      c.add(boite(26, 22, 42, charge, 0, 28, 0), ...[-14, -7, 0, 7, 14].map((z) => boite(26.8, 22, 1.5, sombre, 0, 28, z)), boite(24, 23, 1, matiere(l.caisse), 0, 28, -21))
    } else {
      // Une citerne, tenue par deux berceaux.
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 4, 14), sombre)
      dome.position.set(0, 39, 0)
      c.add(tube(11, 42, charge, 28, 0), dome, boite(24, 8, 3, sombre, 0, 20, 14), boite(24, 8, 3, sombre, 0, 20, -14), boite(27.4, 3, 30, matiere(l.caisse), 0, 28, 0))
    }
  } else if (modele === 'grandeVitesse' && genre === 'voiture') {
    forme = 'voiture'
    // Deux étages de petites vitres, la jupe violette et le soufflet : la suite des motrices.
    const verre = vitreSombre()
    lumieres.push(verre)
    c.add(
      profil([[-23, 12], [23, 12], [23, 37], [-23, 37]], 28, matiere(couleur, 0.35), 2.5),
      boite(28.4, 4, 38, verre, 0, 31, 0),
      boite(28.4, 3.5, 38, verre, 0, 24.5, 0),
      boite(28.6, 7.5, 46.2, matiere(l.toit, 0.4), 0, 17, 0),
    )
  } else if (genre === 'voiture') {
    // Voiture de voyageurs : une rangée de fenêtres, un toit.
    forme = 'voiture'
    const verre = vitre()
    lumieres.push(verre)
    c.add(
      boite(28, 24, 46, matiere(couleur, 0.45), 0, 25, 0),
      boite(28.8, 8, 38, verre, 0, 29, 0),
      boite(30, 3, 46.4, matiere(l.toit, 0.45), 0, 38.5, 0),
    )
  } else {
    // Wagon ouvert : des rondins derrière la vapeur, des caisses derrière la diesel.
    forme = 'wagon'
    const bord = matiere(couleur)
    c.add(boite(28, 4, 46, bord, 0, 15, 0), boite(2, 12, 46, bord, 13, 21, 0), boite(2, 12, 46, bord, -13, 21, 0), boite(28, 12, 2, bord, 0, 21, 22), boite(28, 12, 2, bord, 0, 21, -22))
    if (modele === 'vapeur') {
      const bois = matiere('#c99a5b', 0.8)
      for (const [x, y] of [[-6.5, 23], [6.5, 23], [0, 33]] as const) {
        const rondin = tube(6, 40, bois, y, 0)
        rondin.position.x = x
        c.add(rondin)
      }
    } else {
      c.add(boite(16, 14, 16, matiere('#e86aa6'), -2, 28, 10), boite(14, 10, 14, matiere('#f4f6f8'), 3, 26, -9), boite(10, 9, 10, matiere('#12a5a0'), -6, 25.5, -3))
    }
  }
  const v = assembler(c, creerRoues([-15, 15]), 15, lumieres)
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
