/**
 * La table de jeu en Babylon.js : elle montre une partie et dit ce que le doigt a touché. Les règles sont
 * dans `domaine/` ; ici on ne fait que dessiner.
 */
import { Engine } from '@babylonjs/core/Engines/engine'
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture'
import '@babylonjs/core/Culling/ray'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import '@babylonjs/core/Particles/particleSystemComponent'
import { Scene } from '@babylonjs/core/scene'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import '@babylonjs/core/Cameras/Inputs/arcRotateCameraPointersInput'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import { aiguillages, poseSur, type Aiguillage } from '../domaine/reseau'
import { aiguillageBloque, type Partie, type Voyageur } from '../domaine/partie'
import { endroit, LONGUEURS, longueurDe, poseDuTrain } from '../domaine/trains'
import type { Catalogue } from '../../domaine/circuit'
import { echelleRepere, placeAiguillage, placeGares } from '../domaine/places'
import { bornes, ciel, paysage, quai, sol, type Quai } from './decor'
import { auSol, marquerRepere, peinture, rouleau, tourner, U, type Repere } from './outils'
import { bonhomme, vehicule, type Objet } from './vehicules'
import { matiereBois, piliers, rail } from './voie'

export type Vue = 'table' | 'suivre' | 'cabine'
export const VUES: Vue[] = ['table', 'suivre', 'cabine']

export interface OptionsScene {
  /** Mouvements réduits : ni fumée, ni nuages qui passent. */
  calme?: boolean
  /** `false` : la fumée a été arrêtée dans « Au calme ». */
  fumee?: boolean
  /** Appelée à chaque image, avec le temps écoulé en secondes. */
  image: (dt: number) => void
  aiguillage: (id: string) => void
}

export interface SceneJeu {
  definirVue: (v: Vue) => void
  choisir: (rame: string) => void
  detruire: () => void
  /** Pour les tests : où est à l'écran le bouton d'un aiguillage, et ce que la caméra regarde. */
  sonde: () => { images: number; fumees: number; vue: Vue; aiguillages: Record<string, { x: number; y: number }>; trains: Record<string, { x: number; y: number }>; reperes: Array<{ nom: string; part: number }> }
}

interface Marque {
  aiguillage: Aiguillage
  bouton: Mesh
  lumiere: Mesh[]
}

const CIEL = new Color4(0.73, 0.87, 0.97, 1)

export function webglDisponible(): boolean {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch {
    return false
  }
}

function numero(scene: Scene, n: number | string): StandardMaterial {
  const texture = new DynamicTexture(`numero-${n}`, 128, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  ctx.clearRect(0, 0, 128, 128)
  ctx.fillStyle = '#ffd54a'
  ctx.beginPath()
  ctx.arc(64, 64, 58, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 10
  ctx.strokeStyle = '#1f5f4a'
  ctx.stroke()
  ctx.fillStyle = '#17251f'
  ctx.font = 'bold 76px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(n), 64, 68)
  texture.update()
  texture.hasAlpha = true
  const m = new StandardMaterial(`numero-${n}`, scene)
  m.emissiveTexture = texture
  m.opacityTexture = texture
  m.disableLighting = true
  m.backFaceCulling = false
  return m
}

export function creerSceneJeu(toile: HTMLCanvasElement, partie: () => Partie, cat: Catalogue, o: OptionsScene): SceneJeu {
  const moteur = new Engine(toile, true, { stencil: false, preserveDrawingBuffer: false })
  moteur.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2))
  const scene = new Scene(moteur)
  scene.clearColor = CIEL
  scene.ambientColor = new Color3(0.3, 0.3, 0.3)

  const dome = new HemisphericLight('ciel', new Vector3(0.2, 1, 0.1), scene)
  dome.intensity = 0.72
  dome.groundColor = new Color3(0.42, 0.36, 0.28)
  const soleil = new DirectionalLight('soleil', new Vector3(-0.45, -0.8, 0.35), scene)
  soleil.position = new Vector3(120, 220, -100)
  soleil.intensity = 0.75
  soleil.diffuse = new Color3(1, 0.93, 0.8)
  const ombres = new ShadowGenerator(1024, soleil)
  ombres.useBlurExponentialShadowMap = true
  ombres.blurKernel = 12
  ombres.darkness = 0.45

  const debut = partie()
  const b = bornes(debut.reseau)
  sol(scene, b)
  const nuages = ciel(scene, b)

  const bois = matiereBois(scene)
  for (const seg of debut.reseau.segments.values()) {
    ombres.addShadowCaster(rail(scene, seg, cat, bois))
    piliers(scene, seg).forEach((m) => ombres.addShadowCaster(m))
  }

  const places = placeGares(debut.reseau, debut.niveau.gares)
  const quais = new Map<string, Quai>(debut.niveau.gares.map((g) => [g.id, quai(scene, g, places.get(g.id)!)]))
  paysage(scene, debut.reseau, b, [...quais.values()].map((q) => q.centre))
  scene.meshes.forEach((m) => {
    if (m.name !== 'sol' && m.name !== 'bord' && !m.name.startsWith('rail-') && m.parent !== nuages) ombres.addShadowCaster(m)
  })

  // Les aiguillages : un gros bouton rond à toucher, et la voie ouverte qui s'allume.
  const marques: Marque[] = aiguillages(debut.reseau).map((a, i) => {
    const bouton = rouleau(scene, '#fbf1d8', 7.5, 0.8, { pans: 28 })
    // À côté de la voie, pour ne pas disparaître sous un train.
    const p = placeAiguillage(debut.reseau, a)
    bouton.position.copyFrom(auSol(p.x, p.y, p.z))
    bouton.position.y += 0.5
    marquerRepere(bouton, 7.5, 0.1)
    // Le numéro, le même que sur le bouton du bas.
    const etiquette = MeshBuilder.CreatePlane('numero', { size: 6 }, scene)
    etiquette.parent = bouton
    etiquette.position.y = 3.6
    etiquette.billboardMode = 7
    etiquette.material = numero(scene, i + 1)
    const anneau = MeshBuilder.CreateTorus('anneau', { diameter: 7.5, thickness: 0.9, tessellation: 28 }, scene)
    anneau.parent = bouton
    anneau.position.y = 0.45
    anneau.material = peinture(scene, '#1f5f4a', 0.4)
    const lumiere = a.voies.map((v) => {
      const seg = debut.reseau.segments.get(v.segment)!
      const long = Math.min(90, seg.longueur / 2)
      const [de, fin] = v.bout === 'debut' ? [0, long] : [seg.longueur - long, seg.longueur]
      const m = rail(scene, seg, cat, bois, de, fin, 0.6, '#ffd54a')
      m.name = `voie-ouverte-${a.id}`
      m.isPickable = false
      return m
    })
    return { aiguillage: a, bouton, lumiere }
  })

  // Les trains : un objet par véhicule, retrouvé par sa rame et son genre même après un changement de sens.
  const objets = new Map<string, Objet[]>()
  const passagers = new Map<string, string>()
  const fumees = new Map<string, ParticleSystem>()
  const texture = new DynamicTexture('bouffee', 64, scene, true)
  const ctx = texture.getContext()
  const degrade = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
  degrade.addColorStop(0, 'rgba(255,255,255,0.9)')
  degrade.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = degrade as unknown as string
  ctx.fillRect(0, 0, 64, 64)
  texture.update()
  texture.hasAlpha = true

  const nouvelleRame = (id: string, couleur: string, vehicules: string[]) => {
    const liste = vehicules.map((g) => vehicule(scene, g as 'locomotive' | 'wagon', couleur))
    liste.forEach((x) => x.racine.getChildMeshes().forEach((m) => ombres.addShadowCaster(m)))
    objets.set(id, liste)
    const loco = liste.find((x) => x.cheminee)
    if (loco && !o.calme && o.fumee !== false) {
      const f = new ParticleSystem(`fumee-${id}`, 80, scene)
      f.particleTexture = texture
      f.emitter = loco.cheminee as unknown as Mesh
      f.minEmitBox = new Vector3(-0.3, 0, -0.3)
      f.maxEmitBox = new Vector3(0.3, 0, 0.3)
      f.direction1 = new Vector3(-1, 7, -1)
      f.direction2 = new Vector3(1, 9, 1)
      f.color1 = new Color4(1, 1, 1, 0.8)
      f.color2 = new Color4(0.9, 0.92, 0.95, 0.6)
      f.colorDead = new Color4(1, 1, 1, 0)
      f.minSize = 0.8
      f.maxSize = 2.2
      f.minLifeTime = 0.6
      f.maxLifeTime = 1.4
      f.blendMode = ParticleSystem.BLENDMODE_STANDARD
      f.emitRate = 0
      f.start()
      fumees.set(id, f)
    }
  }

  const effacerRame = (id: string) => {
    fumees.get(id)?.dispose(false)
    fumees.delete(id)
    objets.get(id)?.forEach((x) => x.racine.dispose(false, false))
    objets.delete(id)
  }

  // À plusieurs trains, chacun porte sa lettre, la même que sur son bouton : la couleur ne dit jamais tout.
  const lettres = new Map<string, Mesh>()
  const meneurs = debut.rames.filter((r) => r.pilote === 'joueur')
  if (meneurs.length > 1) {
    meneurs.forEach((r, i) => {
      const lettre = MeshBuilder.CreatePlane(`lettre-${r.id}`, { size: 5.5 }, scene)
      lettre.billboardMode = 7
      lettre.material = numero(scene, 'AB'[i]!)
      lettre.isPickable = false
      marquerRepere(lettre, 5.5, 0.08)
      lettres.set(r.id, lettre)
    })
  }
  let repere: TransformNode | null = null
  const choisi = () => {
    const p = partie()
    return p.rames.find((r) => r.id === rameChoisie) ?? p.rames.find((r) => r.pilote === 'joueur')!
  }
  let rameChoisie = ''

  let vue: Vue = 'table'
  const camera = new ArcRotateCamera('camera', -Math.PI / 2, 0.82, 200, new Vector3(b.cx, 0, b.cz), scene)
  camera.fov = 0.7
  camera.lowerBetaLimit = 0.15
  camera.upperBetaLimit = 1.05
  camera.lowerRadiusLimit = 40
  camera.panningSensibility = 0
  camera.minZ = 1
  // Les flèches conduisent le train : elles ne doivent pas, en plus, faire tourner la table.
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
  camera.maxZ = 2500

  /** La distance qui fait tenir tout le réseau, quel que soit le format de l'écran. */
  const cadrer = () => {
    const ratio = moteur.getRenderWidth() / Math.max(1, moteur.getRenderHeight())
    const demi = Math.tan(camera.fov / 2)
    const enLargeur = (b.largeur / 2 + 12) / (demi * ratio)
    const enHauteur = (b.profondeur / 2 + 12) / demi
    camera.upperRadiusLimit = Math.max(enLargeur, enHauteur) * 2
    return Math.max(enLargeur, enHauteur * 0.95)
  }
  // Debout, le réseau le plus long se met dans la hauteur.
  const orienter = () => {
    const haut = moteur.getRenderHeight() > moteur.getRenderWidth() && b.largeur > b.profondeur
    camera.alpha = haut ? Math.PI : -Math.PI / 2
    const ratio = moteur.getRenderWidth() / Math.max(1, moteur.getRenderHeight())
    const demi = Math.tan(camera.fov / 2)
    camera.radius = haut ? Math.max((b.profondeur / 2 + 14) / (demi * ratio), (b.largeur / 2 + 14) / demi) : cadrer()
    cadrer()
    camera.upperRadiusLimit = camera.radius * 1.8
    camera.beta = 0.72
    camera.setTarget(new Vector3(b.cx, 0, b.cz))
  }

  const definirVue = (v: Vue) => {
    vue = v
    camera.detachControl()
    if (v === 'table') {
      camera.fov = 0.7
      camera.lowerRadiusLimit = 40
      camera.lowerBetaLimit = 0.15
      camera.upperBetaLimit = 1.05
      orienter()
      camera.attachControl(toile, true)
      return
    }
    camera.lowerRadiusLimit = camera.upperRadiusLimit = null
    camera.lowerBetaLimit = camera.upperBetaLimit = null
    camera.fov = v === 'cabine' ? 1.15 : 0.85
    camera.setTarget(camera.target.clone())
  }

  const suivre = (dt: number) => {
    if (vue === 'table') return
    const p = partie()
    const r = choisi()
    const loco = r.vehicules.indexOf('locomotive')
    const recul = r.vehicules.slice(0, loco).reduce((s, g) => s + LONGUEURS[g], 0)
    if (vue === 'cabine') {
      // Les yeux au-dessus de la cabine, le regard loin devant sur la voie.
      const moi = poseDuTrain(p.reseau, r, Math.max(0, recul - 4))
      const devant = poseDuTrain(p.reseau, r, Math.max(0, recul - 40))
      const c = (devant.cap * Math.PI) / 180
      camera.setPosition(auSol(moi.x - 12 * Math.cos(c), moi.y - 12 * Math.sin(c), moi.z + 135))
      camera.setTarget(auSol(devant.x + 220 * Math.cos(c), devant.y + 220 * Math.sin(c), devant.z + 115))
      return
    }
    const moi = poseDuTrain(p.reseau, r, recul + 60)
    const c = (moi.cap * Math.PI) / 180
    const cible = auSol(moi.x, moi.y, moi.z + 40)
    const oeil = auSol(moi.x - 330 * Math.cos(c), moi.y - 330 * Math.sin(c), moi.z + 260)
    const lisse = o.calme ? 1 : Math.min(1, dt * 3)
    const pos = Vector3.Lerp(camera.position, oeil, lisse)
    const vise = Vector3.Lerp(camera.target, cible, lisse)
    camera.setTarget(vise)
    camera.setPosition(pos)
  }

  /** La profondeur d'un point devant l'œil : c'est elle qui fait sa taille à l'écran. */
  const profondeur = (point: Vector3) => Vector3.Dot(point.subtract(camera.position), camera.target.subtract(camera.position).normalize())
  const reperes = () => scene.meshes.flatMap((m) => {
    const r = (m.metadata as { repere?: Repere } | null)?.repere
    return r ? [{ m, r, loin: profondeur(m.getAbsolutePosition()) }] : []
  })
  // En suivant le train ou depuis la cabine, on passe tout près des panneaux : ils cessent alors de grossir.
  const retenir = () => {
    for (const { m, r, loin } of reperes()) {
      // Un bonhomme est agrandi par son parent : la largeur vue est celle-là.
      const parent = m.parent instanceof TransformNode ? m.parent.absoluteScaling.x : 1
      m.scaling.setAll(vue === 'table' ? 1 : echelleRepere(r.taille * parent, loin, camera.fov, r.part))
    }
  }

  const dessinerPassagers = (cle: string, racine: TransformNode, liste: Voyageur[], places: (i: number) => [number, number]) => {
    const marque = liste.map((v) => v.id).join()
    if (passagers.get(cle) === marque) return
    passagers.set(cle, marque)
    racine.getChildren().forEach((x) => (x as TransformNode).dispose(false, false))
    const p = partie()
    liste.forEach((v, i) => {
      const g = p.niveau.gares.find((x) => x.id === v.vers)!
      const bonne = bonhomme(scene, g.couleur, g.forme, racine)
      const [x, z] = places(i)
      bonne.position.set(x, 0, z)
      bonne.scaling.setAll(1.45)
    })
  }

  const animer = (dt: number) => {
    const p = partie()
    for (const id of [...objets.keys()]) {
      const r = p.rames.find((x) => x.id === id)
      if (!r || r.vehicules.length !== objets.get(id)!.length) effacerRame(id)
    }
    for (const r of p.rames) {
      if (!objets.has(r.id)) {
        nouvelleRame(r.id, r.couleur, r.vehicules)
        for (const k of [...passagers.keys()]) if (k.startsWith(`${r.id}#`)) passagers.delete(k)
      }
      const liste = objets.get(r.id)!
      // Les véhicules, du nez à la queue ; la locomotive garde l'avant tourné du côté où elle tire.
      const restes = [...liste]
      let recul = 0
      let assis = 0
      const locoDevant = r.vehicules[0] === 'locomotive' || !r.vehicules.includes('locomotive')
      r.vehicules.forEach((genre, i) => {
        const long = LONGUEURS[genre]
        const k = restes.findIndex((x) => x.racine.name === genre)
        const objet = restes.splice(k, 1)[0]!
        const a = poseDuTrain(p.reseau, r, recul + long * 0.22)
        const z = poseDuTrain(p.reseau, r, recul + long * 0.78)
        const centre = poseSur(p.reseau.segments.get(endroit(p.reseau, r, recul + long / 2).seg)!, endroit(p.reseau, r, recul + long / 2).s)
        objet.racine.position.copyFrom(auSol((a.x + z.x) / 2, (a.y + z.y) / 2, centre.z + 8))
        const cap = Math.atan2(a.y - z.y, a.x - z.x)
        objet.racine.rotation.set(0, tourner((cap * 180) / Math.PI) + (locoDevant ? 0 : Math.PI), 0)
        objet.racine.rotation.z = Math.atan2((a.z - z.z) * U, long * 0.56 * U) * (locoDevant ? 1 : -1)
        for (const roue of objet.roues) roue.rotate(Vector3.Up(), ((r.vitesse * dt) / 13) * (locoDevant ? -1 : 1))
        const n = genre === 'locomotive' ? 0 : 4
        dessinerPassagers(`${r.id}#${i}`, objet.assis, r.aBord.slice(assis, assis + n), (j) => [j * 2.6 - 3.9, j % 2 ? 0.9 : -0.9])
        if (n > 0) {
          objet.assis.position.y = 2.6
          assis += n
        }
        recul += long
      })
      const fumee = fumees.get(r.id)
      if (fumee) fumee.emitRate = vue === 'cabine' && r === choisi() ? 0 : r.vitesse > 5 ? 4 + r.vitesse / 30 : 1.5
    }
    for (const [id, q] of quais) {
      dessinerPassagers(`quai#${id}`, q.attente, p.quais.filter((v) => v.de === id), (i) => [(i % 4) * 4 - 6, Math.floor(i / 4) * 2.6 - 1.2])
    }
    for (const m of marques) {
      const ouverte = p.aiguilles[m.aiguillage.id] ?? 0
      m.lumiere.forEach((l, i) => l.setEnabled(i === ouverte))
      const bloque = aiguillageBloque(p, m.aiguillage.id)
      m.bouton.material = peinture(scene, bloque ? '#b9b4a8' : '#fbf1d8', 0.25)
    }
    if (!repere) {
      repere = new TransformNode('repere', scene)
      const fleche = rouleau(scene, '#ffd54a', 4.5, 4, { parent: repere, haut: 0.1, pans: 4 })
      fleche.rotation.x = Math.PI
      fleche.isPickable = false
      ;(fleche.material as ReturnType<typeof peinture>).emissiveColor = Color3.FromHexString('#7a6420')
    }
    const joueurs = p.rames.filter((r) => r.pilote === 'joueur')
    repere.setEnabled(joueurs.length > 1 && vue === 'table')
    for (const [id, lettre] of lettres) {
      const r = p.rames.find((x) => x.id === id)!
      const ou = poseDuTrain(p.reseau, r, longueurDe(r) / 2)
      lettre.position.copyFrom(auSol(ou.x, ou.y, ou.z + 105))
    }
    if (joueurs.length > 1) {
      const r = choisi()
      const milieu = poseDuTrain(p.reseau, r, longueurDe(r) / 2)
      repere.position.copyFrom(auSol(milieu.x, milieu.y, milieu.z + 185))
    }
    if (!o.calme) {
      nuages.position.x += dt * 1.5
      if (nuages.position.x > 120) nuages.position.x = -120
    }
  }

  scene.onPointerObservable.add((info) => {
    if (info.type !== PointerEventTypes.POINTERTAP) return
    // Le bouton le plus proche du doigt, dans un rayon généreux : viser à côté compte encore.
    const r = toile.getBoundingClientRect()
    const x = info.event.clientX - r.left
    const y = info.event.clientY - r.top
    let choisi: { id: string; d: number } | null = null
    for (const [id, pt] of Object.entries(projeter(marques.map((m) => [m.aiguillage.id, m.bouton.position])))) {
      const d = Math.hypot(pt.x - x, pt.y - y)
      if (d < 44 && (!choisi || d < choisi.d)) choisi = { id, d }
    }
    if (choisi) o.aiguillage(choisi.id)
  })

  /** La position à l'écran, en pixels CSS. */
  function projeter(points: Array<[string, Vector3]>): Record<string, { x: number; y: number }> {
    const largeur = toile.clientWidth
    const hauteur = toile.clientHeight
    const vueCamera = camera.viewport.toGlobal(largeur, hauteur)
    return Object.fromEntries(
      points.map(([id, p]) => {
        const q = Vector3.Project(p, Matrix.IdentityReadOnly, scene.getTransformMatrix(), vueCamera)
        return [id, { x: q.x, y: q.y }]
      }),
    )
  }

  const redimensionner = new ResizeObserver(() => {
    moteur.resize()
    if (vue === 'table') orienter()
  })
  redimensionner.observe(toile)

  let images = 0
  const dessiner = () => {
    // Onglet caché : rien à dessiner, rien à faire avancer.
    if (document.hidden) return
    const dt = Math.min(moteur.getDeltaTime() / 1000, 0.1)
    o.image(dt)
    animer(dt)
    suivre(dt)
    retenir()
    scene.render()
    images++
  }
  moteur.resize()
  definirVue('table')
  moteur.runRenderLoop(dessiner)

  return {
    definirVue,
    choisir: (id) => {
      rameChoisie = id
    },
    detruire() {
      redimensionner.disconnect()
      moteur.stopRenderLoop()
      scene.dispose()
      moteur.dispose()
    },
    sonde: () => ({
      fumees: fumees.size,
      images,
      vue,
      aiguillages: projeter(marques.map((m) => [m.aiguillage.id, m.bouton.position])),
      trains: projeter(partie().rames.map((r) => {
        const p = poseDuTrain(partie().reseau, r, longueurDe(r) / 2)
        return [r.id, auSol(p.x, p.y, p.z + 40)]
      })),
      // La part de la hauteur de l'image que prend chaque repère devant l'œil, mesurée sur ce qui est peint.
      reperes: reperes().filter((x) => x.loin > camera.minZ && x.m.isEnabled()).map(({ m, r, loin }) => ({
        nom: m.name,
        part: (r.taille * m.absoluteScaling.x) / (2 * loin * Math.tan(camera.fov / 2)),
      })),
    }),
  }
}
