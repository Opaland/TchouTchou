/** Ce que three.js et Babylon dessinent, remis à plat : des triangles dans le repère de three.js, en millimètres, pour en prendre l'empreinte. */
import * as THREE from 'three'
import type { Vrac } from './empreinte'

/** Tout ce qu'un objet de three.js montre, à sa place, avec la teinte de chaque triangle. */
export function releverTrois(racine: THREE.Object3D): Vrac[] {
  racine.updateMatrixWorld(true)
  const lots: Vrac[] = []
  const [v, n, m, r, c, propre] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Matrix3(), new THREE.Color(), new THREE.Color()]
  racine.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const g = o.geometry as THREE.BufferGeometry
    const [p, nor, col, index] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('color'), g.getIndex()]
    const matiere = o.material as THREE.MeshStandardMaterial
    for (let k = 0; k < (o instanceof THREE.InstancedMesh ? o.count : 1); k++) {
      m.copy(o.matrixWorld)
      propre.set('#ffffff')
      if (o instanceof THREE.InstancedMesh) {
        m.multiply(new THREE.Matrix4().fromArray(o.instanceMatrix.array, k * 16))
        o.getColorAt(k, propre)
      }
      r.getNormalMatrix(m)
      const lot = { positions: [] as number[], normales: [] as number[], teintes: [] as string[], ombre: o.castShadow }
      for (let i = 0; i < (index ?? p).count; i++) {
        const s = index ? index.getX(i) : i
        lot.positions.push(...v.fromBufferAttribute(p, s).applyMatrix4(m).toArray())
        lot.normales.push(...n.fromBufferAttribute(nor, s).applyMatrix3(r).normalize().toArray())
        if (i % 3 > 0) continue
        if (matiere.vertexColors && col) c.fromBufferAttribute(col, s).multiply(matiere.color)
        else c.copy(matiere.color)
        lot.teintes.push(`#${c.multiply(propre).getHexString()}`)
      }
      lots.push(lot)
    }
  })
  return lots
}
