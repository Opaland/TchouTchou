import * as THREE from 'three'
import { reunir } from '../babylon/solides'
import { opacite, surpriseEnPlace } from '../babylon/surprises'
import type { VueSurprises } from '../domaine/surprises'
import { mailler } from './lots'

/** Les surprises du paysage dans la vue three.js : construites quand elles viennent, défaites quand elles partent. */
export function montrerSurprises(groupe: THREE.Group): VueSurprises & { eclairer: (nuit: boolean) => void } {
  const matiere = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, transparent: true, opacity: 0 })
  let objets: THREE.Mesh[] = []
  let pleine = 1
  const retirer = () => {
    for (const o of objets) {
      groupe.remove(o)
      o.geometry.dispose()
    }
    objets = []
  }
  return {
    montrer(s) {
      retirer()
      pleine = opacite(s.genre)
      objets = reunir(surpriseEnPlace(s)).map((lot) => mailler(lot, matiere))
      for (const o of objets) {
        o.visible = false
        groupe.add(o)
      }
    },
    voiler(part) {
      matiere.opacity = part * pleine
      for (const o of objets) o.visible = part > 0
    },
    retirer,
    // La nuit, un peu de clarté : sans elle, on ne saurait pas ce que c'est.
    eclairer: (nuit) => void matiere.color.setScalar(nuit ? 1.8 : 1),
  }
}
