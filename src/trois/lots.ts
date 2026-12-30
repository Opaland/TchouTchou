import * as THREE from 'three'
import type { Lot } from '../babylon/solides'

/** Un lot devient un objet de three.js : la peinture porte ses teintes dans ses sommets, le reste a sa matière. */
export function mailler(lot: Lot, matiere: THREE.Material): THREE.Mesh {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(lot.positions, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(lot.normales, 3))
  if (!lot.matiere) {
    const lues = new Map<string, THREE.Color>()
    const couleurs = new Float32Array(lot.positions.length)
    lot.teintes.forEach((t, i) => {
      let teinte = lues.get(t)
      if (!teinte) lues.set(t, (teinte = new THREE.Color(t)))
      for (let k = 0; k < 3; k++) teinte.toArray(couleurs, i * 9 + k * 3)
    })
    g.setAttribute('color', new THREE.BufferAttribute(couleurs, 3))
  }
  const m = new THREE.Mesh(g, matiere)
  m.castShadow = lot.ombre
  return m
}
