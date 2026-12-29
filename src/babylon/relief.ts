/**
 * La vue « En relief » dessinée par Babylon, en chantier (issue 646) : pour l'instant la voie, ses pièces
 * particulières, ses piliers, son tunnel et le train qui roule, sur un pré. Le paysage et les décors viendront ; la vue
 * de `src/trois` reste la vraie.
 */
import '@babylonjs/core/Culling/ray'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import '@babylonjs/core/Cameras/Inputs/arcRotateCameraPointersInput'
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { avancerPartiel, echantillonner, longueurElement, tracer, type Catalogue, type Circuit } from '../domaine/circuit'
import type { Allure } from '../domaine/conduite'
import { MODELE_DEFAUT, type ModeleLoco } from '../domaine/locomotives'
import { MATERIEL_VIDE, type GenreVehicule, type Materiel } from '../domaine/materiel'
import type { Inventaire } from '../domaine/pieces'
import { niveaux } from '../domaine/relief'
import { appuisPoses } from '../domaine/validation'
import { creerCiel, TEMPS } from '../jeu/rendu/ciel'
import { creerEffets, type Effets } from '../jeu/rendu/effets'
import { allumer, auSol, figer, peinture, registre, U } from '../jeu/rendu/outils'
import type { Qualite } from '../jeu/rendu/qualite'
import { coudre, DESSUS } from '../jeu/rendu/voie'
import { HABITS } from '../vues/couleurs'
import { ouvrir, type Point3 } from './cadrage'
import { creerSocle } from './socle'
import { creerTrain } from './train'
import { coinsDesPieces, habiller as habillerPieces, piecesPosees, pilier, tissu, tunnel } from './voie'

export interface OptionsRelief {
  /** Mouvements réduits : ni nuages, ni tangage, ni fumée. Le train ne roule que si on le demande. */
  calme?: boolean
  /** Les mouvements du train qu'on garde. */
  animations?: { penche: boolean; secousses: boolean; fumee: boolean }
  modele?: ModeleLoco
  /** Les véhicules que la famille a comptés ; rien de compté : le train de toujours. */
  materiel?: Materiel
  nuit?: boolean
  /** La caisse : elle dit si c'est un pilier ou un tunnel qui tient chaque bout de pont. */
  caisse?: Inventaire
}

/** Ce que la scène dit d'elle-même aux parcours de test. */
export interface SondeRelief {
  images: number
  /** Tout ce qui se dessine a ses matières prêtes ; avant, Babylon passe sans rien dire ce qui ne l'est pas. */
  prete: boolean
  ips: number
  qualite: Qualite
  dessin: { appels: number; triangles: number }
  /** Des points de bois nu par niveau, et le milieu des appuis, projetés en pixels CSS. */
  reperes: [string, number, number][]
  recul: number
  /** Le train, lu sur les objets dessinés : vitesse et chemin en millimètres, et chaque véhicule projeté en pixels CSS. */
  train: { vitesse: number; distance: number; vehicules: { genre: GenreVehicule; x: number; y: number; tangage: number; roue: number }[] } | null
}

export interface Relief {
  /** Arrêt, doucement ou vite : le train y vient progressivement. */
  definirAllure: (a: Allure) => void
  sonde: () => SondeRelief
  detruire: () => void
}

const OUVERTURE = (50 * Math.PI) / 180
/** De combien la voie est plus éclairée que le pré, la nuit. */
const ECLAT_NUIT = 2.4
/**
 * Le ciel éclaire l'ombre en bleu : le blanc d'un toit y virait au bleu, le rose d'un wagon au violet. La peinture des
 * trains et des pièces est réchauffée d'autant, et ses flancs à l'ombre éclaircis, pour garder les couleurs du jouet.
 */
const LAQUE = {
  jour: { teinte: new Color3(1.15, 1, 0.84), soleil: 0.58, ciel: 1.5 },
  nuit: { teinte: new Color3(1.28, 1, 0.7), soleil: 1.4, ciel: 3.4 },
}
/** La nuit, les flancs du train à l'ombre de la lune gardent leur couleur : une lueur de partout, à part de celle du ciel. */
const LUEUR_TRAIN = new Color3(0.26, 0.28, 0.33)
/** Phares et fenêtres allumés : un jaune chaud, que l'éclairage de la nuit ne doit pas délaver. */
const FEUX = { lampe: new Color3(0.95, 0.67, 0.08), vitre: new Color3(0.78, 0.52, 0.06) }
/** Au-dessus du rail, la place d'un train, en millimètres. */
const TRAIN = 46

export function creerRelief(toile: HTMLCanvasElement, circuit: Circuit, cat: Catalogue, largeur: number, o: OptionsRelief = {}): Relief {
  const socle = creerSocle(toile, { toileNeuve: true })
  try {
    return dresser(socle, toile, circuit, cat, largeur, o)
  } catch (e) {
    socle.detruire()
    throw e
  }
}

function dresser(socle: ReturnType<typeof creerSocle>, toile: HTMLCanvasElement, circuit: Circuit, cat: Catalogue, largeur: number, o: OptionsRelief): Relief {
  const { moteur, scene } = socle
  const mesures = new SceneInstrumentation(scene)
  const t = TEMPS[o.nuit ? 'nuit' : 'beau']
  Object.assign(registre(scene).etat, { neige: 0, mouille: 0, nuit: t.nuit })

  // Ce qui doit tenir dans l'image : la voie, d'un bord à l'autre, et la place du train dessus.
  const coins = echantillonner(circuit, cat, 30).flatMap((p) => {
    const cap = (p.cap * Math.PI) / 180
    return [-1, 1].flatMap((cote) => [0, DESSUS + TRAIN].map((h) => auSol(p.x - (Math.sin(cap) * cote * largeur) / 2, p.y + (Math.cos(cap) * cote * largeur) / 2, p.z + h).asArray() as Point3))
  })
  const pieces = piecesPosees(circuit, cat)
  coins.push(...coinsDesPieces(pieces, largeur).map((v) => v.asArray() as Point3))
  const depart = ouvrir(coins, OUVERTURE, 1)
  const milieu = Vector3.FromArray(depart.cible)
  const taille = Math.max(40, ...[0, 2].map((axe) => coins.reduce((m, c) => Math.max(m, Math.abs(c[axe]! - depart.cible[axe]!)), 0) * 2))

  const reperes: [string, Vector3][] = []
  const { poses } = tracer(circuit, cat)
  const niv = niveaux(circuit, cat)
  circuit.elements.forEach((el, i) => {
    // Entre les deux rainures et entre deux traits : les parcours y mesurent la teinte.
    const n = Math.max(1, Math.round(longueurElement(el, cat) / 36))
    const p = avancerPartiel(poses[i]!, el, cat, n > 1 ? 1 / n : 0.25)
    reperes.push([niv[i]!, auSol(p.x, p.y, p.z + DESSUS)])
  })

  const fixes: AbstractMesh[] = []
  if (circuit.elements.length > 0) fixes.push(coudre(scene, 'voie', tissu(circuit, cat, largeur)))
  const bleu = peinture(scene, '#2a5fb0')
  const violet = peinture(scene, HABITS.tunnel.fond)
  const appuis = appuisPoses(circuit, cat, o.caisse ?? {}, largeur).flatMap((p) => {
    reperes.push([p.par, auSol(p.x, p.y, p.z / 2)])
    return p.par === 'tunnel' ? tunnel(scene, violet, p, largeur) : pilier(scene, bleu, p, largeur)
  })
  if (appuis.length > 0) fixes.push(...figer(appuis))
  const particulieres = habillerPieces(scene, pieces, largeur)
  if (particulieres) fixes.push(particulieres)

  // Le tapis de jeu : un pré, plus clair que celui d'aujourd'hui, car l'herbe dessinée dessus l'assombrit.
  const pre = MeshBuilder.CreateGround('pre', { width: taille * 8, height: taille * 8 }, scene)
  pre.position.set(milieu.x, -0.05, milieu.z)
  pre.material = peinture(scene, '#86c878', { genre: 'sol', echelle: (taille * 8) / 40 })
  pre.receiveShadows = true
  for (const m of [...fixes, pre]) {
    m.freezeWorldMatrix()
    m.isPickable = false
  }

  const garde = o.calme ? { penche: false, secousses: false, fumee: false } : (o.animations ?? { penche: true, secousses: true, fumee: true })
  const train = creerTrain(scene, circuit, cat, { ...garde, modele: o.modele ?? MODELE_DEFAUT, materiel: o.materiel ?? MATERIEL_VIDE, nuit: o.nuit ?? false })
  const roulants = train?.maillages ?? []

  const ciel = creerCiel(scene)
  ciel.appliquer(o.nuit ? 'nuit' : 'beau', milieu)
  // Un grand circuit dépasse la table du jeu : le soleil recule d'autant, pour que toute la voie porte son ombre.
  ciel.soleil.position = milieu.subtract(ciel.soleil.direction.scale(Math.max(260, taille * 1.2)))

  const camera = new ArcRotateCamera('camera', 0, 0, 100, milieu.clone(), scene)
  camera.fov = OUVERTURE
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
  camera.panningSensibility = 0
  camera.lowerRadiusLimit = 15
  camera.lowerBetaLimit = 0.05
  camera.upperBetaLimit = Math.PI / 2 - 0.05
  camera.wheelDeltaPercentage = 0.01
  camera.pinchDeltaPercentage = 0.01

  /** Tant que personne n'a tourné la vue, la voie remplit l'image : à l'ouverture, et à la rotation de l'appareil. */
  let touchee = false
  const toucher = () => {
    touchee = true
  }
  toile.addEventListener('pointerdown', toucher)
  toile.addEventListener('wheel', toucher, { passive: true })
  const cadrer = () => {
    if (touchee || toile.clientWidth === 0 || toile.clientHeight === 0) return
    const { cible, recul, depuis } = ouvrir(coins, OUVERTURE, toile.clientWidth / toile.clientHeight)
    camera.upperRadiusLimit = Math.max(taille * 4, recul * 2.5)
    camera.setTarget(Vector3.FromArray(cible))
    camera.alpha = Math.atan2(depuis[2], depuis[0])
    camera.beta = Math.acos(depuis[1])
    camera.radius = recul
    camera.maxZ = Math.max(2600, (camera.upperRadiusLimit + taille) * 2.3)
    // Le ciel suit l'œil : même tout dézoomé, il doit rester derrière la voie.
    ciel.dome.scaling.setAll(camera.maxZ / 2600)
  }
  /** Vue de loin, la voie ne se perd pas dans la brume ; de près, les rails ne se battent pas pour la même place. */
  const regler = () => {
    scene.fogDensity = Math.min(t.brume * 0.4, 0.12 / camera.radius)
    camera.minZ = Math.max(0.5, camera.radius * 0.02)
  }

  // La nuit, la voie et ses appuis prennent mieux la lune que l'herbe : on la suit des yeux, avec ses couleurs.
  // La lumière du ciel est bleue : la voie est un peu réchauffée, pour que son bois garde le miel de la légende.
  const bois = fixes[0]?.name === 'voie' ? (fixes[0].material as PBRMaterial) : null
  if (bois) bois.albedoColor = o.nuit ? new Color3(1, 0.78, 0.5) : new Color3(1.05, 0.86, 0.6)
  const laque = LAQUE[o.nuit ? 'nuit' : 'jour']
  for (const m of new Set([...fixes, ...roulants].map((x) => x.material as PBRMaterial))) {
    if ((m.metadata as { genre: string }).genre === 'laque') {
      m.albedoColor = laque.teinte.clone()
      // Un vernis de jouet, pas un miroir : sans cela, le tablier noir de la vapeur se peint en gris au soleil.
      m.metallicF0Factor = 0.5
      m.directIntensity = laque.soleil
      m.environmentIntensity = laque.ciel
    } else if (o.nuit) m.directIntensity = m.environmentIntensity = ECLAT_NUIT
  }

  allumer(scene, t.nuit)
  if (o.nuit) {
    scene.ambientColor = Color3.White()
    for (const m of new Set(roulants.map((x) => x.material as PBRMaterial))) {
      const { genre } = m.metadata as { genre: string }
      if (genre === 'laque') m.ambientColor = LUEUR_TRAIN
      else if (genre === 'lampe' || genre === 'vitre') {
        m.emissiveColor = FEUX[genre]
        m.directIntensity = m.environmentIntensity = 0.3
      }
    }
  }
  // Les phares ont un halo ; les fenêtres s'allument sans, pour rester nettes de près.
  const halos = roulants.filter((m) => /^lampe\//.test(m.material?.name ?? ''))

  let effets: Effets | null = null
  const habiller = () => {
    effets?.detruire()
    for (const m of registre(scene).matieres.values()) {
      m.maxSimultaneousLights = 1
      if (socle.qualite !== 'maximum' && m.clearCoat.isEnabled) m.clearCoat.isEnabled = false
    }
    const portent = new Set([...fixes, ...roulants.filter((m) => (m.metadata as { ombre: boolean }).ombre)])
    effets = creerEffets(scene, camera, ciel.soleil, portent, { qualite: socle.qualite, nuit: t.nuit, rayons: false, halos: halos as Mesh[], fixe: true, portee: camera.upperRadiusLimit! + taille })
    effets.nettete(null)
    effets.suivreOmbres((train?.vitesse ?? 0) > 0)
  }

  moteur.resize()
  cadrer()
  regler()
  habiller()
  // La molette zoome : elle ne fait pas en plus défiler la page.
  camera.attachControl(toile, false)
  // L'image ne se commande pas au clavier : elle n'est pas un arrêt sur le chemin de Tab. (Babylon y met 1 dès la scène créée.)
  moteur.canvasTabIndex = toile.tabIndex = -1
  socle.tourner({
    dessiner: (dt) => {
      ciel.animer(o.calme ? 0 : dt)
      train?.avancer(dt)
      effets?.suivreOmbres((train?.vitesse ?? 0) > 0)
      regler()
    },
    taille: cadrer,
    alleger: habiller,
  })

  return {
    definirAllure: (a) => {
      train?.definirAllure(a)
      socle.redessiner()
    },
    sonde: () => {
      const cadre = camera.viewport.toGlobal(toile.clientWidth, toile.clientHeight)
      return {
        images: socle.images,
        prete: scene.isReady(),
        ips: socle.ips,
        qualite: socle.qualite,
        dessin: { appels: mesures.drawCallsCounter.current, triangles: Math.round(scene.getActiveIndices() / 3) },
        reperes: reperes.map(([nom, p]) => {
          const q = Vector3.Project(p, Matrix.IdentityReadOnly, scene.getTransformMatrix(), cadre)
          return [nom, Math.round(q.x), Math.round(q.y)]
        }),
        recul: camera.radius / U,
        train: train && {
          vitesse: train.vitesse,
          distance: train.distance,
          vehicules: train.vehicules.map((v) => {
            const q = Vector3.Project(v.racine.position.add(new Vector3(0, 2, 0)), Matrix.IdentityReadOnly, scene.getTransformMatrix(), cadre)
            return { genre: v.genre, x: Math.round(q.x), y: Math.round(q.y), tangage: v.racine.rotation.z, roue: v.roues[0]?.noeud.rotation.z ?? 0 }
          }),
        },
      }
    },
    detruire: () => {
      toile.removeEventListener('pointerdown', toucher)
      toile.removeEventListener('wheel', toucher)
      socle.arreter()
      effets?.detruire()
      train?.detruire()
      mesures.dispose()
      socle.detruire()
    },
  }
}
