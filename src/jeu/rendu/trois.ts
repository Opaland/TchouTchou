/**
 * Les formes d'« En relief » (three.js) reprises telles quelles par le moteur du jeu : leurs triangles sont
 * recopiés, réunis en quelques objets. Ainsi le jeu montre les mêmes choses, sans les redessiner à part.
 */
import * as THREE from 'three'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import type { Solide } from '../../babylon/solides'
import { peinture } from './outils'

/** Des triangles à réunir : une seule matière, avec ou sans ombre portée. */
interface Lot {
  matiere: 'peint' | 'double' | 'vitre' | 'lampe'
  ombre: boolean
  /** La teinte, quand la matière la porte ; `null` : elle est dans les sommets. */
  teinte: string | null
  positions: number[]
  normales: number[]
  couleurs: number[]
}

/** La part d'un lot qui revient à une chose : les rangs de ses sommets. */
export interface Part {
  lot: string
  de: number
  a: number
}

export interface Recueil {
  lots: Map<string, Lot>
  /** Recopie un objet du plan. */
  ajouter: (objet: THREE.Object3D) => Part[]
  /** Des formes communes (`babylon/solides.ts`), déjà à leur place : rien à convertir que leur teinte et leur échelle. */
  poser: (solides: readonly Solide[]) => Part[]
}

/** Un centimètre de la scène vaut dix millimètres. */
const U = 0.1

export function recueil(): Recueil {
  const lots = new Map<string, Lot>()
  const sommet = new THREE.Vector3()
  const normale = new THREE.Vector3()
  const matrice = new THREE.Matrix4()
  const instance = new THREE.Matrix4()
  const rotation = new THREE.Matrix3()
  const teinte = new THREE.Color()
  const propre = new THREE.Color()
  const lotDe = (matiere: Lot['matiere'], ombre: boolean, nom: string | null, debuts: Map<string, number>): Lot => {
    const cle = `${matiere}/${ombre}/${nom ?? ''}`
    let lot = lots.get(cle)
    if (!lot) lots.set(cle, (lot = { matiere, ombre, teinte: nom, positions: [], normales: [], couleurs: [] }))
    if (!debuts.has(cle)) debuts.set(cle, lot.positions.length / 3)
    return lot
  }
  const parts = (debuts: Map<string, number>): Part[] => [...debuts].map(([lot, de]) => ({ lot, de, a: lots.get(lot)!.positions.length / 3 }))

  return {
    lots,
    poser(solides) {
      const debuts = new Map<string, number>()
      for (const { positions: p, normales: n, matiere, ombre } of solides) {
        const vitre = matiere.sorte === 'vitre'
        const lot = lotDe(vitre ? 'vitre' : 'peint', ombre, vitre ? matiere.couleur : null, debuts)
        const { r, g, b } = teinte.set(matiere.couleur)
        for (let i = 0; i < p.length; i += 3) {
          lot.positions.push(p[i]! * U, p[i + 1]! * U, -p[i + 2]! * U)
          lot.normales.push(n[i]!, n[i + 1]!, -n[i + 2]!)
          if (!vitre) lot.couleurs.push(r, g, b, 1)
        }
      }
      return parts(debuts)
    },
    ajouter(objet) {
      objet.updateMatrixWorld(true)
      const debuts = new Map<string, number>()
      objet.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || !o.visible) return
        const m = o.material as THREE.MeshStandardMaterial
        const geo = o.geometry as THREE.BufferGeometry
        const position = geo.getAttribute('position')
        const normal = geo.getAttribute('normal')
        const couleurs = m.vertexColors ? geo.getAttribute('color') : undefined
        const index = geo.getIndex()
        const lumiere = Boolean(m.emissive && m.emissive.getHex() !== 0)
        const sorte = lumiere ? (m.emissiveIntensity > 0.1 ? 'lampe' : 'vitre') : m.side === THREE.DoubleSide ? 'double' : 'peint'
        const fois = o instanceof THREE.InstancedMesh ? o.count : 1
        for (let k = 0; k < fois; k++) {
          matrice.copy(o.matrixWorld)
          propre.copy(m.color)
          if (o instanceof THREE.InstancedMesh) {
            o.getMatrixAt(k, instance)
            matrice.multiply(instance)
            if (o.instanceColor) {
              o.getColorAt(k, teinte)
              propre.multiply(teinte)
            }
          }
          rotation.getNormalMatrix(matrice)
          const fixe = sorte === 'vitre' || sorte === 'lampe'
          // Avec la couleur des sommets, un objet déjà réuni porte plusieurs teintes : on les range une à une.
          const n = index ? index.count : position.count
          const retourne = matrice.determinant() < 0
          for (let i = 0; i < n; i += 3) {
            const trois = [0, 1, 2].map((j) => (index ? index.getX(i + j) : i + j))
            if (retourne) trois.reverse()
            const couleur = couleurs ? teinte.fromBufferAttribute(couleurs, trois[0]!).multiply(propre) : propre
            const nom = fixe ? `#${couleur.getHexString()}` : null
            const lot = lotDe(sorte, o.castShadow, nom, debuts)
            for (const s of trois) {
              sommet.fromBufferAttribute(position, s).applyMatrix4(matrice)
              // Le plan de three.js a ses y vers -z ; celui du jeu, vers +z.
              lot.positions.push(sommet.x * U, sommet.y * U, -sommet.z * U)
              if (normal) normale.fromBufferAttribute(normal, s).applyMatrix3(rotation).normalize()
              else normale.set(0, 1, 0)
              lot.normales.push(normale.x, normale.y, -normale.z)
              if (!fixe) lot.couleurs.push(couleur.r, couleur.g, couleur.b, 1)
            }
          }
        }
      })
      return parts(debuts)
    },
  }
}

/** Les objets du jeu, un par lot. */
export function mailler(scene: Scene, r: Recueil, prefixe: string): Map<string, Mesh> {
  const maillages = new Map<string, Mesh>()
  for (const [cle, lot] of r.lots) {
    const matiere =
      lot.matiere === 'lampe' ? peinture(scene, '#fff2c4', { genre: 'lampe' })
      : lot.matiere === 'vitre' ? peinture(scene, lot.teinte!, { genre: 'vitre' })
      // La couleur est dans les sommets : la matière est blanche.
      : peinture(scene, lot.teinte ?? (lot.matiere === 'double' ? '#fefefe' : '#ffffff'), { genre: 'mat' })
    if (lot.matiere === 'double') {
      matiere.backFaceCulling = false
      matiere.twoSidedLighting = true
    }
    const mesh = new Mesh(`${prefixe}-${matiere.name}`, scene)
    const data = new VertexData()
    data.positions = lot.positions
    data.normals = lot.normales
    data.indices = Array.from({ length: lot.positions.length / 3 }, (_, i) => i)
    if (lot.couleurs.length > 0) data.colors = lot.couleurs
    data.applyToMesh(mesh)
    mesh.material = matiere
    mesh.receiveShadows = true
    mesh.isPickable = false
    mesh.metadata = { ombre: lot.ombre }
    maillages.set(cle, mesh)
  }
  return maillages
}
