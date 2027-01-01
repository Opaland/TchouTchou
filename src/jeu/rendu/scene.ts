/**
 * La table de jeu en Babylon.js : elle montre une partie et dit ce que le doigt a touché. Les règles sont
 * dans `domaine/` ; ici on ne fait que dessiner.
 */
import '@babylonjs/core/Culling/ray'
import type { Scene } from '@babylonjs/core/scene'
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import '@babylonjs/core/Cameras/Inputs/arcRotateCameraPointersInput'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { SpotLight } from '@babylonjs/core/Lights/spotLight'
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Plane } from '@babylonjs/core/Maths/math.plane'
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { ParticleSystem } from '@babylonjs/core/Particles/particleSystem'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import { aiguillages, poseSur, type Aiguillage } from '../domaine/reseau'
import { aiguillageBloque, type Partie, type Voyageur } from '../domaine/partie'
import { ajuster, endroit, longueurDe, longueurVehicule, poseDuTrain } from '../domaine/trains'
import { saut, type Fete } from '../domaine/fete'
import type { Catalogue, Circuit } from '../../domaine/circuit'
import { branches, type GenreDecor } from '../../domaine/decor'
import { echelleRepere, placeAiguillage, placeGares } from '../domaine/places'
import type { Ambiance } from '../ambiance'
import { lireTheme } from '../theme'
import { tempsDuTheme } from './theme'
import { bornes, degager, quai, quaiFiche, type Quai } from './decor'
import { contenuFiche } from './fiche'
import { trainFiche } from './train-fiche'
import { placeAssise, siegesDessines, sousLaGare, tailleAssis, type MondeFiche } from '../domaine/monde-fiche'
import { arrivees, coinMieuxVise, vieDuCircuit, vieDuNiveau, type VoixDuCoin } from '../domaine/vie-gares'
import { NIVEAUX, niveaux } from '../../domaine/relief'
import { paysage } from './paysage'
import { creerCiel } from './ciel'
import { creerEffets, fumee, oeil, precipitations, teinterFumee, TOURS_DE_PLUIE, type Effets } from './effets'
import type { Qualite } from './qualite'
import { creerSocle } from '../../babylon/socle'
import { allumer, auSol, figer, lumieres, marquerRepere, mouillee, peinture, lineaire, registre, rouleau, silhouette, tourner, U, type Repere } from './outils'
import { bonhomme, vehicule, type Objet } from './vehicules'
import { creerVie, type DecorVivant } from './vie'
import { piliers, rail } from './voie'

export type Vue = 'table' | 'suivre' | 'cabine'
export const VUES: Vue[] = ['table', 'suivre', 'cabine']

export interface OptionsScene {
  /** Mouvements réduits : ni fumée, ni pluie ou neige qui tombent, ni nuages qui passent. */
  calme?: boolean
  /** Rien ne vit autour des gares : « moins d'animations », ou les secousses arrêtées dans « Au calme ». */
  fige?: boolean
  /** `false` : la fumée a été arrêtée dans « Au calme ». */
  fumee?: boolean
  /** Appelée à chaque image, avec le temps écoulé en secondes. */
  image: (dt: number) => void
  aiguillage: (id: string) => void
  /** Une bête, la mare ou le moulin vient d'être touché. */
  entendre?: (voix: VoixDuCoin) => void
  ambiance: Ambiance
  /** En jeu libre : le circuit tel que sa fiche le montre. */
  fiche?: { circuit: Circuit; largeur: number; monde: MondeFiche }
}

interface Point2 {
  x: number
  y: number
}
export interface Scrutee {
  emprise: { gauche: number; droite: number; haut: number; bas: number }
  part: number
  train: Point2[]
  autour: Point2[]
  voie: Point2[]
  sol: Point2[]
}
export interface SceneJeu {
  /** Pour les parcours : sa locomotive et la voie, vues sur la toile. */
  scruter: () => Scrutee

  definirVue: (v: Vue) => void
  choisir: (rame: string) => void
  definirAmbiance: (a: Ambiance) => void
  /** La mission est faite : la table montre la fête, vue de devant le train, et n'écoute plus le doigt. */
  feter: (f: Fete) => void
  detruire: () => void
  /** Pour les tests : où est à l'écran le bouton d'un aiguillage, et ce que la caméra regarde. */
  sonde: () => { vie: Array<{ gare: string; genre: string; x: number; y: number; entier: boolean; reponses: number; saut: number; ailes: number }>; assis: number[]; devantOeil: number; iso?: { choses: Array<{ sorte: string; x: number; y: number; sommets: number }>; modele: string; train: string[] }; images: number; fumees: number; debit: number; vue: Vue | 'fete'; fete?: SondeFete; qualite: Qualite; ambiance: Ambiance; ips: number; voile: number; triangles: number; appels: number; aiguillages: Record<string, { x: number; y: number }>; trains: Record<string, { x: number; y: number }>; reperes: Array<{ nom: string; part: number }>; decor: { theme: string; genres: string[] } }
}

/** Pour les parcours : la fête telle qu'elle est peinte. */
export interface SondeFete {
  genre: string
  temps: number
  duree: number
  /** La hauteur de chaque voyageur au-dessus de son quai. */
  sauts: number[]
  /** Le visage du train fêté, en points de la toile. */
  visage: { x: number; y: number }
  /** Combien de panneaux de gare se voient encore. */
  panneaux: number
  camera: number[]
}

interface Marque {
  aiguillage: Aiguillage
  etiquette: Mesh
  bouton: Mesh
  lumiere: Mesh[]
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
  m.fogEnabled = false
  return m
}

/** Le bouton rond d'un aiguillage, en unités de la scène. */
const RAYON_BOUTON = 3.75

/** Les décors de la fiche qui remuent. */
const VIVANTS: ReadonlySet<GenreDecor> = new Set(['moulin', 'etang', 'ferme', 'animal'])

/** Ce que la nuit prête d'éclat aux pièces sombres d'un train, vu d'en haut. */
const LUNE = 0.8

/** Ce qui luit la nuit, reconnu au nom de sa matière. */
const LUMINEUX = /(lampe|vitre|braise)\//

/** Ce que saute un voyageur, dans l'échelle de son quai, et sa taille pendant la fête : on doit le voir au téléphone. */
const HAUTEUR_SAUT = 3
const TAILLE_FETE = 1.6

export function creerSceneJeu(toile: HTMLCanvasElement, enJeu: () => Partie, cat: Catalogue, o: OptionsScene): SceneJeu {
  const socle = creerSocle(toile)
  const { moteur, scene } = socle
  let fete: Fete | null = null
  /** Ce que la table montre : la partie, puis sa fête. */
  const partie = () => fete?.vue ?? enJeu()
  const mesures = new SceneInstrumentation(scene)

  // Le décor se choisit au menu : il ne change pas pendant la partie.
  const theme = lireTheme()
  const debut = partie()
  const b = bornes(debut.reseau)
  const centre = new Vector3(b.cx, 0, b.cz)
  const ciel = creerCiel(scene)
  const casters = new Set<AbstractMesh>()

  const voies: Mesh[] = []
  const portants: Mesh[] = []
  const { fiche } = o
  // Ce qui vit dans le pays de la fiche : chacun salue les trains de la gare la plus proche.
  const garesFiche = fiche ? debut.niveau.gares.map((g) => {
    const p = poseSur(debut.reseau.segments.get(g.seg)!, g.s)
    const c = (p.cap * Math.PI) / 180
    const batie = g.id === 'ville' ? fiche.monde.premiereGare : fiche.monde.secondeGare
    return { id: g.id, ...(batie ?? { x: p.x - Math.sin(c) * 7, y: p.y + Math.cos(c) * 7, cap: p.cap }) }
  }) : []
  const vivants: DecorVivant[] = (fiche?.monde.pays ?? [])
    .filter((d) => VIVANTS.has(d.genre) && (fiche!.monde.annonces.has(d) || !sousLaGare(fiche!.monde, d)))
    .map((decor) => ({ decor, gare: [...garesFiche].sort((a, z) => Math.hypot(a.x - decor.x, a.y - decor.y) - Math.hypot(z.x - decor.x, z.y - decor.y))[0]!.id }))
  const contenu = fiche ? contenuFiche(scene, fiche.circuit, cat, fiche.largeur, fiche.monde, new Set(vivants.map((v) => v.decor))) : null
  const hauteurs = fiche ? niveaux(fiche.circuit, cat) : []
  for (const seg of debut.reseau.segments.values()) {
    voies.push(rail(scene, seg, cat, 0, seg.longueur, 0, undefined, (i) => (hauteurs[i] && hauteurs[i] !== 'sol' ? NIVEAUX[hauteurs[i]].couleur : undefined)))
    // Le circuit de la famille a les piliers de sa fiche.
    if (!fiche) portants.push(...piliers(scene, seg))
  }

  const places = fiche ? new Map() : placeGares(debut.reseau, debut.niveau.gares)
  const coins = fiche
    ? vieDuCircuit(debut.reseau, garesFiche, [...fiche.monde.pays, ...fiche.monde.jouets, ...fiche.monde.routes.map((r) => ({ ...r, rayon: 60 }))], vivants.map((v) => v.decor), branches(fiche.circuit, cat))
    : vieDuNiveau(debut.reseau, places)
  const vie = creerVie(scene, coins, vivants, Boolean(o.calme || o.fige))
  const coeurs: Mesh[][] = []
  const annexes: Mesh[][] = []
  const quais = new Map<string, Quai>(debut.niveau.gares.map((g) => {
    const coeur: Mesh[] = []
    const siennes: Mesh[] = []
    coeurs.push(coeur)
    annexes.push(siennes)
    if (fiche) {
      const gare = g.id === 'ville' ? fiche.monde.premiereGare : fiche.monde.secondeGare
      return [g.id, quaiFiche(scene, g, gare, poseSur(debut.reseau.segments.get(g.seg)!, g.s), coeur)]
    }
    return [g.id, quai(scene, g, places.get(g.id)!, coeur, siennes)]
  }))
  const passage = [...debut.reseau.segments.values()].flatMap((seg) => Array.from({ length: Math.ceil(seg.longueur / 10) + 1 }, (_, i) => {
    const p = poseSur(seg, Math.min(seg.longueur, i * 10))
    return auSol(p.x, p.y, p.z)
  }))
  const prises = coins.map(({ x, y, rayon, hauteur }) => ({ min: auSol(x - rayon, y - rayon), max: auSol(x + rayon, y + rayon, hauteur) }))
  // Ni sur un bouton d'aiguillage, ni devant lui, pour qui regarde du côté des x ou des y négatifs.
  for (const a of aiguillages(debut.reseau)) {
    const { x, y } = placeAiguillage(debut.reseau, a)
    prises.push({ min: auSol(x - 100, y - 38), max: auSol(x + 38, y + 38, 60) }, { min: auSol(x - 38, y - 100), max: auSol(x + 38, y + 38, 60) })
  }
  const decor = [...coeurs.flat(), ...(fiche ? [] : degager(annexes, passage, coeurs, debut.niveau.gares.map((g) => places.get(g.id)!.signe), prises))]
  const nature = paysage(scene, debut.reseau, b, [...quais.values()].map((q) => q.centre), coins.map((c) => ({ x: c.x * U, z: c.y * U, r: c.rayon * U })), Boolean(fiche), theme)
  const fixes = [...figer(decor), ...(portants.length ? figer(portants) : [])]
  const siens = contenu?.maillages ?? []
  for (const m of [...fixes, ...voies, ...nature.ombres, ...vie.ombres, ...siens.filter((m) => (m.metadata as { ombre: boolean }).ombre)]) casters.add(m)
  // Le décor ne bouge jamais : sa place n'est calculée qu'une fois.
  for (const m of [...fixes, ...voies, ...siens]) m.freezeWorldMatrix()
  // Une ombre n'a pas de couleur : tout ce qui ne bouge pas la porte d'un seul tenant, au lieu d'un dessin par matière.
  const poses = [...fixes, ...voies].filter((m) => casters.has(m) && !m.hasThinInstances && m.isEnabled() && m.material?.backFaceCulling === true && !m.material.needAlphaBlending())
  if (poses.length > 1) {
    const bloc = silhouette(scene, 'ombre-du-decor', poses)
    // Hors de vue de l'œil comme du miroir : seule l'ombre s'en sert.
    bloc.layerMask = 0
    bloc.isPickable = false
    bloc.freezeWorldMatrix()
    for (const m of poses) casters.delete(m)
    casters.add(bloc)
  }

  // Les lanternes des quais et le phare de la locomotive : allumés quand le jour baisse.
  // Le phare d'abord : dans un autre ordre, chaque matière aurait deux calculs à préparer au lieu d'un.
  const phare = new SpotLight('phare', Vector3.Zero(), new Vector3(1, -0.2, 0), 1.1, 6, scene)
  phare.diffuse = new Color3(1, 0.9, 0.65)
  phare.range = 110
  phare.setEnabled(false)
  const lanternes = [...quais.values()].map((q, i) => {
    const l = new PointLight(`lanterne-${i}`, q.lanterne, scene)
    l.diffuse = new Color3(1, 0.72, 0.38)
    l.range = 34
    l.setEnabled(false)
    return l
  })

  // Les aiguillages : un gros bouton rond à toucher, et la voie ouverte qui s'allume.
  const marques: Marque[] = aiguillages(debut.reseau).map((a, i) => {
    const bouton = rouleau(scene, '#fbf1d8', RAYON_BOUTON * 2, 0.8, { pans: 28 })
    casters.add(bouton)
    // À côté de la voie, pour ne pas disparaître sous un train.
    const p = placeAiguillage(debut.reseau, a)
    bouton.position.copyFrom(auSol(p.x, p.y, p.z))
    bouton.position.y += 0.5
    marquerRepere(bouton, RAYON_BOUTON * 2, 0.1)
    // Le numéro, le même que sur le bouton du bas.
    const etiquette = MeshBuilder.CreatePlane('numero', { size: 6 }, scene)
    etiquette.parent = bouton
    etiquette.position.y = 3.6
    etiquette.billboardMode = 7
    etiquette.material = numero(scene, i + 1)
    const anneau = MeshBuilder.CreateTorus('anneau', { diameter: 7.5, thickness: 0.9, tessellation: 28 }, scene)
    anneau.parent = bouton
    anneau.position.y = 0.45
    anneau.material = peinture(scene, '#1f5f4a')
    const lumiere = a.voies.map((v) => {
      const seg = debut.reseau.segments.get(v.segment)!
      const long = Math.min(90, seg.longueur / 2)
      const [de, fin] = v.bout === 'debut' ? [0, long] : [seg.longueur - long, seg.longueur]
      const m = rail(scene, seg, cat, de, fin, 0.6, '#ffd54a')
      m.name = `voie-ouverte-${a.id}`
      m.isPickable = false
      return m
    })
    return { aiguillage: a, bouton, etiquette, lumiere }
  })

  // Les trains : un objet par véhicule, retrouvé par sa rame et son genre même après un changement de sens.
  const objets = new Map<string, Objet[]>()
  const passagers = new Map<string, string>()
  const fumees = new Map<string, ParticleSystem>()
  let ambiance = o.ambiance
  const temps = () => tempsDuTheme(theme, ambiance)
  let effets: Effets | null = null

  // En jeu libre, le train qu'on conduit est celui de la fiche ; le train qui roule tout seul reste celui du jeu.
  const sienne = (id: string) => fiche !== undefined && debut.rames.find((r) => r.id === id)?.pilote === 'joueur'
  const nouvelleRame = (id: string, couleur: string, vehicules: string[]) => {
    const liste = sienne(id) ? trainFiche(scene, fiche!.monde.modele, fiche!.monde.train, fiche!.monde.echelle) : vehicules.map((g) => vehicule(scene, g as 'locomotive' | 'wagon', couleur))
    for (const m of liste.flatMap((x) => x.maillages)) {
      casters.add(m)
      effets?.porterOmbre(m)
      if (LUMINEUX.test(m.name)) effets?.porterHalo(m)
    }
    objets.set(id, liste)
    // Un wagon attelé au tout dernier moment redessine la rame en pleine fête.
    if (fete) for (const x of liste) x.visage?.sourire(true)
    const loco = liste.find((x) => x.cheminee)
    if (loco && !o.calme && o.fumee !== false) fumees.set(id, fumee(scene, id, loco.cheminee!, temps().nuit))
  }

  const effacerRame = (id: string) => {
    fumees.get(id)?.dispose(false)
    fumees.delete(id)
    objets.get(id)?.forEach((x) => {
      for (const m of x.maillages) casters.delete(m)
      x.racine.dispose(false, false)
    })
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
  /** Les trains déjà à quai : leur gare les a salués. */
  let aQuai: ReadonlySet<string> | null = null
  const choisi = () => {
    const p = partie()
    return p.rames.find((r) => r.id === rameChoisie) ?? p.rames.find((r) => r.pilote === 'joueur')!
  }
  let rameChoisie = ''

  let vue: Vue | 'fete' = 'table'
  const camera = new ArcRotateCamera('camera', -Math.PI / 2, 0.82, 200, new Vector3(b.cx, 0, b.cz), scene)
  camera.fov = 0.7
  camera.lowerBetaLimit = 0.15
  camera.upperBetaLimit = 1.05
  camera.lowerRadiusLimit = 40
  camera.panningSensibility = 0
  camera.minZ = 1
  // Les flèches conduisent le train : elles ne doivent pas, en plus, faire tourner la table.
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
  camera.maxZ = 2600

  /** La distance qui fait tenir tout le réseau, quel que soit le format de l'écran. */
  const cadrer = () => {
    const ratio = moteur.getRenderWidth() / Math.max(1, moteur.getRenderHeight())
    const demi = Math.tan(camera.fov / 2)
    const enLargeur = (b.largeur / 2 + 12) / (demi * ratio)
    const enHauteur = (b.profondeur / 2 + 12) / demi
    camera.upperRadiusLimit = Math.max(enLargeur, enHauteur) * 2
    return Math.max(enLargeur, enHauteur * 0.95)
  }
  // La caisse d'une locomotive dépasse de la voie, sur les côtés et en hauteur : tout le long, elle doit se voir.
  const gabarit = [...debut.reseau.segments.values()].flatMap((seg) =>
    Array.from({ length: Math.ceil(seg.longueur / 60) + 1 }, (_, i) => {
      const q = poseSur(seg, Math.min(seg.longueur, i * 60))
      const c = (q.cap * Math.PI) / 180
      return [-45, 45].flatMap((lat) => [8, 100].map((h) => auSol(q.x - Math.sin(c) * lat, q.y + Math.cos(c) * lat, q.z + h)))
    }).flat(),
  )
  // Ce que la famille a posé, et la gare, tiennent aussi dans l'image.
  for (const d of fiche?.monde.annonces ?? []) gabarit.push(auSol(d.x, d.y, 0), auSol(d.x, d.y, 60))
  // Les coins vivants aussi, jusqu'à leur bord : la moitié d'un troupeau n'est pas un troupeau.
  for (const { x, y, rayon } of coins) gabarit.push(...[-rayon, rayon].flatMap((e) => [auSol(x + e, y), auSol(x, y + e)]))
  /** Recule tant qu'un bout du gabarit sort de l'image : le côté proche de l'œil s'élargit avec la perspective. */
  const reculerAuBesoin = () => {
    for (let essai = 0; essai < 30; essai++) {
      const vers = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true))
      const dedans = gabarit.every((point) => {
        const q = Vector3.TransformCoordinates(point, vers)
        return Math.abs(q.x) < 0.98 && Math.abs(q.y) < 0.98
      })
      if (dedans) return
      camera.radius *= 1.03
    }
  }
  // Debout, le réseau le plus long se met dans la hauteur.
  const orienter = () => {
    // La cible d'abord : `setTarget` recalcule angles et distance depuis la position, et défaisait le cadrage au retour d'une autre vue.
    camera.setTarget(new Vector3(b.cx, 0, b.cz))
    const ratio = moteur.getRenderWidth() / Math.max(1, moteur.getRenderHeight())
    // Presque carrée, l'image n'y gagne rien : la perspective y serre deux aiguillages voisins l'un contre l'autre.
    const haut = ratio < 0.85 && b.largeur > b.profondeur
    camera.alpha = haut ? Math.PI : -Math.PI / 2
    const demi = Math.tan(camera.fov / 2)
    camera.radius = haut ? Math.max((b.profondeur / 2 + 14) / (demi * ratio), (b.largeur / 2 + 14) / demi) : cadrer()
    cadrer()
    camera.beta = 0.72
    camera.upperRadiusLimit = null
    reculerAuBesoin()
    camera.upperRadiusLimit = camera.radius * 1.8
  }

  // D'en haut, la caméra est loin : moins de brume, et jamais assez pour effacer la table, si loin qu'elle soit
  // (sur un téléphone debout, ou dézoomée, rails et train disparaissaient dans le brouillard).
  const brumer = () => {
    const brume = temps().brume
    scene.fogDensity = vue === 'table' ? Math.min(brume * 0.4, 0.5 / camera.radius) : brume
  }

  /** D'en haut, à la nuit tombée ou sous la pluie, les rails et les trains se détachent du sol. */
  const detacher = () => {
    const eclat = vue === 'table' || vue === 'fete' ? temps().detache : 0
    for (const m of registre(scene).matieres.values()) {
      const { genre, train } = m.metadata as { genre: string; train?: boolean }
      // La voie tient sa couleur de ses sommets : sa matière est blanche, on lui rend le ton du bois.
      if (genre === 'voie') m.emissiveColor = lineaire('#e9bf80').scale(eclat)
      // Une part de bleu de lune : un toit ou une roue presque noirs n'éclairent rien d'eux-mêmes.
      else if (train && genre !== 'lampe' && genre !== 'braise') m.emissiveColor = m.albedoColor.scale(eclat * 4).add(lineaire('#a9bcdc').scale(eclat * LUNE * temps().nuit))
    }
  }

  const definirVue = (v: Vue) => {
    vue = v
    camera.detachControl()
    contenu?.voirDeLoin(v === 'table')
    brumer()
    detacher()
    // Au ras du sol, les panneaux des gares boucheraient la vue.
    camera.minZ = v === 'table' ? 4 : 0.4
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
    camera.fov = v === 'cabine' ? 1.2 : 0.8
    camera.setTarget(camera.target.clone())
  }

  /** Le cap de la caméra de la fête, qui tourne moins vite que le train. */
  let capFete: number | null = null
  let coteFete = 1
  /** Devant le train, un peu de côté et d'en haut : on voit son visage, et ceux du quai. */
  const regarderLaFete = (f: Fete, dt: number) => {
    const p = f.vue
    const r = p.rames.find((x) => x.id === f.heros)!
    const loco = Math.max(0, r.vehicules.indexOf('locomotive'))
    const recul = r.vehicules.slice(0, loco).reduce((s, g) => s + longueurVehicule(r, g), 0)
    const la = poseDuTrain(p.reseau, r, recul + longueurVehicule(r, r.vehicules[loco]!) / 2)
    // Une locomotive qui pousse regarde vers l'arrière.
    const cap = (la.cap * Math.PI) / 180 + (loco > 0 ? Math.PI : 0)
    const ici = auSol(la.x, la.y, la.z + 8)
    const premiere = capFete === null
    if (capFete === null) {
      capFete = cap
      // Du côté du quai : ceux qui sautent sont devant le train, pas cachés derrière.
      const gare = [...quais.values()].map((q) => ({ x: q.centre.x - ici.x, z: q.centre.z - ici.z })).sort((u, v) => Math.hypot(u.x, u.z) - Math.hypot(v.x, v.z))[0]
      if (gare) coteFete = Math.cos(cap) * gare.z - Math.sin(cap) * gare.x > 0 ? 1 : -1
    }
    const ecart = Math.atan2(Math.sin(cap - capFete), Math.cos(cap - capFete))
    capFete += ecart * Math.min(1, dt * 3)
    // Dans une image haute et étroite, on recule pour que le train tienne en largeur.
    const loin = Math.max(1, 1.15 / (moteur.getRenderWidth() / Math.max(1, moteur.getRenderHeight())))
    const angle = capFete + coteFete * 0.55
    const oeil = ici.add(new Vector3(Math.cos(angle) * 34, 17, Math.sin(angle) * 34).scale(loin))
    const cible = ici.add(new Vector3(0, 4.5, 0))
    // Sobre : l'image se pose d'un coup, et ne bouge plus.
    const lisse = f.genre === 'sobre' ? 1 : Math.min(1, dt * (premiere ? 0 : 3))
    const pos = Vector3.Lerp(camera.position, oeil, lisse)
    camera.setTarget(Vector3.Lerp(camera.target, cible, lisse))
    camera.setPosition(pos)
  }

  const suivre = (dt: number) => {
    if (fete) return regarderLaFete(fete, dt)
    if (vue === 'table') return
    const p = partie()
    const r = choisi()
    const loco = r.vehicules.indexOf('locomotive')
    // Quand sa locomotive pousse, on se penche à l'avant du train : ses passagers restent derrière.
    const pousse = vue === 'cabine' && loco > 0
    const recul = pousse ? 0 : r.vehicules.slice(0, loco).reduce((s, g) => s + longueurVehicule(r, g), 0)
    const milieu = 58 * (r.echelle ?? 1)
    const moi = poseDuTrain(p.reseau, r, recul + milieu)
    const c = (moi.cap * Math.PI) / 180
    const sens = new Vector3(Math.cos(c), 0, Math.sin(c))
    const gauche = new Vector3(-Math.sin(c), 0, Math.cos(c))
    const ici = auSol(moi.x, moi.y, moi.z + 8)
    if (vue === 'cabine') {
      // Penché à la fenêtre de la cabine : la chaudière passe sur le côté, et la voie qui vient se voit.
      const devant = poseDuTrain(p.reseau, r, Math.max(0, recul - 220))
      // Dans une image large, la chaudière en prendrait plus d'un tiers : on se penche davantage.
      const cote = moteur.getRenderWidth() > 1.2 * moteur.getRenderHeight() ? 6 : 4.8
      // Les locomotives de la fiche sont plus hautes ou plus longues : on se penche un peu plus loin.
      const poste = pousse ? { avance: milieu * U + 2, haut: 9.2 } : (objets.get(r.id)?.find((x) => x.loco)?.poste ?? { avance: -3, haut: 9.2 })
      camera.setPosition(ici.add(sens.scale(poste.avance)).add(gauche.scale(cote)).add(new Vector3(0, poste.haut, 0)))
      // À l'avant du train qu'on pousse, la voie qui vient est celle devant son nez.
      let au = auSol(devant.x, devant.y, devant.z)
      if (pousse) {
        const plusLoin = { chemin: [...r.chemin], tete: r.tete + 220, vehicules: r.vehicules, echelle: r.echelle }
        ajuster(p.reseau, { ...p.aiguilles }, plusLoin)
        const q = poseDuTrain(p.reseau, plusLoin, 0)
        au = auSol(q.x, q.y, q.z)
      }
      const vise = Vector3.Lerp(ici.add(sens.scale(pousse ? poste.avance + 18 : 22)), au, 0.5)
      camera.setTarget(vise.add(gauche.scale(1.8)).add(new Vector3(0, 3, 0)))
      return
    }
    // De trois quarts arrière : on voit les bielles tourner et la voie qui vient.
    const oeil = ici.subtract(sens.scale(27)).add(gauche.scale(-19)).add(new Vector3(0, 19, 0))
    const cible = ici.add(sens.scale(5)).add(new Vector3(0, 3.5, 0))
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

  const dessinerPassagers = (cle: string, racine: TransformNode, liste: Voyageur[], places: (i: number) => [number, number], taille = 1.45) => {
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
      bonne.scaling.setAll(taille)
    })
  }

  /** Sur les quais : ils sautent, plus grands, et tournés vers qui les regarde. Chacun est arrivé : plus besoin du signe de sa gare. */
  const celebrer = (f: Fete, attente: TransformNode) => {
    const tourne = (attente.parent as TransformNode | null)?.rotation.y ?? 0
    attente.getChildren().forEach((n, i) => {
      const b = n as TransformNode
      const ici = b.getAbsolutePosition()
      b.scaling.setAll(TAILLE_FETE)
      b.position.y = HAUTEUR_SAUT * saut(f, i)
      b.rotation.y = -Math.atan2(camera.position.z - ici.z, camera.position.x - ici.x) - tourne
      b.getChildMeshes(true, (m) => m.name.startsWith('embleme')).forEach((m) => m.setEnabled(false))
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
        const long = longueurVehicule(r, genre)
        // Sa rame a des wagons différents : chacun garde son rang, que la locomotive tire ou pousse.
        const k = restes.findIndex((x) => x.racine.name === genre)
        const objet = sienne(r.id) ? liste[locoDevant ? i : liste.length - 1 - i]! : restes.splice(k, 1)[0]!
        const a = poseDuTrain(p.reseau, r, recul + long * 0.22)
        const z = poseDuTrain(p.reseau, r, recul + long * 0.78)
        const centre = poseSur(p.reseau.segments.get(endroit(p.reseau, r, recul + long / 2).seg)!, endroit(p.reseau, r, recul + long / 2).s)
        objet.racine.position.copyFrom(auSol((a.x + z.x) / 2, (a.y + z.y) / 2, centre.z + 8))
        const cap = Math.atan2(a.y - z.y, a.x - z.x)
        objet.racine.rotation.set(0, tourner((cap * 180) / Math.PI) + (locoDevant ? 0 : Math.PI), 0)
        objet.racine.rotation.z = Math.atan2((a.z - z.z) * U, long * 0.56 * U) * (locoDevant ? 1 : -1)
        objet.rouler(r.vitesse * dt * U * (locoDevant ? 1 : -1))
        const n = siegesDessines(genre, r.vehicules.length, sienne(r.id))
        dessinerPassagers(`${r.id}#${liste.indexOf(objet)}`, objet.assis, r.aBord.slice(assis, assis + n), (j) => placeAssise(j, objet.gabarit ?? 1), tailleAssis(objet.gabarit ?? 1, sienne(r.id)))
        if (n > 0) {
          objet.assis.position.y = objet.assise ?? 3
          assis += n
        }
        recul += long
      })
      const fumee = fumees.get(r.id)
      if (fumee) fumee.emitRate = (r.vitesse > 5 ? 14 + r.vitesse / 5 : 5) * (vue !== 'table' && r === choisi() ? 0.35 : 1)
    }
    for (const [id, q] of quais) {
      dessinerPassagers(`quai#${id}`, q.attente, p.quais.filter((v) => v.de === id), (i) => [(i % 4) * 4 - 6, Math.floor(i / 4) * 2.6 - 1.2])
      if (fete) celebrer(fete, q.attente)
    }
    if (!fete) for (const m of marques) {
      const ouverte = p.aiguilles[m.aiguillage.id] ?? 0
      m.lumiere.forEach((l, i) => l.setEnabled(i === ouverte))
      const bloque = aiguillageBloque(p, m.aiguillage.id)
      m.bouton.material = peinture(scene, bloque ? '#b9b4a8' : '#fbf1d8')
    }
    if (!repere) {
      repere = new TransformNode('repere', scene)
      const fleche = rouleau(scene, '#ffd54a', 4.5, 4, { parent: repere, haut: 0.1, pans: 4 })
      fleche.rotation.x = Math.PI
      fleche.isPickable = false
      ;(fleche.material as PBRMaterial).emissiveColor = Color3.FromHexString('#7a6420')
    }
    const joueurs = p.rames.filter((r) => r.pilote === 'joueur')
    repere.setEnabled(joueurs.length > 1 && vue === 'table')
    // Pendant la fête, rien devant les visages.
    if (fete) for (const lettre of lettres.values()) lettre.setEnabled(false)
    else for (const [id, lettre] of lettres) {
      const r = p.rames.find((x) => x.id === id)!
      const ou = poseDuTrain(p.reseau, r, longueurDe(r) / 2)
      lettre.position.copyFrom(auSol(ou.x, ou.y, ou.z + 105))
      // Dans la cabine, la lettre de son propre train boucherait la vue.
      lettre.setEnabled(!(vue === 'cabine' && r === choisi()))
    }
    if (joueurs.length > 1) {
      const r = choisi()
      const milieu = poseDuTrain(p.reseau, r, longueurDe(r) / 2)
      repere.position.copyFrom(auSol(milieu.x, milieu.y, milieu.z + 185))
    }
    ciel.animer(o.calme ? 0 : dt)
    if (!o.calme && !o.fige) nature.animer(dt)
    const venus = arrivees(p, aQuai)
    aQuai = venus.aQuai
    venus.gares.forEach(vie.saluer)
    vie.animer(dt)
    const menee = objets.get(choisi().id)?.find((x) => x.phare)
    if (menee && phare.intensity > 0) {
      const m = menee.racine.computeWorldMatrix(true)
      phare.position = Vector3.TransformCoordinates(menee.phare!.position, m)
      phare.direction = Vector3.TransformNormal(new Vector3(1, -0.16, 0), m).normalize()
    }
  }

  // Le miroir de l'eau, seulement au niveau le plus fin.
  const miroirs: MirrorTexture[] = []
  // Rien de ce qui se reflète ne bouge, sauf l'œil et les nuages, très lents : le miroir ne se refait que pour eux.
  let reflet = { vue: '', brume: -1, age: 0, prete: false }
  const refleter = (dt: number) => {
    if (!miroirs.length) return
    const vueCamera = oeil(camera)
    reflet.age += dt
    if (reflet.prete && reflet.vue === vueCamera && reflet.brume === scene.fogDensity && reflet.age < 0.25) return
    reflet = { vue: vueCamera, brume: scene.fogDensity, age: 0, prete: reflet.prete || scene.isReady(false) }
    for (const m of miroirs) m.resetRefreshCounter()
  }
  const miroiter = () => {
    while (miroirs.length) miroirs.pop()!.dispose()
    for (const eau of nature.eaux) {
      const m = eau.material as PBRMaterial
      m.reflectionTexture = null
      if (socle.qualite !== 'maximum') continue
      const miroir = new MirrorTexture('miroir', 512, scene, true)
      miroir.mirrorPlane = new Plane(0, -1, 0, eau.position.y)
      miroir.renderList = [ciel.dome, ...fixes, ...vie.fixes, ...nature.reflets]
      miroir.level = 0.85
      miroir.refreshRate = 0
      m.reflectionTexture = miroir
      miroirs.push(miroir)
    }
  }

  // La pluie et la neige se gardent d'une fois sur l'autre : hors de la scène, elles ne coûtent rien.
  const averses = new Map<Ambiance, ParticleSystem>()
  let pluie: ParticleSystem | null = null
  const averse = (a: Ambiance): ParticleSystem | null => {
    // Sous terre et dans l'espace, rien ne tombe et aucune feuille ne vole.
    const tombe = (a === 'pluie' || a === 'neige') && Boolean(temps().mouille || temps().neige)
    const vole = a === 'vent' && theme !== 'metro' && theme !== 'espace'
    if (o.calme || !(tombe || vole)) return null
    let f = averses.get(a)
    if (!f) {
      f = precipitations(scene, a, socle.qualite, camera.target.clone())
      scene.removeParticleSystem(f)
      averses.set(a, f)
    }
    return f
  }
  /** Tout refaire : à l'ouverture, et quand le niveau de rendu descend. */
  const mettreEffets = () => {
    const t = temps()
    effets?.detruire()
    const halos = scene.meshes.filter((m): m is Mesh => LUMINEUX.test(m.name))
    effets = creerEffets(scene, camera, ciel.soleil, casters, { qualite: socle.qualite, nuit: t.nuit, rayons: t.rayons, halos })
    nature.regler(socle.qualite)
    for (const f of averses.values()) f.dispose(false)
    averses.clear()
    pluie = null
    // Une lumière de moins à prévoir, c'est un calcul plus court à préparer : juste celles de ce niveau.
    const reg = registre(scene)
    reg.lumieres = scene.lights.length
    reg.sobre = socle.qualite !== 'maximum'
    for (const m of scene.materials) if (m instanceof PBRMaterial) m.maxSimultaneousLights = lumieres(reg)
  }

  /**
   * Les lampes restent dans la scène, à force nulle le jour : les allumer changeait le nombre de lumières, et chaque
   * matière refaisait son calcul d'un coup. L'image se figeait plusieurs secondes au premier soir. Au niveau économe,
   * chaque lumière se paie trop cher en chaque point : elles ne s'y allument que le soir.
   */
  const allumerLampes = () => {
    const { nuit } = temps()
    const voulues = nuit > 0.3
    for (const l of [phare, ...lanternes]) {
      // Une lumière par quai coûte cher en chaque point : au niveau le plus fin seulement.
      l.setEnabled(socle.qualite === 'maximum' || (l === phare && (voulues || socle.qualite === 'allege')))
      l.intensity = voulues ? (l === phare ? 6000 : 420) * nuit : 0
    }
  }
  /** Le temps choisi : ciel, lumière, matières, lampes et effets. */
  const habiller = () => {
    const t = temps()
    reflet.prete = false
    const reg = registre(scene)
    // L'appareil a pu descendre d'un cran : ce qui naît ensuite suit.
    reg.sobre = socle.qualite !== 'maximum'
    reg.vernis = !reg.sobre
    Object.assign(reg.etat, { neige: t.neige, mouille: t.mouille, nuit: t.nuit })
    ciel.appliquer(ambiance, centre, t)
    brumer()
    detacher()
    for (const m of reg.matieres.values()) {
      const { rugosite } = m.metadata as { rugosite: number }
      m.roughness = mouillee(rugosite, t.mouille)
      if (socle.qualite !== 'maximum' && m.clearCoat.isEnabled) m.clearCoat.isEnabled = false
    }
    allumer(scene, t.nuit)
    allumerLampes()
    for (const f of fumees.values()) teinterFumee(f, t.nuit)
    effets?.regler({ nuit: t.nuit, rayons: t.rayons })
    const suivante = averse(ambiance)
    if (suivante !== pluie) {
      if (pluie) scene.removeParticleSystem(pluie)
      if (suivante) {
        // Sans les gouttes de la dernière fois, restées là où l'on regardait alors.
        suivante.reset()
        scene.addParticleSystem(suivante)
      }
      pluie = suivante
    }
  }

  /** À l'ouverture, il pleut ou il neige déjà : rien à montrer en attendant. */
  const tomber = () => {
    if (pluie) for (let i = 0; i < TOURS_DE_PLUIE; i++) pluie.animate(true)
  }

  scene.onPointerObservable.add((info) => {
    // Deux appuis rapprochés sont pour Babylon un double appui, même sur deux aiguillages : le second compte aussi.
    if (fete || (info.type !== PointerEventTypes.POINTERTAP && info.type !== PointerEventTypes.POINTERDOUBLETAP)) return
    // Le bouton le plus proche du doigt, dans un rayon généreux : viser à côté compte encore.
    const r = toile.getBoundingClientRect()
    const x = info.event.clientX - r.left
    const y = info.event.clientY - r.top
    let choisi: { id: string; d: number; disque: number } | null = null
    const flanc = camera.getDirection(Vector3.Right()).scale(RAYON_BOUTON)
    const bords = projeter(marques.map((m) => [m.aiguillage.id, m.bouton.position.add(flanc)]))
    for (const [id, pt] of Object.entries(projeter(marques.map((m) => [m.aiguillage.id, m.bouton.position])))) {
      const d = Math.hypot(pt.x - x, pt.y - y)
      if (d < 44 && (!choisi || d < choisi.d)) choisi = { id, d, disque: Math.hypot(bords[id]!.x - pt.x, bords[id]!.y - pt.y) }
    }
    // Une vache, une mare, un moulin répond, s'il est là, et s'il n'y a rien à conduire sous le doigt.
    const cible = choisi
    const permis = cible ? (d: number) => coinMieuxVise(d, cible.d, cible.disque) : undefined
    const voix = vie.toucher(x, y, (p) => projeter([['p', p]])['p']!, permis)
    if (voix) o.entendre?.(voix)
    else if (cible) o.aiguillage(cible.id)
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

  const dessiner = (dt: number) => {
    // Ce que l'on voit ne change qu'au moment de dessiner, de tout le temps passé depuis la dernière fois.
    animer(dt)
    suivre(dt)
    // La distance change avec le doigt, et avec la forme de l'écran.
    brumer()
    refleter(dt)
    effets?.rafraichir()
    if (pluie) (pluie.emitter as Vector3).set(camera.target.x, 0, camera.target.z)
    // Le net est sur ce qu'on regarde ; d'en haut, tout le jeu reste net.
    effets?.nettete(vue === 'suivre' ? Vector3.Distance(camera.position, camera.target) : null)
    retenir()
  }
  moteur.resize()
  // La locomotive et les wagons existent avant les ombres et les halos.
  animer(0)
  miroiter()
  definirVue('table')
  mettreEffets()
  habiller()
  tomber()
  socle.tourner({
    chaqueTour: o.image,
    dessiner,
    taille: () => {
      if (vue === 'table') orienter()
    },
    alleger: () => {
      miroiter()
      mettreEffets()
      habiller()
      tomber()
    },
  })

  /** Pour les parcours : ce que l'on voit de sa locomotive et de la voie, en points de la toile (pixels CSS). */
  const scruter = () => {
    const p = partie()
    const loco = objets.get(choisi().id)!.find((x) => x.loco)!
    const siens = new Set<AbstractMesh>(loco.maillages)
    for (const m of siens) m.computeWorldMatrix(true)
    const coins = [...siens].flatMap((m) => m.getBoundingInfo().boundingBox.vectorsWorld)
    const ecran = Object.values(projeter(coins.map((v, i) => [String(i), v])))
    const xs = ecran.map((e) => e.x)
    const ys = ecran.map((e) => e.y)
    const emprise = { gauche: Math.min(...xs), droite: Math.max(...xs), haut: Math.min(...ys), bas: Math.max(...ys) }
    const vise = (x: number, y: number) => Boolean(scene.pick(x, y, (m) => siens.has(m))?.hit)
    /** La part de l'image que sa propre locomotive occupe. */
    let prise = 0
    for (let i = 0; i < 12; i++) for (let j = 0; j < 16; j++) if (vise(((i + 0.5) * toile.clientWidth) / 12, ((j + 0.5) * toile.clientHeight) / 16)) prise++
    const train: Array<{ x: number; y: number }> = []
    const autour: Array<{ x: number; y: number }> = []
    const [large, haut] = [emprise.droite - emprise.gauche, emprise.bas - emprise.haut]
    for (let i = -4; i <= 16; i++) {
      for (let j = -4; j <= 16; j++) {
        const point = { x: emprise.gauche + (large * i) / 12, y: emprise.haut + (haut * j) / 12 }
        if (vise(point.x, point.y)) train.push(point)
        else if (i < 0 || j < 0 || i > 12 || j > 12) autour.push(point)
      }
    }
    // Le dessus des rails, et le sol à côté, tout le long de la voie.
    const bords = [...p.reseau.segments.values()].flatMap((seg) =>
      Array.from({ length: Math.floor(seg.longueur / 60) }, (_, i) => {
        const q = poseSur(seg, i * 60 + 30)
        const c = (q.cap * Math.PI) / 180
        const a = (lat: number, h: number) => auSol(q.x - Math.sin(c) * lat, q.y + Math.cos(c) * lat, q.z + h)
        return [a(18, 12), a(48, 0)] as const
      }),
    )
    const voie = Object.values(projeter(bords.map(([a], i) => [String(i), a])))
    const sol = Object.values(projeter(bords.map(([, b], i) => [String(i), b])))
    return { emprise, part: prise / 192, train, autour, voie, sol }
  }

  return {
    // Un appui qui change ce que l'on voit n'attend pas la fin d'une pause.
    definirVue: (v) => {
      definirVue(v)
      socle.redessiner()
    },
    scruter,
    choisir: (id) => {
      rameChoisie = id
    },
    feter: (f) => {
      fete = f
      vue = 'fete'
      camera.detachControl()
      camera.minZ = 1
      camera.fov = 0.8
      camera.lowerRadiusLimit = camera.upperRadiusLimit = null
      camera.lowerBetaLimit = camera.upperBetaLimit = null
      brumer()
      detacher()
      // Le panneau de la gare passait devant ceux qui sautent.
      for (const q of quais.values()) q.blason.setEnabled(false)
      // Plus rien à toucher : les boutons des aiguillages et la voie allumée laissent la place.
      for (const m of marques) for (const x of [m.bouton, ...m.lumiere]) x.setEnabled(false)
      for (const x of [...objets.values()].flat()) x.visage?.sourire(true)
      // Toute la table est de la fête.
      for (const g of quais.keys()) vie.saluer(g)
      socle.redessiner()
    },
    definirAmbiance: (a) => {
      ambiance = a
      habiller()
      socle.redessiner()
    },
    detruire() {
      socle.arreter()
      effets?.detruire()
      // Hors de la scène, l'averse qui ne tombe pas ne partirait pas avec elle.
      for (const f of averses.values()) f.dispose(false)
      mesures.dispose()
      socle.detruire()
    },
    sonde: () => ({
      // Les bonshommes de son train, véhicule par véhicule, et les têtes qu'on voit à l'image, de tout près.
      assis: (objets.get(choisi().id) ?? []).map((o) => o.assis.getChildren().length),
      devantOeil: (objets.get(choisi().id) ?? []).flatMap((o) => o.assis.getChildren()).filter((b) => {
        const corps = b as TransformNode
        const tete = corps.getAbsolutePosition().add(new Vector3(0, 2.75 * corps.scaling.y, 0))
        const loin = profondeur(tete)
        if (loin <= 0 || loin > 30) return false
        const { x, y } = projeter([['t', tete]])['t']!
        return x >= 0 && x <= toile.clientWidth && y >= 0 && y <= toile.clientHeight
      }).length,
      ...(contenu ? { iso: { choses: [...contenu.choses(), ...vie.choses(fiche!.monde.annonces)], modele: fiche!.monde.modele, train: fiche!.monde.train.filter((_, i) => objets.get(choisi().id)?.[i]?.maillages.some((m) => m.isEnabled())) } } : {}),
      ...(fete ? { fete: {
        genre: fete.genre,
        temps: fete.temps,
        duree: fete.duree,
        sauts: [...quais.values()].flatMap((q) => q.attente.getChildren().map((b) => (b as TransformNode).position.y)),
        visage: projeter([['v', (objets.get(fete.heros)!.find((x) => x.loco)!.racine.getChildren((n) => n.name === 'visage')[0] as TransformNode).getAbsolutePosition()]])['v']!,
        panneaux: [...quais.values()].filter((q) => q.blason.isEnabled()).length,
        camera: camera.position.asArray(),
      } } : {}),
      vie: vie.coins().map(({ ou, bords, ...c }) => ({
        ...c,
        ...projeter([['c', ou]])['c']!,
        entier: Object.values(projeter(bords.map((p, i) => [String(i), p]))).every((p) => p.x >= 0 && p.x <= toile.clientWidth && p.y >= 0 && p.y <= toile.clientHeight),
      })),
      fumees: fumees.size,
      debit: fumees.get(choisi().id)?.emitRate ?? 0,
      images: socle.images,
      vue,
      qualite: socle.qualite,
      ambiance,
      decor: { theme, genres: nature.genres },
      ips: socle.ips,
      // Ce qui, de la couleur de la cible, arrive à l'œil à travers la brume (brume au carré de Babylon).
      voile: Math.exp(-((scene.fogDensity * Vector3.Distance(camera.position, camera.target)) ** 2)),
      triangles: Math.round(scene.getActiveIndices() / 3),
      appels: mesures.drawCallsCounter.current,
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
