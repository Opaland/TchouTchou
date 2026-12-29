import * as THREE from 'three'
import { VITRE } from '../babylon/atelier'
import { jouet, reperesDesJouets } from '../babylon/coffret'
import { reunir } from '../babylon/solides'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { placerCoffret } from '../domaine/coffret'
import type { Decor } from '../domaine/decor'
import { mailler } from './lots'

/** Les jouets en bois autour de la voie, dans la vue three.js. Rien ne bouge : tout est réuni en quelques objets, pour le téléphone. */
export interface Coffret {
  groupe: THREE.Group
  /** Un point par jouet, là où les parcours regardent ce qui est peint. */
  reperes: { niveau: string; point: THREE.Vector3 }[]
  definirNuit: (nuit: boolean) => void
}

export function creerCoffret(c: Circuit, cat: Catalogue, largeur: number, decor: readonly Decor[]): Coffret {
  const jouets = placerCoffret(c, cat, largeur, decor)
  const commune = new THREE.MeshStandardMaterial({ roughness: 0.75, vertexColors: true })
  const vitre = new THREE.MeshStandardMaterial({ color: VITRE.couleur, emissive: '#ffcf4a', emissiveIntensity: 0, roughness: VITRE.rugosite })
  const groupe = new THREE.Group()
  for (const lot of reunir(jouets.flatMap(jouet))) groupe.add(mailler(lot, lot.matiere ? vitre : commune))
  return {
    groupe,
    reperes: reperesDesJouets(jouets).map(({ niveau, point }) => ({ niveau, point: new THREE.Vector3(...point) })),
    definirNuit(nuit) {
      vitre.emissiveIntensity = nuit ? 1.6 : 0
      vitre.color.set(nuit ? '#ffe9a8' : VITRE.couleur)
    },
  }
}
