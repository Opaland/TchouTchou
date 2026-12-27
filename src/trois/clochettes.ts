import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Parcours } from '../domaine/conduite'
import { choisirClochettes, pointClochette, SILENCE, type Melodie } from '../domaine/melodie'

/** Une couleur par note. Ce n'est pas elle qui les distingue : la clochette grave est grosse, l'aiguë petite et haut perchée. */
export const TEINTES = ['#d6453d', '#ef8a2b', '#f2cf3b', '#58a94a', '#2f9fb3', '#3f63b8', '#8a55b5']
/** Du poteau à la cloche. */
const BRAS = 13
const DUREE = 0.9

export interface Clochettes {
  places: number[]
  definir: (melodie: Melodie | null) => void
  /** La clochette vient de tinter : elle se balance. */
  frapper: (place: number) => void
  /** Vues de loin, elles sont plus grosses ; la nuit, plus claires. */
  definirAspect: (deLoin: boolean, nuit: boolean) => void
  /** Où elles se tiennent, pour les parcours de test. */
  points: () => { x: number; y: number }[]
  avancer: (dt: number) => void
  visibles: () => number
}

/** Huit poteaux et leurs clochettes, en deux objets seulement. */
export function creerClochettes(monde: THREE.Group, parcours: Parcours, depart: number, decor: readonly { x: number; y: number; rayon: number }[], longueur: number, calme: boolean): Clochettes {
  const clochettes = choisirClochettes(parcours, depart, decor, longueur)
  const places = clochettes.map((c) => c.place)
  const n = places.length
  const profil = [[7.4, 0], [5.4, 3], [4.6, 7], [3, 9.6], [0, 10]].map(([x, y]) => new THREE.Vector2(x, y! - 10))
  const cloches = new THREE.InstancedMesh(new THREE.LatheGeometry(profil, 12), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide }), n)
  // Une potence d'un de haut, étirée à la hauteur de sa note : un poteau à l'écart du rail, un bras, et la cloche pend dessous.
  const potence = mergeGeometries([new THREE.BoxGeometry(2.6, 1, 2.6).translate(0, 0.5, BRAS), new THREE.BoxGeometry(2.6, 0.06, BRAS + 4).translate(0, 0.97, BRAS / 2 - 1)])
  const poteaux = new THREE.InstancedMesh(potence, new THREE.MeshStandardMaterial({ color: '#8a5a2b', roughness: 0.8 }), n)
  for (const m of [cloches, poteaux]) {
    m.castShadow = true
    m.visible = false
    // Les huit places s'étalent le long de la voie : la boîte de la première ne vaut pas pour toutes.
    m.frustumCulled = false
    m.name = 'clochettes'
    monde.add(m)
  }
  let notes: Melodie = places.map(() => SILENCE)
  let loin = true
  const reste = places.map(() => 0)
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p3 = new THREE.Vector3()
  const t3 = new THREE.Vector3()
  const poser = (i: number) => {
    const note = notes[i]!
    const { x, y, cap } = pointClochette(parcours, clochettes[i]!)
    // Le poteau est toujours du côté extérieur.
    const face = cap + (clochettes[i]!.cote === 'droite' ? 0 : Math.PI)
    const rail = parcours.position(places[i]!).z
    const vide = note === SILENCE
    // Du sol, même quand la voie est en l'air : un poteau ne flotte pas.
    const haut = rail + 34 + note * 3
    const taille = vide ? 0 : (1.5 - note * 0.1) * (loin ? 1.5 : 1)
    q.setFromEuler(e.set(0, face, 0))
    poteaux.setMatrixAt(i, m4.compose(p3.set(x, 0, -y), q, t3.set(vide ? 0 : 1, vide ? 0 : haut * 1.05, vide ? 0 : 1)))
    const elan = calme ? 0 : Math.sin((DUREE - reste[i]!) * 20) * 0.7 * (reste[i]! / DUREE)
    q.setFromEuler(e.set(0, face, elan, 'YXZ'))
    cloches.setMatrixAt(i, m4.compose(p3.set(x, haut, -y), q, t3.setScalar(taille)))
  }
  const toutPoser = () => {
    places.forEach((_, i) => poser(i))
    cloches.instanceMatrix.needsUpdate = poteaux.instanceMatrix.needsUpdate = true
  }
  return {
    places,
    definirAspect(deLoin, nuit) {
      // Les lumières baissent la nuit : sans cela, la rouge se confond avec le pré.
      cloches.material.color.setScalar(nuit ? 3 : 1)
      if (deLoin === loin) return
      loin = deLoin
      toutPoser()
    },
    points: () => clochettes.map((c) => pointClochette(parcours, c)),
    definir(melodie) {
      notes = melodie && n > 0 ? melodie : places.map(() => SILENCE)
      const visible = notes.some((x) => x !== SILENCE)
      cloches.visible = poteaux.visible = visible
      if (!visible) return
      toutPoser()
      places.forEach((_, i) => cloches.setColorAt(i, new THREE.Color(TEINTES[Math.max(0, notes[i]!)]!)))
      if (cloches.instanceColor) cloches.instanceColor.needsUpdate = true
    },
    frapper(place) {
      reste[place] = DUREE
    },
    avancer(dt) {
      if (!cloches.visible) return
      let bouge = false
      reste.forEach((r, i) => {
        if (r <= 0) return
        reste[i] = Math.max(0, r - dt)
        poser(i)
        bouge = true
      })
      if (bouge) cloches.instanceMatrix.needsUpdate = true
    },
    visibles: () => (cloches.visible ? notes.filter((x) => x !== SILENCE).length : 0),
  }
}
