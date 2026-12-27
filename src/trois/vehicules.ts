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

function phares(mat: THREE.Material, y: number, z: number, ecart = 8): THREE.Mesh[] {
  const geo = new THREE.SphereGeometry(3, 12, 8)
  return [-1, 1].map((c) => {
    const p = new THREE.Mesh(geo, mat)
    p.position.set(c * ecart, y, z)
    return p
  })
}

/** La locomotive à piles : carrée, avec son gros bouton sur le dessus. */
function electrique(): Vehicule {
  const l = locomotive('electrique')
  const robe = matiere(l.caisse)
  const blanc = matiere(l.toit)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitre()
  const c = new THREE.Group()
  c.add(
    boite(30, 5, 60, sombre, 0, 10.5, 0),
    boite(28, 16, 56, robe, 0, 21, 0),
    boite(28, 12, 22, robe, 0, 35, -17),
    boite(31, 3, 26, blanc, 0, 42.5, -17),
    boite(24, 7, 1, verre, 0, 35.5, -5.6),
    boite(1, 7, 14, verre, 14.2, 35.5, -17),
    boite(1, 7, 14, verre, -14.2, 35.5, -17),
    boite(29, 3, 57, blanc, 0, 16, 0),
    ...phares(feu, 23, 28.5),
  )
  const bouton = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 4, 20), matiere('#f4dc3a'))
  bouton.position.set(0, 31, 12)
  c.add(bouton)
  return assembler(c, creerRoues([-18, 18]), 18, [feu, verre])
}

/** La locomotive à vapeur : chaudière ronde, cheminée, dôme et chasse-pierres. */
function vapeur(): Vehicule {
  const l = locomotive('vapeur')
  const vert = matiere(l.caisse)
  const chassis = matiere(l.toit)
  const or = matiere('#f2b632', 0.4)
  const feu = lumiere()
  const verre = vitre()
  const c = new THREE.Group()
  c.add(
    boite(30, 5, 60, chassis, 0, 10.5, 0),
    tube(10.5, 38, vert, 23.5, 9),
    tube(11, 3, or, 23.5, 27),
    tube(11, 2.5, or, 23.5, 8),
    boite(28, 28, 20, vert, 0, 27, -19),
    boite(32, 3, 25, chassis, 0, 42.5, -19),
    boite(22, 8, 1, verre, 0, 34, -8.6),
    boite(1, 8, 12, verre, 14.2, 34, -19),
    boite(1, 8, 12, verre, -14.2, 34, -19),
  )
  const cheminee = new THREE.Mesh(new THREE.CylinderGeometry(4, 2.8, 11, 16), chassis)
  cheminee.position.set(0, 38, 20)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 10), or)
  dome.position.set(0, 33.5, 6)
  const chasse = new THREE.Mesh(new THREE.CylinderGeometry(1, 15, 9, 4, 1, false, Math.PI / 4), chassis)
  chasse.rotation.x = Math.PI / 2
  chasse.scale.y = 0.6
  chasse.position.set(0, 9, 32)
  const phare = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 8), feu)
  phare.position.set(0, 23.5, 28.6)
  c.add(cheminee, dome, chasse, phare)
  return assembler(c, creerRoues([-19, 0, 19]), 19, [feu, verre], new THREE.Vector3(0, 45, 20))
}

/** La diesel : long capot, cabine au bout, bandes de chantier. */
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
    boite(22, 17, 36, orange, 0, 22.5, 11),
    boite(23, 3, 37, bleu, 0, 18, 11),
    boite(28, 27, 20, orange, 0, 27.5, -20),
    boite(30, 3, 23, bleu, 0, 42.5, -20),
    boite(24, 8, 1, verre, 0, 35, -9.6),
    boite(1, 8, 13, verre, 14.2, 35, -20),
    boite(1, 8, 13, verre, -14.2, 35, -20),
    boite(6, 2.5, 6, noir, 0, 32.2, 20),
    boite(18, 1.5, 10, noir, 0, 31.5, 4),
    boite(30, 4, 3, bleu, 0, 12, 31),
    ...phares(feu, 24, 29.4, 6),
  )
  return assembler(c, creerRoues([-20, 0, 20]), 20, [feu, verre])
}

/** Le train à grande vitesse : nez profilé, blanc à bande bleue. */
function grandeVitesse(): Vehicule {
  const l = locomotive('grandeVitesse')
  const blanc = matiere(l.caisse, 0.35)
  const bleu = matiere(l.toit, 0.4)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitre()
  verre.color.set('#35506e')
  const c = new THREE.Group()
  c.add(boite(26, 4, 60, sombre, 0, 10, -2), boite(28, 24, 40, blanc, 0, 24, -12), boite(28.6, 5, 40.4, bleu, 0, 22, -12))
  const nez = new THREE.Mesh(new THREE.SphereGeometry(14, 20, 14), blanc)
  nez.scale.set(1, 0.86, 1.9)
  nez.position.set(0, 24, 8)
  nez.castShadow = true
  const bande = new THREE.Mesh(new THREE.SphereGeometry(14.25, 20, 6, 0, Math.PI * 2, Math.PI * 0.47, Math.PI * 0.13), bleu)
  bande.scale.copy(nez.scale)
  bande.position.copy(nez.position)
  const parebrise = new THREE.Mesh(new THREE.SphereGeometry(14.2, 16, 6, Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.22, Math.PI * 0.2), verre)
  parebrise.scale.copy(nez.scale)
  parebrise.position.copy(nez.position)
  c.add(nez, bande, parebrise, boite(1, 6, 30, verre, 14.2, 30, -14), boite(1, 6, 30, verre, -14.2, 30, -14), ...phares(feu, 17, 31, 5))
  return assembler(c, creerRoues([-22, 12]), 18, [feu, verre])
}

/** Vitres sombres des trains d'aujourd'hui : elles s'allument la nuit comme les autres. */
function vitreSombre(): THREE.MeshStandardMaterial {
  const verre = vitre()
  verre.color.set('#35506e')
  return verre
}

/** Une boule étirée : nez de tram, bout d'autorail. */
function galet(rayon: number, echelle: [number, number, number], mat: THREE.Material, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(rayon, 20, 14), mat)
  m.scale.set(...echelle)
  m.position.set(0, y, z)
  m.castShadow = true
  return m
}

/** Un pare-brise bombé, plaqué sur un galet : de `haut` à `bas` en parts de demi-tour depuis le sommet, large de `large`. */
function pareBrise(nez: THREE.Mesh, rayon: number, mat: THREE.Material, haut: number, bas: number, large: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(rayon + 0.25, 16, 8, Math.PI * (0.5 - large / 2), Math.PI * large, Math.PI * haut, Math.PI * (bas - haut)), mat)
  m.scale.copy(nez.scale)
  m.position.copy(nez.position)
  return m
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
 * Une caisse d'extrémité du tram-train : basse, nez rond de tramway, grand pare-brise sombre.
 * Elle sert à l'avant, avec le pantographe, et retournée à la queue de la rame.
 */
function boutDeTram(tete: boolean): Vehicule {
  const l = locomotive('tramtrain')
  const gris = matiere(l.caisse, 0.4)
  const bleu = matiere(l.toit, 0.45)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre()
  const c = new THREE.Group()
  const nez = galet(14, [1, 0.72, 1.25], gris, 23, 8)
  c.add(
    boite(26, 4, 46, sombre, 0, 11, -2),
    boite(28, 20, 32, gris, 0, 23, -8),
    nez,
    // La face avant sombre, du toit jusque sous les phares.
    pareBrise(nez, 14, sombre, 0.1, 0.66, 0.62),
    boite(28.6, 4, 32.2, bleu, 0, 16, -8),
    boite(28.8, 15, 7, bleu, 0, 23.5, -13),
    boite(28.8, 7, 10, verre, 0, 27.5, -1),
    boite(29, 7, 5, verre, 0, 27.5, -13),
    boite(28.8, 7, 4, verre, 0, 27.5, -21),
    boite(14, 2, 26, sombre, 0, 34, -14),
    // Le soufflet qui relie cette caisse à sa voisine.
    boite(24, 18, 4, sombre, 0, 23, -25),
    ...phares(feu, 16.5, 23.2, 7),
  )
  if (tete) c.add(...pantographe(sombre, 35.3, -14, 9.4))
  const groupe = new THREE.Group()
  groupe.add(c)
  if (!tete) c.rotation.y = Math.PI
  const v = assembler(groupe, creerRoues(tete ? [-15, 13] : [-13, 15]), 15, [feu, verre])
  return { ...v, avant: tete ? 26 : 24, arriere: tete ? 24 : 26 }
}

/** Le train régional à étage : cabine basse au nez rond, puis deux rangées de fenêtres. */
function regional(): Vehicule {
  const l = locomotive('regional')
  const robe = matiere(l.caisse, 0.45)
  const clair = matiere(l.toit, 0.45)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre()
  const c = new THREE.Group()
  const nez = galet(14, [1, 0.75, 0.7], robe, 23.5, 20)
  c.add(
    boite(26, 5, 58, sombre, 0, 10.5, -1),
    boite(28, 30, 38, robe, 0, 28, -11),
    boite(28, 21, 14, robe, 0, 23.5, 15),
    nez,
    pareBrise(nez, 14, verre, 0.12, 0.5, 0.6),
    boite(28.8, 6, 30, verre, 0, 37, -12),
    boite(28.8, 6, 30, verre, 0, 21, -12),
    boite(28.6, 3, 38.2, clair, 0, 29, -11),
    boite(28.8, 6, 8, verre, 0, 28, 14),
    boite(26, 2.5, 36, clair, 0, 44, -12),
    ...phares(feu, 17, 29, 6),
  )
  return assembler(c, creerRoues([-20, 14]), 18, [feu, verre])
}

/** La locomotive de marchandises : une grosse boîte à deux cabines, quatre essieux, un pantographe. */
function marchandises(): Vehicule {
  const l = locomotive('marchandises')
  const vert = matiere(l.caisse)
  const gris = matiere(l.toit)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitre()
  const c = new THREE.Group()
  c.add(
    boite(30, 5, 60, sombre, 0, 10.5, 0),
    boite(28, 24, 54, vert, 0, 25, 0),
    boite(28.6, 6, 54.4, gris, 0, 17, 0),
    boite(24, 3, 40, gris, 0, 38.5, -2),
    // Les grilles d'aération, entre les deux cabines.
    boite(28.6, 9, 26, sombre, 0, 28.5, 0),
    boite(22, 8, 1, verre, 0, 31, 27.2),
    boite(22, 8, 1, verre, 0, 31, -27.2),
    ...[-21, 21].flatMap((z) => [boite(1, 8, 8, verre, 14.2, 31, z), boite(1, 8, 8, verre, -14.2, 31, z)]),
    boite(30, 4, 3, gris, 0, 12, 29.5),
    boite(30, 4, 3, gris, 0, 12, -29.5),
    ...pantographe(sombre, 40.3, -8, 4.6),
    ...phares(feu, 21, 27.4, 8),
  )
  return assembler(c, creerRoues([-21, -9, 9, 21]), 20, [feu, verre])
}

/** Le petit autorail : une seule caisse ronde aux deux bouts, qui roule seule. */
function autorail(): Vehicule {
  const l = locomotive('autorail')
  const bleu = matiere(l.caisse, 0.4)
  const blanc = matiere(l.toit, 0.45)
  const sombre = matiere('#22302a')
  const feu = lumiere()
  const verre = vitreSombre()
  const c = new THREE.Group()
  const avant = galet(14, [1, 0.8, 1], bleu, 25, 16)
  const arriere = galet(14, [1, 0.8, 1], bleu, 25, -16)
  const lunette = pareBrise(arriere, 14, verre, 0.14, 0.5, 0.6)
  lunette.rotation.y = Math.PI
  c.add(
    boite(26, 5, 52, sombre, 0, 11, 0),
    boite(28, 22, 32, bleu, 0, 25, 0),
    avant,
    arriere,
    pareBrise(avant, 14, verre, 0.14, 0.5, 0.6),
    lunette,
    boite(28.8, 7, 30, verre, 0, 29, 0),
    boite(28.6, 3, 32.2, blanc, 0, 17.5, 0),
    boite(24, 2.5, 30, blanc, 0, 37, 0),
    boite(8, 2.5, 8, sombre, 0, 39, -8),
    ...phares(feu, 19, 28.6, 6),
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
  if (modele === 'grandeVitesse') return grandeVitesse()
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
  const couleur = l.wagons[rang % 2]!
  const c = new THREE.Group()
  const sombre = matiere('#22302a')
  const lumieres: THREE.MeshStandardMaterial[] = []
  c.add(boite(28, 5, 48, sombre, 0, 10.5, 0))
  let forme: 'wagon' | 'voiture'
  if (modele === 'tramtrain') {
    forme = 'voiture'
    // Caisse du milieu : basse, portes bleues, un soufflet à chaque bout.
    const verre = vitreSombre()
    const bleu = matiere(l.toit, 0.45)
    lumieres.push(verre)
    c.add(
      boite(28, 20, 44, matiere(couleur, 0.4), 0, 23, 0),
      boite(28.6, 4, 44.2, bleu, 0, 16, 0),
      boite(28.8, 15, 7, bleu, 0, 23.5, 0),
      boite(28.8, 7, 12, verre, 0, 27.5, -13),
      boite(28.8, 7, 12, verre, 0, 27.5, 13),
      boite(29, 7, 5, verre, 0, 27.5, 0),
      boite(14, 2, 34, sombre, 0, 34, 0),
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
  } else if (genre === 'voiture') {
    // Voiture de voyageurs : une rangée de fenêtres, un toit.
    forme = 'voiture'
    const verre = vitre()
    if (modele === 'grandeVitesse') verre.color.set('#35506e')
    lumieres.push(verre)
    c.add(
      boite(28, 24, 46, matiere(couleur, 0.45), 0, 25, 0),
      boite(28.8, 8, 38, verre, 0, 29, 0),
      boite(modele === 'grandeVitesse' ? 28.6 : 30, modele === 'grandeVitesse' ? 5 : 3, 46.4, matiere(l.toit, 0.45), 0, modele === 'grandeVitesse' ? 20 : 38.5, 0),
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
