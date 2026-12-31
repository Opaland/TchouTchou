import * as THREE from 'three'
import { construireHabit } from '../babylon/habits'
import type { Habit } from '../domaine/pieces'

const matieres = new Map<string, THREE.MeshStandardMaterial>()
/** Une matière par couleur, partagée : les morceaux de même teinte sont réunis ensuite. */
function mat(couleur: string): THREE.MeshStandardMaterial {
  let m = matieres.get(couleur)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.7, side: THREE.DoubleSide })
    matieres.set(couleur, m)
  }
  return m
}

/** Ce qui dépasse d'une pièce particulière, confié à three.js : les formes sont celles de `babylon/habits.ts`. */
export function habitEnRelief(habit: Habit, longueur: number, largeur: number, epaisseur: number, croise = false, auSol = false): THREE.Group {
  const g = new THREE.Group()
  for (const s of construireHabit(habit, longueur, largeur, epaisseur, croise, auSol)) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(s.positions, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(s.normales, 3))
    const m = new THREE.Mesh(geo, mat(s.matiere.couleur))
    m.castShadow = s.ombre
    // La plaque et son disque, à plat sous le rail, reçoivent les ombres : ils sont les seuls à ne pas en porter.
    m.receiveShadow = !s.ombre
    g.add(m)
  }
  return g
}
