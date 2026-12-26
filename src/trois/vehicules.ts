import * as THREE from 'three'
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

/** Le train rapide : nez profilé, blanc à bande bleue. */
function rapide(): Vehicule {
  const l = locomotive('rapide')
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

export function creerLocomotive(modele: ModeleLoco): Vehicule {
  const v = modele === 'vapeur' ? vapeur() : modele === 'diesel' ? diesel() : modele === 'rapide' ? rapide() : electrique()
  v.groupe.userData.genre = 'locomotive'
  return v
}

/** Wagon de marchandises ou voiture de voyageurs, aux couleurs de la locomotive qui le tire. */
export function creerWagon(modele: ModeleLoco, rang: number, genre: 'wagon' | 'voiture'): Vehicule {
  const l = locomotive(modele)
  const couleur = l.wagons[rang % 2]!
  const c = new THREE.Group()
  const sombre = matiere('#22302a')
  const lumieres: THREE.MeshStandardMaterial[] = []
  c.add(boite(28, 5, 48, sombre, 0, 10.5, 0))
  let forme: 'wagon' | 'voiture'
  if (genre === 'voiture') {
    // Voiture de voyageurs : une rangée de fenêtres, un toit.
    forme = 'voiture'
    const verre = vitre()
    if (modele === 'rapide') verre.color.set('#35506e')
    lumieres.push(verre)
    c.add(
      boite(28, 24, 46, matiere(couleur, 0.45), 0, 25, 0),
      boite(28.8, 8, 38, verre, 0, 29, 0),
      boite(modele === 'rapide' ? 28.6 : 30, modele === 'rapide' ? 5 : 3, 46.4, matiere(l.toit, 0.45), 0, modele === 'rapide' ? 20 : 38.5, 0),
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
