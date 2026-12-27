import * as THREE from 'three'
import type { Appui } from '../domaine/validation'
import { HABITS } from '../vues/couleurs'

/** Longueur du passage, le long de la voie du dessous. */
const PASSAGE = 110
const PAROI = 8
/** Le toit s'arrête un peu sous le rail : les rampes redescendent dès le sommet, il les percerait. */
const JEU_SOUS_RAIL = 5

/**
 * Le tunnel du coffret sous un pont : deux joues de part et d'autre de la voie du dessous, et un
 * toit. Son passage suit `axe` : le train d'en bas roule entre les joues, sans rien traverser.
 */
export function tunnelSousPont(p: Pick<Appui, 'x' | 'y' | 'z' | 'axe'>, largeur: number): THREE.Group {
  const violet = new THREE.MeshStandardMaterial({ color: HABITS.tunnel.fond, roughness: 0.7 })
  const g = new THREE.Group()
  const haut = p.z - JEU_SOUS_RAIL
  const ecart = largeur / 2 + 14
  const bloc = (h: number, prof: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(PASSAGE, h, prof), violet)
    m.position.set(0, y, z)
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
  }
  for (const cote of [-1, 1]) bloc(haut, PAROI, haut / 2, cote * ecart)
  bloc(5, 2 * ecart + PAROI, haut - 2.5, 0)
  g.position.set(p.x, 0, -p.y)
  g.rotation.y = (p.axe * Math.PI) / 180
  return g
}
