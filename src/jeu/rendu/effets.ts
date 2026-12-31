/** Les effets : ombres, traitement de l'image, occlusion, halo, rayons de soleil, pluie, neige et fumée. */
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline'
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline'
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent'
import '@babylonjs/core/Rendering/depthRendererSceneComponent'
import '@babylonjs/core/Rendering/geometryBufferRendererSceneComponent'
import '@babylonjs/core/Rendering/prePassRendererSceneComponent'
import { VolumetricLightScatteringPostProcess } from '@babylonjs/core/PostProcesses/volumetricLightScatteringPostProcess'
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer'
import '@babylonjs/core/Layers/effectLayerSceneComponent'
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem'
import '@babylonjs/core/Particles/particleSystemComponent'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Node } from '@babylonjs/core/node'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import type { Scene } from '@babylonjs/core/scene'
import type { Qualite } from './qualite'
import { bouffee } from './textures'

export interface Effets {
  porterOmbre: (m: AbstractMesh) => void
  /** Un objet né après les effets luit la nuit comme les autres. */
  porterHalo: (m: Mesh) => void
  /** Avec `fixe` : quelque chose s'est mis à bouger, ses ombres se refont à chaque image ; `false`, elles restent. */
  suivreOmbres: (bouge: boolean) => void
  /** Le temps change : les mêmes effets, réglés autrement. Les recréer figeait l'image. */
  regler: (t: { nuit: number; rayons: boolean }) => void
  /** À appeler avant de dessiner : les ombres ne se refont que si quelque chose a bougé. */
  rafraichir: () => void
  nettete: (distance: number | null) => void
  detruire: () => void
}

interface Besoins {
  qualite: Qualite
  nuit: number
  rayons: boolean
  halos: Mesh[]
  /** Jusqu'où l'œil doit voir les ombres ; la table du jeu tient dans la mesure de départ. */
  portee?: number
  /** `false` : les blancs ne débordent pas sur ce qui les entoure. En plein jour, une porte de ferme n'est pas une lampe. */
  eclat?: boolean
  /** Presque rien ne bouge dans la scène : ses ombres se calculent une seule fois (voir `suivreOmbres`), et même un petit appareil peut les porter. */
  fixe?: boolean
}

/** Ce qui change les ombres : l'œil, et la place de ce qui les porte. */
function signature(scene: Scene, camera: ArcRotateCamera, casters: Set<AbstractMesh>): string {
  let place = 0
  let nombre = 0
  const poses = new Set<string>()
  // Un maillage dont seul un parent vient de bouger garderait sa place d'avant : on recalcule d'abord les parents.
  const parents = new Set<Node>()
  const situer = (n: Node | null) => {
    if (!n || parents.has(n)) return
    parents.add(n)
    situer(n.parent)
    n.computeWorldMatrix(true)
  }
  for (const m of casters) {
    if (!m.isEnabled()) continue
    nombre++
    // Un modèle répété ne change pas de place quand ses copies bougent : il le dit lui-même.
    const { pose } = (m.metadata ?? {}) as { pose?: string }
    if (pose !== undefined) poses.add(pose)
    if (m.isWorldMatrixFrozen) continue
    situer(m.parent)
    // Un train arrêté est reposé au même endroit à chaque image : c'est sa place qu'on compare, pas le fait de l'écrire.
    const w = m.computeWorldMatrix(m.parent !== null).m
    // Un reste, pas une somme : deux mouvements opposés ne doivent pas s'annuler.
    for (let i = 0; i < 15; i++) place = (place * 31 + w[i]!) % 1e9
  }
  const t = scene.getEngine()
  return [oeil(camera), t.getRenderWidth(), t.getRenderHeight(), nombre, place, ...poses].join()
}

/** D'où l'on regarde. La projection est récrite à chaque image, même pareille : on compare ses valeurs. */
export const oeil = (camera: ArcRotateCamera) => `${camera.getViewMatrix().updateFlag},${camera.getProjectionMatrix().m.join()}`

export function creerEffets(scene: Scene, camera: ArcRotateCamera, soleil: DirectionalLight, casters: Set<AbstractMesh>, b: Besoins): Effets {
  const fin = b.qualite === 'maximum'
  const aJeter: Array<{ dispose: () => void }> = []
  let { nuit } = b

  // Économe : pas d'ombres du tout, sauf si rien ne bouge. Sans carte graphique, les lire en chaque point coûte une image sur trois.
  let ombres: ShadowGenerator | null = null
  let bouge = false
  let suivre = () => {}
  // Allégé : les roues et les bielles ne portent pas d'ombre, autant de dessins en moins à chaque image.
  const porte = (m: AbstractMesh) => fin || !m.metadata?.menu
  if (b.qualite !== 'econome' || b.fixe) {
    if (fin) {
      const csm = new CascadedShadowGenerator(2048, soleil)
      csm.numCascades = 3
      csm.stabilizeCascades = true
      csm.shadowMaxZ = b.portee ?? 320
      csm.lambda = 0.82
      csm.cascadeBlendPercentage = 0.08
      csm.usePercentageCloserFiltering = true
      csm.filteringQuality = ShadowGenerator.QUALITY_HIGH
      ombres = csm
    } else {
      ombres = new ShadowGenerator(1024, soleil)
      ombres.usePercentageCloserFiltering = true
      ombres.filteringQuality = b.qualite === 'econome' ? ShadowGenerator.QUALITY_LOW : ShadowGenerator.QUALITY_MEDIUM
    }
    ombres.bias = 0.004
    ombres.normalBias = 0.12
    ombres.darkness = 0.08
    for (const m of casters) if (porte(m)) ombres.addShadowCaster(m, false)
    aJeter.push(ombres)
    const carte = ombres.getShadowMap()
    if (b.fixe && !fin && carte) {
      const regler = () => {
        carte.refreshRate = bouge || !scene.isReady() ? 1 : 0
      }
      suivre = regler
      scene.executeWhenReady(regler)
    }
  }

  if (fin && SSAO2RenderingPipeline.IsSupported) {
    const ssao = new SSAO2RenderingPipeline('occlusion', scene, { ssaoRatio: 0.6, blurRatio: 1 }, [camera])
    ssao.radius = 1.8
    ssao.totalStrength = 1.05
    ssao.base = 0.08
    ssao.samples = 16
    ssao.maxZ = Math.max(420, b.portee ?? 0)
    ssao.minZAspect = 0.5
    ssao.expensiveBlur = true
    aJeter.push({ dispose: () => ssao.dispose(true) })
  }

  let pipeline: DefaultRenderingPipeline | null = null
  if (b.qualite !== 'econome') {
    const p = new DefaultRenderingPipeline('image', true, scene, [camera])
    p.samples = fin ? 4 : 1
    p.fxaaEnabled = true
    p.bloomEnabled = b.eclat ?? true
    p.bloomThreshold = 0.82
    p.bloomWeight = 0.22 + 0.25 * nuit
    p.bloomKernel = fin ? 64 : 32
    p.bloomScale = 0.5
    if (fin) {
      p.sharpenEnabled = true
      p.sharpen.edgeAmount = 0.18
      p.depthOfFieldBlurLevel = 0
      p.depthOfField.focalLength = 70
      p.depthOfField.fStop = 5
    }
    pipeline = p
    aJeter.push(p)
  }

  // Le halo et les rayons se créent au premier soir, puis se gardent, éteints le jour.
  let halo: GlowLayer | null = null
  const reglerHalo = () => {
    if (b.qualite === 'econome') return
    if (!halo && nuit > 0.3) {
      halo = new GlowLayer('halo', scene, { mainTextureRatio: 0.5, blurKernelSize: 40 })
      for (const m of b.halos) halo.addIncludedOnlyMesh(m)
      aJeter.push(halo)
    }
    if (!halo) return
    halo.isEnabled = nuit > 0.3
    halo.intensity = 0.55 * nuit
  }

  let astre: { rayons: VolumetricLightScatteringPostProcess; disque: Mesh; mis: boolean } | null = null
  const creerRayons = () => {
    const disque = MeshBuilder.CreateDisc('astre', { radius: 34, tessellation: 32 }, scene)
    disque.billboardMode = 7
    disque.position.copyFrom(camera.target.subtract(soleil.direction.normalizeToNew().scale(900)))
    const m = new StandardMaterial('astre', scene)
    m.disableLighting = true
    m.emissiveColor = new Color3(1, 0.68, 0.34)
    m.fogEnabled = false
    disque.material = m
    disque.isPickable = false
    const rayons = new VolumetricLightScatteringPostProcess('rayons', 1, camera, disque, 60, Texture.BILINEAR_SAMPLINGMODE, scene.getEngine() as never, false)
    rayons.exposure = 0.22
    rayons.decay = 0.965
    rayons.weight = 0.45
    rayons.density = 0.85
    aJeter.push({
      dispose: () => {
        rayons.dispose(camera)
        disque.dispose(false, true)
      },
    })
    return { rayons, disque, mis: true }
  }
  /** De près, les couleurs, la netteté et le lissage se traitent après les rayons : on les remet derrière. */
  const ranger = () => {
    if (pipeline?.depthOfFieldEnabled) pipeline.prepare()
  }
  const reglerRayons = (voulus: boolean) => {
    if (!fin) return
    if (!astre) {
      if (!voulus) return
      astre = creerRayons()
      ranger()
      return
    }
    const { rayons, disque } = astre
    // Le soleil est là où on regarde au moment où le soir tombe, comme à sa création.
    disque.position.copyFrom(camera.target.subtract(soleil.direction.normalizeToNew().scale(900)))
    if (astre.mis === voulus) return
    astre.mis = voulus
    disque.setEnabled(voulus)
    // Babylon range leur dessin préparatoire sur la caméra : laissé là, il se referait à chaque image, même le jour.
    if (voulus) {
      camera.attachPostProcess(rayons)
      camera.customRenderTargets.push(rayons.getPass())
      ranger()
    } else {
      camera.detachPostProcess(rayons)
      camera.customRenderTargets = camera.customRenderTargets.filter((c) => c !== rayons.getPass())
    }
  }
  reglerHalo()
  reglerRayons(b.rayons)

  let vues = ''
  let prete = false
  return {
    porterHalo: (m) => {
      b.halos.push(m)
      halo?.addIncludedOnlyMesh(m)
    },
    regler(t) {
      nuit = t.nuit
      if (pipeline) pipeline.bloomWeight = 0.22 + 0.25 * nuit
      reglerHalo()
      reglerRayons(t.rayons)
      // Les étages de l'ombre se découpent sur la portée de l'œil, qui change avec la vue.
      if (ombres instanceof CascadedShadowGenerator) ombres.splitFrustum()
      prete = false
    },
    rafraichir() {
      const carte = ombres?.getShadowMap()
      if (!carte || b.fixe) return
      const etat = signature(scene, camera, casters)
      // Tant que tout n'est pas prêt, une ombre peut manquer : on refait.
      const refaire = !prete || etat !== vues
      // Sans passer les cibles de rendu en revue : Babylon irait chercher un outil de débogage. Les ombres sont comptées quand même.
      prete ||= scene.isReady(false)
      vues = etat
      // La régler, même pareille, la fait redessiner.
      if (carte.refreshRate !== Number(refaire)) carte.refreshRate = Number(refaire)
    },
    porterOmbre: (m) => porte(m) && ombres?.addShadowCaster(m, false),
    suivreOmbres: (oui) => {
      if (oui === bouge) return
      bouge = oui
      suivre()
    },
    nettete(distance) {
      if (!pipeline || !fin) return
      pipeline.depthOfFieldEnabled = distance !== null
      if (distance !== null) pipeline.depthOfField.focusDistance = distance * 1000
    },
    detruire() {
      for (const e of aJeter.reverse()) e.dispose()
    },
  }
}

/** La pluie, la neige ou les feuilles que le vent emporte, dans une boîte qui suit le regard. */
export function precipitations(scene: Scene, genre: 'pluie' | 'neige' | 'vent', qualite: Qualite, centre: Vector3): ParticleSystem {
  const pluie = genre === 'pluie'
  const max = (pluie ? 3200 : genre === 'neige' ? 3000 : 700) * (qualite === 'maximum' ? 1 : qualite === 'allege' ? 0.45 : 0.15)
  const f = new ParticleSystem(genre, max, scene)
  f.particleTexture = bouffee(scene, pluie ? 'goutte' : 'flocon')
  f.emitter = centre
  f.minEmitBox = new Vector3(-90, pluie ? 40 : 8, -90)
  f.maxEmitBox = new Vector3(90, pluie ? 70 : 55, 90)
  if (pluie) {
    f.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED
    f.direction1 = new Vector3(-9, -95, -2)
    f.direction2 = new Vector3(-7, -110, 2)
    f.minSize = 0.55
    f.maxSize = 0.8
    f.minScaleX = f.maxScaleX = 1.3
    f.minScaleY = 4
    f.maxScaleY = 6
    f.minLifeTime = f.maxLifeTime = 0.65
    f.color1 = new Color4(0.82, 0.88, 0.98, 0.95)
    f.color2 = new Color4(0.9, 0.94, 1, 0.75)
    f.emitRate = max / 0.65
  } else if (genre === 'vent') {
    // Des feuilles rousses et vertes, qui filent presque à plat en tournoyant.
    f.minEmitBox.y = 2
    f.maxEmitBox.y = 32
    f.direction1 = new Vector3(30, -3, -4)
    f.direction2 = new Vector3(55, 4, 6)
    f.minSize = 2.2
    f.maxSize = 3.6
    f.minScaleY = 0.45
    f.maxScaleY = 0.7
    f.minInitialRotation = 0
    f.maxInitialRotation = Math.PI * 2
    f.minAngularSpeed = -5
    f.maxAngularSpeed = 5
    f.minLifeTime = 2
    f.maxLifeTime = 4
    f.color1 = new Color4(0.85, 0.45, 0.08, 1)
    f.color2 = new Color4(0.42, 0.55, 0.12, 1)
    f.emitRate = max / 3
  } else {
    f.direction1 = new Vector3(-2.5, -6, -2)
    f.direction2 = new Vector3(2.5, -10, 2)
    f.minSize = 0.3
    f.maxSize = 0.8
    f.minLifeTime = 4
    f.maxLifeTime = 7
    f.color1 = new Color4(1, 1, 1, 0.95)
    f.color2 = new Color4(0.93, 0.96, 1, 0.75)
    f.emitRate = max / 5.5
  }
  // Au rendu économe, six fois moins de gouttes et de feuilles : plus grosses, elles se voient encore, sans calcul de plus.
  if (qualite === 'econome' && genre === 'vent') {
    f.minSize *= 1.5
    f.maxSize *= 1.5
  }
  // Le trait d'une goutte est plus fin qu'un point d'écran : c'est en largeur qu'elle doit grossir.
  if (qualite === 'econome' && pluie) f.minScaleX = f.maxScaleX = 5
  f.colorDead = new Color4(1, 1, 1, 0)
  f.blendMode = ParticleSystem.BLENDMODE_STANDARD
  f.preWarmStepOffset = 5
  f.start()
  return f
}

/** Ce qu'il faut de tours pour que la pluie ou la neige soit déjà tombée jusqu'en bas. */
export const TOURS_DE_PLUIE = 80

const teintesFumee = (nuit: number): Array<[number, Color4]> => {
  const c = 1 - 0.6 * nuit
  return [[0, new Color4(0.86 * c, 0.86 * c, 0.86 * c, 0.75)], [0.5, new Color4(0.93 * c, 0.94 * c, 0.96 * c, 0.4)], [1, new Color4(c, c, c, 0)]]
}

/** La même fumée, plus sombre à la nuit tombée. */
export function teinterFumee(f: ParticleSystem, nuit: number) {
  teintesFumee(nuit).forEach(([, teinte], i) => f.getColorGradients()?.[i]?.color1.copyFrom(teinte))
}

/** Les bouffées de la cheminée : elles grossissent, pâlissent et montent. `taille` : 1 pour les gros trains du jeu. */
export function fumee(scene: Scene, id: string, emetteur: TransformNode, nuit: number, taille = 1): ParticleSystem {
  const f = new ParticleSystem(`fumee-${id}`, 220, scene)
  f.particleTexture = bouffee(scene, 'fumee')
  // Babylon annonce un maillage, mais ne lit que la place de l'émetteur dans la scène.
  f.emitter = emetteur as AbstractMesh
  f.minEmitBox = new Vector3(-0.25, 0, -0.25).scaleInPlace(taille)
  f.maxEmitBox = new Vector3(0.25, 0.2, 0.25).scaleInPlace(taille)
  f.direction1 = new Vector3(-0.8, 4.5, -0.8).scaleInPlace(taille)
  f.direction2 = new Vector3(0.2, 7, 0.8).scaleInPlace(taille)
  f.gravity = new Vector3(-0.8, 0.4, 0.3).scaleInPlace(taille)
  f.minEmitPower = 0.8
  f.maxEmitPower = 1.2
  f.minLifeTime = 1.6
  f.maxLifeTime = 3
  f.addSizeGradient(0, 0.9 * taille, 1.3 * taille)
  f.addSizeGradient(0.4, 2.4 * taille, 3.2 * taille)
  f.addSizeGradient(1, 4.6 * taille, 6 * taille)
  for (const [quand, teinte] of teintesFumee(nuit)) f.addColorGradient(quand, teinte)
  f.minInitialRotation = 0
  f.maxInitialRotation = 6.28
  f.minAngularSpeed = -0.8
  f.maxAngularSpeed = 0.8
  f.blendMode = ParticleSystem.BLENDMODE_STANDARD
  f.emitRate = 0
  f.start()
  return f
}
