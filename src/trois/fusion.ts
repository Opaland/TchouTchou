import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface OptionsFusion {
  /** Les matières de cet ensemble ne diffèrent que par leur teinte : elles deviennent une seule matière, la teinte portée par les sommets. */
  peintes?: ReadonlySet<THREE.Material>
  /** La matière commune qui remplace les matières peintes. */
  commune?: THREE.Material
}

/**
 * Réunit tous les objets pleins d'un groupe en un objet par matière (et par
 * façon de porter l'ombre), dans le repère du groupe, et à sa place. Un téléphone dessine
 * dix gros objets bien plus vite que trois cents petits. Le groupe d'origine
 * n'est pas modifié ; ses géométries propres peuvent ensuite être libérées.
 */
export function fusionner(racine: THREE.Object3D, options: OptionsFusion = {}): THREE.Group {
  racine.updateMatrixWorld(true)
  const retour = racine.matrixWorld.clone().invert()
  const lots = new Map<string, { matiere: THREE.Material; porte: boolean; recoit: boolean; morceaux: THREE.BufferGeometry[] }>()
  const teinte = new THREE.Color()
  racine.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || Array.isArray(o.material)) return
    const origine = o.geometry as THREE.BufferGeometry
    const g = origine.index ? origine.toNonIndexed() : origine.clone()
    for (const nom of Object.keys(g.attributes)) if (nom !== 'position' && nom !== 'normal') g.deleteAttribute(nom)
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(retour, o.matrixWorld))
    const peinte = options.commune !== undefined && options.peintes?.has(o.material) === true
    if (options.commune) {
      // Tous les morceaux portent une teinte, pour pouvoir être réunis ; seuls les peints s'en servent.
      const n = g.getAttribute('position').count
      const couleurs = new Float32Array(n * 3)
      if (peinte) teinte.copy((o.material as THREE.MeshStandardMaterial).color)
      else teinte.setRGB(1, 1, 1)
      for (let i = 0; i < n; i++) teinte.toArray(couleurs, i * 3)
      g.setAttribute('color', new THREE.BufferAttribute(couleurs, 3))
    }
    const matiere = peinte ? options.commune! : o.material
    const cle = `${matiere.uuid}/${o.castShadow}/${o.receiveShadow}`
    let lot = lots.get(cle)
    if (!lot) {
      lot = { matiere, porte: o.castShadow, recoit: o.receiveShadow, morceaux: [] }
      lots.set(cle, lot)
    }
    lot.morceaux.push(g)
  })
  const groupe = new THREE.Group()
  // Le résultat prend la place du groupe d'origine : même position, même orientation.
  groupe.position.copy(racine.position)
  groupe.quaternion.copy(racine.quaternion)
  groupe.scale.copy(racine.scale)
  for (const lot of lots.values()) {
    const g = lot.morceaux.length === 1 ? lot.morceaux[0]! : mergeGeometries(lot.morceaux)
    if (lot.morceaux.length > 1) for (const m of lot.morceaux) m.dispose()
    if (lot.matiere !== options.commune) g.deleteAttribute('color')
    const objet = new THREE.Mesh(g, lot.matiere)
    objet.castShadow = lot.porte
    objet.receiveShadow = lot.recoit
    groupe.add(objet)
  }
  return groupe
}
