/**
 * Ce qui dépasse du rail : pièces particulières et appuis du pont. La vue « En relief » et le jeu
 * le construisent ici, pour montrer la même chose aux mêmes places.
 */
import * as THREE from 'three'
import { dejaPoses, enBiais, milieu, tracer, type Catalogue, type Circuit, type Pose } from '../domaine/circuit'
import type { Appui } from '../domaine/validation'
import { tunnelSousPont } from './appuis'
import { habitEnRelief } from './habits'

/** L'épaisseur d'un rail, en millimètres. */
export const EPAISSEUR = 12

/** Bande de section rectangulaire qui suit une suite de poses. */
export function bande(poses: Pose[], decalage: number, largeur: number, bas: number, haut: number): THREE.BufferGeometry {
  const sommets: number[] = []
  const indices: number[] = []
  poses.forEach((p, i) => {
    const cap = (p.cap * Math.PI) / 180
    const nx = -Math.sin(cap)
    const ny = Math.cos(cap)
    for (const cote of [-1, 1]) {
      const x = p.x + nx * (decalage + (cote * largeur) / 2)
      const y = p.y + ny * (decalage + (cote * largeur) / 2)
      sommets.push(x, p.z + bas, -y, x, p.z + haut, -y)
    }
    if (i > 0) {
      const a = (i - 1) * 4
      const b = i * 4
      // dessus, dessous, flanc droit, flanc gauche
      indices.push(a + 1, a + 3, b + 3, a + 1, b + 3, b + 1)
      indices.push(a, b + 2, a + 2, a, b, b + 2)
      indices.push(a, a + 1, b + 1, a, b + 1, b)
      indices.push(a + 2, b + 3, a + 3, a + 2, b + 2, b + 3)
    }
  })
  const fin = (poses.length - 1) * 4
  indices.push(0, 2, 3, 0, 3, 1, fin, fin + 3, fin + 2, fin, fin + 1, fin + 3)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(sommets, 3))
  // Les triangles ci-dessus tournaient vers l'intérieur : le rail était rendu à
  // l'envers, et son dessus restait dans sa propre ombre. On les retourne.
  for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2]!, indices[i + 1]!]
  g.setIndex(indices)
  // Faces à plat : avec des sommets partagés, le dessus du rail héritait d'une
  // normale de biais et sa teinte s'éloignait de celle de la légende.
  const aPlat = g.toNonIndexed()
  g.dispose()
  aPlat.computeVertexNormals()
  return aPlat
}

function boite(l: number, h: number, p: number, matiere: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), matiere)
  m.castShadow = true
  return m
}

export interface Ouvrage {
  /** Le nom de la pièce particulière, `pilier` ou `appui-tunnel`. */
  sorte: string
  x: number
  y: number
  objet: THREE.Object3D
}

/** `routes` : les passages à niveau posés à la main, qui habillent leur droite comme la pièce de la caisse. */
export function ouvrages(c: Circuit, cat: Catalogue, largeur: number, appuis: readonly Appui[], routes: readonly Pose[], bleuPilier: THREE.Material): Ouvrage[] {
  const { poses } = tracer(c, cat)
  const liste: Ouvrage[] = []
  const habiller = (piece: string, ou: Pose, croise = false) => {
    const type = cat.get(piece)
    if (!type?.habit) return
    const objet = habitEnRelief(type.habit, type.longueur ?? 0, largeur, EPAISSEUR, croise, ou.z <= 1)
    objet.position.set(ou.x, ou.z, -ou.y)
    objet.rotation.y = (ou.cap * Math.PI) / 180
    liste.push({ sorte: type.habit, x: ou.x, y: ou.y, objet })
  }
  const deja = dejaPoses(c.elements)
  c.elements.forEach((el, i) => !deja.has(i) && habiller(el.piece, milieu(poses[i]!, el, cat), enBiais(el)))
  for (const p of routes) habiller('passage-a-niveau', p)
  for (const p of appuis) {
    if (p.par === 'tunnel') {
      liste.push({ sorte: 'appui-tunnel', x: p.x, y: p.y, objet: tunnelSousPont(p, largeur) })
      continue
    }
    const objet = new THREE.Group()
    const pilier = boite(largeur + 8, p.z, 30, bleuPilier)
    pilier.position.y = p.z / 2
    const pied = boite(largeur + 16, 5, 38, bleuPilier)
    pied.position.y = 2.5
    objet.add(pilier, pied)
    // Une pile de piliers : un joint entre deux, pour les compter.
    for (let k = 1; k < p.etages; k++) {
      const joint = boite(largeur + 16, 5, 38, bleuPilier)
      joint.position.y = (p.z * k) / p.etages
      objet.add(joint)
    }
    objet.position.set(p.x, 0, -p.y)
    objet.rotation.y = (p.cap * Math.PI) / 180
    liste.push({ sorte: 'pilier', x: p.x, y: p.y, objet })
  }
  return liste
}
