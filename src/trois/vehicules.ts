import * as THREE from 'three'
import { construireLocomotive, construireWagon, placerBielle, type Forme } from '../babylon/vehicules'
import type { Lot } from '../babylon/solides'
import type { GenreVehicule } from '../domaine/materiel'
import type { ModeleLoco } from '../domaine/locomotives'

/**
 * Les véhicules du train pour la vue three.js. Leurs formes sont celles de `babylon/vehicules.ts`, les mêmes que dans
 * la nouvelle vue et dans le jeu : ici on ne fait que les confier à three.js. L'avant est vers +z.
 */
export interface Vehicule {
  groupe: THREE.Group
  /** La caisse seule : c'est elle qui penche et tangue, pas les roues. */
  caisse: THREE.Group
  roues: THREE.Object3D[]
  /** La barre qui relie les grandes roues (locomotive à vapeur). */
  bielle?: THREE.Object3D
  /** Roues et bielle à leur place quand le véhicule est à ce chemin du départ : chaque roue tourne selon sa taille. */
  rouler: (chemin: number) => void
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

export { reculsDeLaRame } from '../babylon/vehicules'

/** L'œil du conducteur dans le repère de la locomotive : au-dessus du capot, sous le tablier du pont. */
export const OEIL: Record<ModeleLoco, [number, number, number]> = {
  electrique: [0, 45, -2],
  // Penché à la fenêtre, assez dehors et assez haut pour que la chaudière ne barre pas la voie.
  vapeur: [19, 45, 2],
  // La diesel se conduit derrière son pare-brise en retrait : on voit son museau, comme de la vraie cabine.
  diesel: [0, 38, 4],
  grandeVitesse: [0, 45, -6],
  tramtrain: [0, 40, 2],
  regional: [0, 40, 10],
  marchandises: [0, 45, 10],
  autorail: [0, 44, 6],
}

/** Ce qu'un véhicule est, écrit sur l'objet au moment où sa forme est dessinée : les parcours le relisent là. */
export function genreDessine(v: Vehicule): string {
  return String(v.groupe.userData.genre ?? 'inconnu')
}

/** Un lot devient un objet : la peinture porte ses teintes dans ses sommets, une vitre ou un phare a sa matière. */
function mailler(lot: Lot, matiere: THREE.Material): THREE.Mesh {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(lot.positions, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(lot.normales, 3))
  if (!lot.matiere) {
    const teinte = new THREE.Color()
    const couleurs = new Float32Array(lot.positions.length)
    lot.teintes.forEach((t, i) => {
      teinte.set(t)
      for (let k = 0; k < 3; k++) teinte.toArray(couleurs, i * 9 + k * 3)
    })
    g.setAttribute('color', new THREE.BufferAttribute(couleurs, 3))
  }
  const m = new THREE.Mesh(g, matiere)
  m.castShadow = lot.ombre
  return m
}

const peinte = (rugosite: number) => new THREE.MeshStandardMaterial({ roughness: rugosite, vertexColors: true })

function monter(forme: Forme): Vehicule {
  const groupe = new THREE.Group()
  const caisse = new THREE.Group()
  const robe = peinte(0.45)
  const lumieres = new Map(
    forme.lumieres.map((l) => [l, new THREE.MeshStandardMaterial({ color: l.couleur, emissive: '#ffd75a', emissiveIntensity: l.sorte === 'phare' ? 0.15 : 0, roughness: l.rugosite })]),
  )
  for (const lot of forme.caisse) caisse.add(mailler(lot, lot.matiere ? lumieres.get(lot.matiere)! : robe))
  const bois = peinte(0.7)
  const tailles = new Map<Lot, THREE.Mesh>()
  const roues = forme.roues.map(({ x, z, rayon, forme: lot }) => {
    if (!tailles.has(lot)) tailles.set(lot, mailler(lot, bois))
    const roue = new THREE.Mesh(tailles.get(lot)!.geometry, bois)
    roue.position.set(x, rayon, z)
    return roue
  })
  groupe.add(caisse, ...roues)
  groupe.userData.genre = forme.genre
  const { empattement, cheminee, avant, arriere } = forme
  const barre = forme.bielle
  const bielle = barre && mailler(barre.forme, bois)
  if (bielle) groupe.add(bielle)
  const rouler = (chemin: number) => {
    for (const r of roues) r.rotation.x = chemin / r.position.y
    if (bielle) bielle.position.set(0, ...placerBielle(barre, chemin))
  }
  rouler(0)
  return { groupe, caisse, roues, bielle, rouler, empattement, lumieres: [...lumieres.values()], cheminee: cheminee && new THREE.Vector3(...cheminee), avant, arriere }
}

export const creerLocomotive = (modele: ModeleLoco): Vehicule => monter(construireLocomotive(modele))

export const creerWagon = (modele: ModeleLoco, rang: number, genre?: Exclude<GenreVehicule, 'locomotive'>): Vehicule => monter(construireWagon(modele, rang, genre))

/** Libère géométries et matériaux d'un véhicule retiré de la scène. */
export function liberer(objet: THREE.Object3D): void {
  objet.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
      o.geometry.dispose()
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose()
    }
  })
}
