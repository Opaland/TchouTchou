import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { avancerPartiel, echantillonner, emprise, longueurElement, tracer, type Catalogue, type Circuit, type Pose } from '../domaine/circuit'
import { NIVEAUX, niveaux } from '../domaine/relief'

export type Vue = 'ensemble' | 'locomotive'

export interface Scene3D {
  definirVue: (v: Vue) => void
  definirMarche: (enMarche: boolean) => void
  detruire: () => void
}

const EPAISSEUR = 12

/** Du plan (x, y, hauteur z) vers three.js (y vers le haut). */
function versTrois(p: { x: number; y: number; z: number }, dessus = 0): THREE.Vector3 {
  return new THREE.Vector3(p.x, p.z + dessus, -p.y)
}

/** Bande de section rectangulaire qui suit une suite de poses. */
function bande(poses: Pose[], decalage: number, largeur: number, bas: number, haut: number): THREE.BufferGeometry {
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
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function boite(l: number, h: number, p: number, couleur: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.55 }))
  m.position.set(x, y, z)
  m.castShadow = true
  return m
}

function roues(longueur: number): THREE.Object3D[] {
  const mat = new THREE.MeshStandardMaterial({ color: '#22302a', roughness: 0.7 })
  const geo = new THREE.CylinderGeometry(7, 7, 5, 16)
  return [-1, 1].flatMap((cote) =>
    [-1, 1].map((bout) => {
      const r = new THREE.Mesh(geo, mat)
      r.rotation.z = Math.PI / 2
      r.position.set(cote * 15, 7, (bout * longueur) / 3.2)
      return r
    }),
  )
}

/** Véhicules construits l'avant vers +z, comme l'attend `lookAt`. */
function locomotive(): THREE.Group {
  const g = new THREE.Group()
  g.add(boite(28, 20, 56, '#d63a2f', 0, 18, 0), boite(28, 20, 22, '#1f5f4a', 0, 36, -17))
  const cheminee = new THREE.Mesh(new THREE.CylinderGeometry(5, 4, 16, 16), new THREE.MeshStandardMaterial({ color: '#22302a' }))
  cheminee.position.set(0, 36, 16)
  g.add(cheminee, ...roues(56))
  return g
}

function wagon(couleur: string): THREE.Group {
  const g = new THREE.Group()
  g.add(boite(28, 18, 46, couleur, 0, 17, 0), ...roues(46))
  return g
}

export function webglDisponible(): boolean {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch {
    return false
  }
}

export function creerScene(toile: HTMLCanvasElement, circuit: Circuit, cat: Catalogue, largeur: number): Scene3D {
  const rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true })
  rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  rendu.shadowMap.enabled = true
  rendu.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#cfe8f4')
  scene.fog = new THREE.Fog('#cfe8f4', 4000, 14000)

  const e = emprise(circuit, cat, largeur)
  const centre = new THREE.Vector3((e.minX + e.maxX) / 2, 0, -(e.minY + e.maxY) / 2)
  const taille = Math.max(e.largeur, e.profondeur, 400)

  scene.add(new THREE.HemisphereLight('#ffffff', '#3d7a5e', 1.5))
  const soleil = new THREE.DirectionalLight('#fff4dd', 2.2)
  soleil.position.set(centre.x - taille * 0.6, taille * 1.3, centre.z + taille * 0.7)
  soleil.target.position.copy(centre)
  soleil.castShadow = true
  soleil.shadow.mapSize.set(2048, 2048)
  const portee = taille * 0.9
  Object.assign(soleil.shadow.camera, { left: -portee, right: portee, top: portee, bottom: -portee, near: 10, far: taille * 4 })
  scene.add(soleil, soleil.target)

  // Le tapis de jeu.
  const tapis = new THREE.Mesh(
    new THREE.CircleGeometry(taille * 4, 64),
    new THREE.MeshStandardMaterial({ color: '#3f9a6f', roughness: 1 }),
  )
  tapis.rotation.x = -Math.PI / 2
  tapis.position.set(centre.x, -0.5, centre.z)
  tapis.receiveShadow = true
  scene.add(tapis)

  // Les rails, colorés selon leur hauteur.
  const { poses } = tracer(circuit, cat)
  const niv = niveaux(circuit, cat)
  const rainure = new THREE.MeshStandardMaterial({ color: '#7a5a2a', roughness: 0.9 })
  const matieres = new Map(
    Object.entries(NIVEAUX).map(([k, v]) => [k, new THREE.MeshStandardMaterial({ color: v.couleur, roughness: 0.7 })]),
  )
  circuit.elements.forEach((el, i) => {
    const pas = Math.max(2, Math.ceil(longueurElement(el, cat) / 14))
    const suite: Pose[] = []
    for (let k = 0; k <= pas; k++) suite.push(avancerPartiel(poses[i]!, el, cat, 0.006 + (0.988 * k) / pas))
    const rail = new THREE.Mesh(bande(suite, 0, largeur, 0, EPAISSEUR), matieres.get(niv[i]!))
    rail.castShadow = true
    rail.receiveShadow = true
    scene.add(rail)
    for (const cote of [-1, 1]) {
      scene.add(new THREE.Mesh(bande(suite, cote * largeur * 0.25, largeur * 0.14, EPAISSEUR, EPAISSEUR + 0.6), rainure))
    }
  })
  // Les piliers sous chaque jonction en hauteur.
  poses.forEach((p) => {
    if (p.z <= 1) return
    const pilier = boite(largeur + 8, p.z, 30, '#2a5fb0')
    pilier.position.copy(versTrois({ ...p, z: p.z / 2 }))
    pilier.rotation.y = (p.cap * Math.PI) / 180
    scene.add(pilier)
  })

  // Le chemin du train : points réguliers le long de la voie.
  const chemin = echantillonner(circuit, cat, 6).map((p) => versTrois(p, EPAISSEUR))
  const cumul: number[] = [0]
  for (let i = 1; i <= chemin.length; i++) {
    cumul.push(cumul[i - 1]! + chemin[i - 1]!.distanceTo(chemin[i % chemin.length]!))
  }
  const total = cumul[chemin.length] ?? 1
  const surChemin = (distance: number, cible: THREE.Vector3): THREE.Vector3 => {
    const s = ((distance % total) + total) % total
    let bas = 0
    let haut = chemin.length
    while (haut - bas > 1) {
      const milieu = (bas + haut) >> 1
      if (cumul[milieu]! <= s) bas = milieu
      else haut = milieu
    }
    const a = chemin[bas]!
    const b = chemin[(bas + 1) % chemin.length]!
    const segment = cumul[bas + 1]! - cumul[bas]!
    return cible.copy(a).lerp(b, segment > 0 ? (s - cumul[bas]!) / segment : 0)
  }

  const train = [locomotive(), wagon('#2a5fb0'), wagon('#f2b632')]
  train.forEach((v) => scene.add(v))

  const camera = new THREE.PerspectiveCamera(50, 1, 5, 30000)
  camera.position.set(centre.x + taille * 0.15, taille * 0.95, centre.z + taille * 1.15)
  const orbite = new OrbitControls(camera, toile)
  orbite.target.copy(centre)
  orbite.maxPolarAngle = Math.PI / 2 - 0.05
  orbite.minDistance = 150
  orbite.maxDistance = taille * 4
  orbite.enableDamping = true
  orbite.update()

  let vue: Vue = 'ensemble'
  let enMarche = true
  let distance = 0
  let dernier = performance.now()
  let image = 0
  const devant = new THREE.Vector3()
  const ici = new THREE.Vector3()
  const memoire = { position: camera.position.clone(), cible: centre.clone() }

  const placer = () => {
    train.forEach((v, i) => {
      const d = distance - i * 64
      surChemin(d, v.position)
      v.lookAt(surChemin(d + 12, devant))
    })
    if (vue === 'locomotive') {
      // L'œil du conducteur, juste devant la cheminée.
      surChemin(distance + 32, ici)
      camera.position.set(ici.x, ici.y + 36, ici.z)
      surChemin(distance + 300, devant)
      camera.lookAt(devant.x, devant.y + 24, devant.z)
    }
  }

  const ajusterTaille = () => {
    const l = toile.clientWidth
    const h = toile.clientHeight
    if (l === 0 || h === 0) return
    rendu.setSize(l, h, false)
    camera.aspect = l / h
    camera.updateProjectionMatrix()
  }
  const observateur = new ResizeObserver(ajusterTaille)
  observateur.observe(toile)
  ajusterTaille()

  const boucle = (maintenant: number) => {
    const dt = Math.min(0.1, (maintenant - dernier) / 1000)
    dernier = maintenant
    if (enMarche) distance += dt * 260
    placer()
    if (vue === 'ensemble') orbite.update()
    rendu.render(scene, camera)
    image = requestAnimationFrame(boucle)
  }
  image = requestAnimationFrame(boucle)

  return {
    definirVue(v) {
      if (v === vue) return
      if (v === 'locomotive') {
        memoire.position.copy(camera.position)
        memoire.cible.copy(orbite.target)
        camera.fov = 68
      } else {
        camera.position.copy(memoire.position)
        orbite.target.copy(memoire.cible)
        camera.fov = 50
      }
      camera.updateProjectionMatrix()
      orbite.enabled = v === 'ensemble'
      vue = v
    },
    definirMarche(m) {
      enMarche = m
    },
    detruire() {
      cancelAnimationFrame(image)
      observateur.disconnect()
      orbite.dispose()
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose()
        }
      })
      rendu.dispose()
    },
  }
}
