/**
 * Les formes d'« En relief » (three.js) reprises telles quelles par le moteur du jeu : leurs triangles sont
 * recopiés, réunis en quelques objets. Ainsi le jeu montre les mêmes choses, sans les redessiner à part.
 */
import * as THREE from 'three'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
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
  /**
   * Recopie un objet, à l'échelle `echelle` (1 : le millimètre du plan). `parTeinte` : une matière par couleur
   * au lieu de la couleur des sommets, pour les trains, que le jeu éclaircit à la nuit tombée.
   */
  ajouter: (objet: THREE.Object3D, echelle?: number, parTeinte?: boolean) => Part[]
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

  return {
    lots,
    ajouter(objet, echelle = 1, parTeinte = false) {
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
          const fixe = sorte === 'vitre' || sorte === 'lampe' || parTeinte
          // Avec la couleur des sommets, un objet déjà réuni porte plusieurs teintes : on les range une à une.
          const n = index ? index.count : position.count
          const retourne = matrice.determinant() < 0
          for (let i = 0; i < n; i += 3) {
            const trois = [0, 1, 2].map((j) => (index ? index.getX(i + j) : i + j))
            if (retourne) trois.reverse()
            const couleur = couleurs ? teinte.fromBufferAttribute(couleurs, trois[0]!).multiply(propre) : propre
            const nom = fixe ? `#${couleur.getHexString()}` : null
            const cle = `${sorte}/${o.castShadow}/${nom ?? ''}`
            let lot = lots.get(cle)
            if (!lot) lots.set(cle, (lot = { matiere: sorte, ombre: o.castShadow, teinte: nom, positions: [], normales: [], couleurs: [] }))
            if (!debuts.has(cle)) debuts.set(cle, lot.positions.length / 3)
            for (const s of trois) {
              sommet.fromBufferAttribute(position, s).applyMatrix4(matrice)
              // Le plan de three.js a ses y vers -z ; celui du jeu, vers +z.
              lot.positions.push(sommet.x * U * echelle, sommet.y * U * echelle, -sommet.z * U * echelle)
              if (normal) normale.fromBufferAttribute(normal, s).applyMatrix3(rotation).normalize()
              else normale.set(0, 1, 0)
              lot.normales.push(normale.x, normale.y, -normale.z)
              if (!fixe) lot.couleurs.push(couleur.r, couleur.g, couleur.b, 1)
            }
          }
        }
      })
      return [...debuts].map(([lot, de]) => ({ lot, de, a: lots.get(lot)!.positions.length / 3 }))
    },
  }
}

/** Les objets du jeu, un par lot. `train` : des matières à part, que la nuit éclaircit. */
export function mailler(scene: Scene, r: Recueil, prefixe: string, train = false): Map<string, Mesh> {
  const maillages = new Map<string, Mesh>()
  for (const [cle, lot] of r.lots) {
    const matiere =
      lot.matiere === 'lampe' ? peinture(scene, '#fff2c4', { genre: 'lampe' })
      : lot.matiere === 'vitre' ? peinture(scene, lot.teinte!, { genre: 'vitre', train })
      // La couleur est dans les sommets : la matière est blanche.
      : peinture(scene, lot.teinte ?? (lot.matiere === 'double' ? '#fefefe' : '#ffffff'), { genre: 'mat', train })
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
