/**
 * La vue « En relief » dessinée par Babylon, en chantier (issue 646) : la voie, ses pièces particulières, ses piliers,
 * son tunnel, le train qui roule, le pays autour, décors posés à la main et jouets compris, le jour et la nuit, le jeu
 * de la gare, de quoi nourrir la petite carte, la partition et le pupitre, et la cabine (`cabine.ts`). Les clochettes
 * dessinées viendront ; la vue de `src/trois` reste la vraie.
 */
import '@babylonjs/core/Culling/ray'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import '@babylonjs/core/Cameras/Inputs/arcRotateCameraPointersInput'
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { avancerPartiel, echantillonner, emprise, longueurElement, longueurTotale, tracer, type Catalogue, type Circuit } from '../domaine/circuit'
import { placerCoffret } from '../domaine/coffret'
import type { Allure, Cran } from '../domaine/conduite'
import { placerDecor } from '../domaine/decor'
import { situerAvec, type DecorPose } from '../domaine/decor-pose'
import { arretEnGare, ecartAuQuai } from '../domaine/gare'
import { MODELE_DEFAUT, type ModeleLoco } from '../domaine/locomotives'
import { MATERIEL_VIDE, type GenreVehicule, type Materiel } from '../domaine/materiel'
import { choisirClochettes, type Melodie } from '../domaine/melodie'
import type { Inventaire } from '../domaine/pieces'
import { niveaux, type Regard } from '../domaine/relief'
import { creerServiceGare, type EtatGare } from '../domaine/service-gare'
import { piecesSonores } from '../domaine/sons'
import { appuisPoses } from '../domaine/validation'
import { creerCiel } from '../jeu/rendu/ciel'
import { creerEffets, type Effets } from '../jeu/rendu/effets'
import { allumer, auSol, figer, peinture, registre, U } from '../jeu/rendu/outils'
import type { Qualite } from '../jeu/rendu/qualite'
import { coudre, DESSUS } from '../jeu/rendu/voie'
import { HABITS } from '../vues/couleurs'
import { creerCabine } from './cabine'
import { ouvrir, type Point3 } from './cadrage'
import { creerConduite, type Conduite, type Oreille } from './conduite'
import { brumeVue, creerAverses, habillerMeteo, tempsDe } from './meteo'
import type { Meteo } from '../jeu/ambiance'
import { creerNature } from './nature'
import { creerPaysage } from './paysage'
import { aLEcran, bienVue, commandesPosees, type Projection, type Rectangle } from './bien-vue'
import { donnerSurprises, placerSurprise, type GenreSurprise } from '../domaine/surprises'
import { montrerSurprises } from './surprendre'
import { TRIANGLES, viseeDe } from './surprises'
import { creerSocle } from './socle'
import { creerTrain } from './train'
import { coinsDesPieces, habiller as habillerPieces, piecesPosees, pilier, tissu, tunnel } from './voie'
import { derriereUneButte, sautVu, viser, type CoinVivant } from './vie'

export interface OptionsRelief {
  /** Mouvements réduits : ni nuages, ni tangage, ni fumée. Le train ne roule que si on le demande. */
  calme?: boolean
  /** Les mouvements du train qu'on garde. */
  animations?: { penche: boolean; secousses: boolean; fumee: boolean }
  modele?: ModeleLoco
  /** La couleur du profil qui joue (issue 17). */
  robe?: string
  /** Les véhicules que la famille a comptés ; rien de compté : le train de toujours. */
  materiel?: Materiel
  nuit?: boolean
  meteo?: Meteo
  /** La caisse : elle dit si c'est un pilier ou un tunnel qui tient chaque bout de pont. */
  caisse?: Inventaire
  /** Les décors posés à la main, et le circuit sous lequel ils sont gardés quand des rails ont été échangés. */
  decors?: DecorPose[]
  origine?: Circuit
  /** Les tunnels à poser dans le paysage ; un seul d'ordinaire. */
  tunnels?: number
  /** L'angle choisi dans l'autre vue, à retrouver dans celle-ci ; sans lui, le cadrage d'ouverture. */
  regard?: Regard | null
  /** D'où l'on regarde à l'ouverture : d'en haut (`ensemble`, sans rien dire), ou dans la locomotive. */
  vue?: VueRelief
  /** La « vue douce » dans la locomotive. */
  douce?: boolean
}

export type VueRelief = 'ensemble' | 'locomotive'

/** Ce que la scène dit d'elle-même aux parcours de test. */
export interface SondeRelief {
  images: number
  /** Tout ce qui se dessine a ses matières prêtes ; avant, Babylon passe sans rien dire ce qui ne l'est pas. */
  prete: boolean
  ips: number
  qualite: Qualite
  dessin: { appels: number; triangles: number; maillages: number }
  /** Des points de bois nu par niveau, et le milieu des appuis, projetés en pixels CSS. */
  reperes: [string, number, number][]
  recul: number
  nuit: boolean
  meteo: Meteo
  /** Combien de gouttes, de flocons ou de feuilles sont en l'air. */
  averse: number
  vue: VueRelief
  /** Dans la locomotive : le champ en degrés, l'horizon de 0 (en haut) à 1, et le coup d'œil vers le quai de 0 à 1. */
  cabine: { douce: boolean; champ: number; horizon: number; coupOeil: number } | null
  /** Le point regardé, et de combien il peut s'éloigner du milieu, en millimètres. */
  cible: { x: number; y: number; portee: number }
  gare: EtatGare | null
  /** La surprise du paysage, s'il y en a une : ce qu'on en voit, de 0 à 1, où elle est et la place qu'elle prend, en pixels CSS. */
  surprise: { genre: GenreSurprise; part: number; x: number; y: number; cadres: Rectangle[] } | null
  /** Le train, lu sur les objets dessinés : vitesse et chemin en millimètres, et chaque véhicule projeté en pixels CSS. */
  /** Ce que le pays montre, projeté en pixels CSS, et ce qui y bouge ; `sautPx` : le saut des bêtes, en pixels. */
  paysage: { reperes: [string, number, number][]; betes: number; vache: number; elan: { ferme: number; vache: number }; sautPx: number; ailes: number; canards: number; surLeQuai: number; enMontee: number; signal: boolean }
  train: { vitesse: number; distance: number; vehicules: { genre: GenreVehicule; x: number; y: number; tangage: number; roue: number }[] } | null
}

export interface Relief {
  /** Passe d'en haut à la cabine, et retour : le train garde sa place. */
  definirVue: (vue: VueRelief) => void
  definirDouce: (douce: boolean) => void
  /** Arrêt, doucement ou vite : le train y vient progressivement. */
  definirAllure: (a: Allure) => void
  /** Le jour ou la nuit, sans rien reconstruire : le train garde sa place, et l'œil la sienne. */
  definirNuit: (nuit: boolean) => void
  /** Beau temps, pluie, neige, brouillard ou vent, sans rien reconstruire non plus. */
  definirMeteo: (meteo: Meteo) => void
  /** Recadre tout le circuit, comme à l'ouverture : en douceur, ou d'un coup quand les mouvements sont réduits. */
  toutVoir: () => void
  /** Reçoit `true` quand l'image n'est plus celle de l'ouverture, `false` quand elle l'est de nouveau. */
  ecouterVue: (ecoute: (bougee: boolean) => void) => void
  /** « Va à la gare », et la vue avec lui si la gare ou la locomotive est hors de l'image. `false` : pas de gare, ou il y va déjà. */
  allerALaGare: () => boolean
  /** Le levier reprend la main sur un train envoyé à la gare. */
  reprendre: () => void
  /** Le cran de la manette du poste de conduite ; `null` : ce sont les trois boutons qui commandent. */
  definirManette: (cran: Cran | null) => void
  /** La vitesse et la vitesse conseillée, en millimètres par seconde, à chaque image : pour le compteur. */
  ecouterPupitre: Conduite['ecouterPupitre']
  /** Où est la locomotive, vue d'en haut, en millimètres : à chaque image. */
  ecouterPosition: Conduite['ecouterPosition']
  /** Le point de la voie devant le quai ; `null` sans arrêt en gare. */
  quai: { x: number; y: number } | null
  /** L'air que le train joue en roulant ; `null` : aucun. Les clochettes elles-mêmes ne se voient pas encore. */
  definirMelodie: (melodie: Melodie | null) => void
  ecouterClochettes: Conduite['ecouterClochettes']
  /** Un panneau couvre l'image : ce qui est pris en haut (boutons), en bas (panneau) et à gauche, en pixels. Le circuit se cadre dans ce qui reste. */
  couvrir: (haut: number, bas: number, gauche?: number) => void
  ecouterBruits: (oreille: Oreille | null) => void
  /** Ce qui se voit quand on siffle : un sursaut, et un jet de vapeur s'il y en a. */
  avertir: () => void
  /** D'où l'on regarde, si l'on a bougé la vue ; `null` : c'est le cadrage d'ouverture. */
  regard: () => Regard | null
  /** Reçoit le jeu de la gare à chaque changement, et tout de suite son état du moment (`null` : pas d'arrêt en gare). `arrive` : le train qu'on y envoyait vient de s'arrêter. */
  ecouterGare: (ecoute: (etat: EtatGare | null, arrive: boolean) => void) => void
  /** Ce que ce point de la toile, en pixels CSS, touche dans le paysage. Chaque cible est au moins grande comme un doigt. */
  toucher: (x: number, y: number) => 'gare' | CoinVivant | null
  /** Les bêtes sautent, le moulin s'emballe, les canards filent. */
  reagir: (coin: CoinVivant) => void
  sonde: () => SondeRelief
  detruire: () => void
}

const versPlan = (p: Vector3) => ({ x: p.x / U, y: p.z / U, z: p.y / U })

const OUVERTURE = (50 * Math.PI) / 180
/** Le temps que met la vue à revenir sur tout le circuit, en secondes. */
const RETOUR = 0.6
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
/** Le pays en reçoit moins : la voie et le train restent ce qu'on voit d'abord. */
const LUEUR_PAYS = LUEUR_TRAIN.scale(0.45)
/** Phares et fenêtres allumés : un jaune chaud, que l'éclairage de la nuit ne doit pas délaver. Celles des maisons, petites et loin, brillent plus que celles du train. */
const FEUX = { lampe: new Color3(0.95, 0.67, 0.08), vitre: new Color3(0.78, 0.52, 0.06), maison: new Color3(1, 0.86, 0.18) }
/** Une ombre commence à cette distance de ce qui la porte, en centimètres : plus près, une face se ferait de l'ombre à elle-même. */
const JEU_OMBRE = 0.7
/** Les triangles d'une image au-delà desquels aucune surprise ne vient ; en marche, les ombres se redessinent aussi. */
const PLAFOND = { arret: 34_000, enMarche: 50_000 }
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
  let nuit = o.nuit ?? false
  let meteo = o.meteo ?? 'beau'
  const temps = () => tempsDe(meteo, nuit)

  // Ce qui doit tenir dans l'image : la voie, d'un bord à l'autre, et la place du train dessus.
  const coins = echantillonner(circuit, cat, 30).flatMap((p) => {
    const cap = (p.cap * Math.PI) / 180
    return [-1, 1].flatMap((cote) => [0, DESSUS + TRAIN].map((h) => auSol(p.x - (Math.sin(cap) * cote * largeur) / 2, p.y + (Math.cos(cap) * cote * largeur) / 2, p.z + h).asArray() as Point3))
  })
  // Ce que la famille a posé ; un passage à niveau posé à la main habille sa droite comme la pièce de la caisse.
  const situes = situerAvec(o.decors ?? [], circuit, cat, largeur, o.origine)
  const aLaMain = situes.map((d) => d.decor)
  const pieces = piecesPosees(circuit, cat, aLaMain.flatMap((d) => (d.genre === 'passage' ? [{ ...d, z: 0 }] : [])))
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
  const portants = appuisPoses(circuit, cat, o.caisse ?? {}, largeur)
  const appuis = portants.flatMap((p) => {
    reperes.push([p.par, auSol(p.x, p.y, p.z / 2)])
    return p.par === 'tunnel' ? tunnel(scene, violet, p, largeur) : pilier(scene, bleu, p, largeur)
  })
  if (appuis.length > 0) fixes.push(...figer(appuis))
  const particulieres = habillerPieces(scene, pieces, largeur)
  if (particulieres) fixes.push(particulieres)

  // Le pays autour de la voie. Un tunnel qui porte le pont n'est plus à poser dans le paysage.
  const decor = placerDecor(circuit, cat, largeur, Math.max(0, (o.tunnels ?? 1) - portants.filter((p) => p.par === 'tunnel').length), aLaMain)
  const e = emprise(circuit, cat, largeur)
  const buttes = decor.filter((d) => d.genre === 'tunnel')
  const jouets = placerCoffret(circuit, cat, largeur, decor)
  const pays = creerPaysage(scene, {
    decor,
    jouets,
    centre: { x: (e.minX + e.maxX) / 2, y: (e.minY + e.maxY) / 2 },
    taille: Math.max(e.largeur, e.profondeur, 400),
    nuit,
    calme: o.calme ?? false,
  })

  // Le tapis de jeu : un pré, plus clair que celui d'aujourd'hui, car l'herbe dessinée dessus l'assombrit.
  // Assez grand pour que son bord ne se voie pas, même au plus loin qu'on puisse reculer.
  const etendue = taille * 24
  const pre = MeshBuilder.CreateGround('pre', { width: etendue, height: etendue }, scene)
  pre.position.set(milieu.x, -0.05, milieu.z)
  pre.material = peinture(scene, '#86c878', { genre: 'sol', echelle: etendue / 22 })
  pre.receiveShadows = true
  const nature = creerNature(scene, {
    circuit,
    cat,
    largeur,
    decor,
    jouets,
    centre: { x: (e.minX + e.maxX) / 2, y: (e.minY + e.maxY) / 2 },
    taille: Math.max(e.largeur, e.profondeur, 400),
    sol: pre,
    nuit,
    calme: o.calme ?? false,
  })
  for (const m of [...fixes, pre]) {
    m.freezeWorldMatrix()
    m.isPickable = false
  }

  const garde = o.calme ? { penche: false, secousses: false, fumee: false } : (o.animations ?? { penche: true, secousses: true, fumee: true })
  const train = creerTrain(scene, circuit, cat, { ...garde, modele: o.modele ?? MODELE_DEFAUT, materiel: o.materiel ?? MATERIEL_VIDE, nuit, robe: o.robe })
  const roulants = train?.maillages ?? []
  // De temps en temps, une surprise ; aucune si les mouvements sont réduits, ou les secousses arrêtées dans « Au calme ».
  const surprises = donnerSurprises(montrerSurprises(scene), (genre, alea) => {
    const commandes = commandesPosees(toile)
    const image = { largeur: toile.clientWidth, hauteur: toile.clientHeight }
    return placerSurprise(genre, circuit, cat, largeur, decor, jouets, alea, (s) => bienVue(s, image, commandes, projeterMm))
  }, !garde.secousses)

  // Des voyageurs attendent sur le quai ; ils montent quand le train s'arrête devant eux, et d'autres arrivent quand il est reparti.
  const arret = train && arretEnGare(circuit, cat, decor)
  const service = train && arret !== null ? creerServiceGare(arret, train.tour, train.longueur) : null
  /** Les fichiers de la sonnette et de la clochette du rail suivent le même chemin que le train. */
  const passagesPoses = situes.flatMap(({ decor, rang }) => (decor.genre === 'passage' && rang !== undefined ? [rang] : []))
  const conduite = train && creerConduite(train, {
    service,
    arret,
    sonores: piecesSonores(circuit, echantillonner(circuit, cat, 6), cat, passagesPoses),
    clochettes: () => choisirClochettes(train.parcours, arret ?? 0, decor, longueurTotale(circuit, cat)).map((c) => c.place),
  })
  let direGare: (etat: EtatGare | null, arrive: boolean) => void = () => {}
  pays.vie.definirVoyageurs(service?.etat.attendent ?? 0, true)
  pays.placer()
  const rouler = (dt: number) => {
    const attendent = service?.etat.attendent
    const constat = conduite?.avancer(dt)
    if (!service || !constat) return
    if (service.etat.attendent !== attendent) {
      pays.vie.definirVoyageurs(service.etat.attendent)
      pays.placer()
    }
    if (constat.change) direGare(service.etat, constat.arrive)
  }
  /** Les ombres se refont à chaque image tant que le train roule ou qu'un voyageur monte. */
  const bouge = () => (train?.vitesse ?? 0) > 0 || (train?.sursaute ?? false) || pays.vie.voyageursEnMontee() > 0

  const ciel = creerCiel(scene)
  // Un grand circuit dépasse la table du jeu : le soleil recule d'autant, pour que toute la voie porte son ombre.
  const recul = Math.max(260, taille * 1.2)
  // La profondeur mesurée par les ombres : le circuit et son pays, pas toute la portée de l'œil. Sans cela, une maison ou un arbre, trop bas, n'aurait pas la sienne.
  const epaisseur = Math.min(recul - 1, taille * 1.2)
  ciel.soleil.shadowMinZ = recul - epaisseur
  ciel.soleil.shadowMaxZ = recul + epaisseur

  const camera = new ArcRotateCamera('camera', 0, 0, 100, milieu.clone(), scene)
  camera.fov = OUVERTURE
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
  camera.lowerRadiusLimit = 15
  camera.lowerBetaLimit = 0.05
  camera.upperBetaLimit = Math.PI / 2 - 0.05
  camera.wheelDeltaPercentage = 0.01
  // Deux doigts tiennent l'image : écartés, elle grossit d'autant ; glissés, elle les suit, sans élan. À la souris : le bouton droit, ou Ctrl ou Maj et le gauche.
  camera.useNaturalPinchZoom = true
  camera.mapPanning = true
  camera.panningInertia = 0
  camera.movement.input.inputMap.unshift({ source: 'pointer', button: 0, modifiers: { shift: true }, interaction: 'pan' })
  // On se promène au-dessus du circuit, jamais plus loin : une main qui balaie l'écran ne le perd pas.
  const portee = taille / 2
  const retenirCible = () => {
    const { target } = camera
    target.x = Math.max(milieu.x - portee, Math.min(milieu.x + portee, target.x))
    target.z = Math.max(milieu.z - portee, Math.min(milieu.z + portee, target.z))
  }
  camera.onAfterCheckInputsObservable.add(retenirCible)

  // Dans la locomotive, un second œil : celui d'en haut garde sa place pour le retour.
  const cabine = train && creerCabine(scene, train, o.modele ?? MODELE_DEFAUT, { aspect: () => toile.clientWidth / Math.max(1, toile.clientHeight), calme: o.calme })
  let dedans = o.vue === 'locomotive' && cabine !== null
  let douce = o.douce ?? false
  const oeil = () => (dedans ? cabine!.camera : camera)
  const quaiDessine = pays.reperes.find((r) => r.niveau === 'quai')?.point
  const placerCabine = (dt: number) => {
    if (!dedans || !cabine || !train) return
    cabine.placer(dt, service && arret !== null && quaiDessine ? { point: quaiDessine, ecart: ecartAuQuai(train.distance, arret, train.tour), montes: service.etat.montes, attendent: service.etat.attendent } : null)
  }
  /** La « vue douce » ne vaut que dans la locomotive. */
  const adoucir = () => {
    cabine?.definirDouce(douce)
    train?.definirDouce(dedans && douce)
  }
  const choisirOeil = () => {
    scene.activeCamera = oeil()
    cabine?.montrer(dedans)
    cabine?.definirNuit(nuit)
    adoucir()
    // La molette zoome la vue d'en haut : elle ne fait pas en plus défiler la page.
    if (dedans) camera.detachControl()
    else camera.attachControl(toile, false)
  }

  /** Tant que personne n'a tourné la vue, la voie remplit l'image : à l'ouverture, et à la rotation de l'appareil. */
  let touchee = false
  /** La vue d'ouverture pour la forme d'image du moment, et le chemin pour y revenir. */
  let repos = { cible: milieu.clone(), alpha: 0, beta: 0, recul: 100 }
  let retour: { depuis: typeof repos; part: number } | null = null
  const toucher = () => {
    // Dans la cabine, un doigt ne prend pas la vue d'en haut : elle se recadrera au retour.
    if (dedans) return
    touchee = true
    // Un doigt qui se pose reprend la main.
    retour = null
  }
  const vue = (): typeof repos => ({ cible: camera.target.clone(), alpha: camera.alpha, beta: camera.beta, recul: camera.radius })
  const poser = (v: typeof repos) => {
    camera.target.copyFrom(v.cible)
    camera.alpha = v.alpha
    camera.beta = v.beta
    camera.radius = v.recul
  }
  const bougee = () => {
    const tour = Math.abs(Math.sin((camera.alpha - repos.alpha) / 2)) + Math.abs(camera.beta - repos.beta)
    return tour > 0.02 || Math.abs(camera.radius / repos.recul - 1) > 0.02 || Vector3.Distance(camera.target, repos.cible) > taille * 0.01
  }
  let direVue: (bougee: boolean) => void = () => {}
  let vueDite = false
  const suivreVue = () => {
    const b = bougee()
    if (b === vueDite) return
    vueDite = b
    direVue(b)
  }
  const toutVoir = () => {
    touchee = false
    // L'élan d'un doigt ne contrarie pas le retour.
    camera.movement.resetRotationVelocity()
    camera.movement.resetPanVelocity()
    camera.movement.resetZoomVelocity()
    if (o.calme) poser(repos)
    else {
      // Par le plus court : une vue qui a fait trois tours ne les défait pas.
      camera.alpha = repos.alpha + Math.atan2(Math.sin(camera.alpha - repos.alpha), Math.cos(camera.alpha - repos.alpha))
      retour = { depuis: vue(), part: 0 }
    }
    suivreVue()
    socle.redessiner()
  }
  const revenir = (dt: number) => {
    if (!retour) return
    retour.part = Math.min(1, retour.part + dt / RETOUR)
    const { depuis, part } = retour
    const t = part * part * (3 - 2 * part)
    const entre = (a: number, b: number) => a + (b - a) * t
    poser({ cible: Vector3.Lerp(depuis.cible, repos.cible, t), alpha: entre(depuis.alpha, repos.alpha), beta: entre(depuis.beta, repos.beta), recul: entre(depuis.recul, repos.recul) })
    if (part === 1) retour = null
  }
  toile.addEventListener('pointerdown', toucher)
  toile.addEventListener('wheel', toucher, { passive: true })
  /** Ce que prennent les boutons du haut et un panneau du bas, en pixels, et de combien l'image monte pour se tenir entre les deux. */
  let couvert = { haut: 0, bas: 0, gauche: 0 }
  let montee = 0
  let ecartee = 0
  const cadrer = () => {
    const [l, h] = [toile.clientWidth, toile.clientHeight]
    if (l === 0 || h === 0) return
    const libre = Math.max(h * 0.12, h - couvert.haut - couvert.bas)
    montee = libre < h ? h / 2 - couvert.haut - libre / 2 : 0
    const large = Math.max(l * 0.2, l - couvert.gauche)
    ecartee = (l - large) / 2
    const { cible, recul, depuis } = ouvrir(coins, 2 * Math.atan((Math.tan(OUVERTURE / 2) * libre) / h), large / libre)
    camera.upperRadiusLimit = Math.max(taille * 4, recul * 2.5)
    repos = { cible: Vector3.FromArray(cible), alpha: Math.atan2(depuis[2], depuis[0]), beta: Math.acos(depuis[1]), recul }
    if (!touchee) {
      retour = null
      poser(repos)
    }
    camera.maxZ = Math.max(2600, (camera.upperRadiusLimit + taille) * 3.6)
    // Le ciel suit l'œil : même tout dézoomé, il doit rester derrière la voie.
    ciel.dome.scaling.setAll(camera.maxZ / 2600)
    pays.eloigner(camera.maxZ / 2600)
  }
  /** Vue de loin, la voie ne se perd pas dans la brume ; de près, les rails ne se battent pas pour la même place. */
  const regler = () => {
    if (dedans) {
      // Dans la cabine, tout est près : la brume ordinaire n'est pas plafonnée par le recul.
      scene.fogDensity = meteo === 'brouillard' ? brumeVue(meteo, temps(), camera.radius) : temps().brume * 0.4
      cabine!.camera.maxZ = camera.maxZ
      return
    }
    scene.fogDensity = brumeVue(meteo, temps(), camera.radius)
    camera.minZ = Math.max(0.5, camera.radius * 0.02)
    // Le sol suit les doigts : ce qu'un pixel couvre à la distance du point regardé ; vers le fond, le sol est vu de biais.
    camera.panningSensibility = Math.max(1, toile.clientHeight) / (2 * camera.radius * Math.tan(OUVERTURE / 2))
    // Un panneau à gauche : l'image glisse vers la droite de la moitié de ce qu'il prend.
    camera.targetScreenOffset.x = (ecartee * 2 * camera.radius * Math.tan(OUVERTURE / 2)) / Math.max(1, toile.clientHeight)
    camera.targetScreenOffset.y = (montee * 2 * camera.radius * Math.tan(OUVERTURE / 2)) / Math.max(1, toile.clientHeight)
    camera.panningAxis.set(1, Math.min(6, 1 / Math.cos(camera.beta) ** 2), 0)
  }

  const bois = fixes[0]?.name === 'voie' ? (fixes[0].material as PBRMaterial) : null
  const matieres = new Set([...fixes, ...pays.maillages, ...nature.maillages, ...roulants].map((x) => x.material as PBRMaterial))
  /** Le ciel, la lumière et ce que chaque matière en prend. Tout est écrit dans les deux sens : on passe du jour à la nuit et retour. */
  const eclairer = () => {
    registre(scene).etat.nuit = temps().nuit
    ciel.appliquer(nuit ? 'nuit' : meteo, milieu)
    habillerMeteo(scene, temps())
    ciel.soleil.position = milieu.subtract(ciel.soleil.direction.scale(recul))
    // La nuit, la voie et ses appuis prennent mieux la lune que l'herbe : on la suit des yeux, avec ses couleurs.
    // La lumière du ciel est bleue : la voie est un peu réchauffée, pour que son bois garde le miel de la légende.
    if (bois) bois.albedoColor = nuit ? new Color3(1, 0.78, 0.5) : new Color3(1.05, 0.86, 0.6)
    allumer(scene, temps().nuit)
    scene.ambientColor = nuit ? Color3.White() : Color3.Black()
    const laque = LAQUE[nuit ? 'nuit' : 'jour']
    for (const m of matieres) {
      const { genre, train: eclaire } = m.metadata as { genre: string; train?: boolean }
      if (genre === 'laque' || genre === 'mat') {
        m.albedoColor = laque.teinte.clone()
        // Un vernis de jouet, pas un miroir : sans cela, le tablier noir de la vapeur se peint en gris au soleil.
        m.metallicF0Factor = 0.5
        m.directIntensity = laque.soleil
        m.environmentIntensity = laque.ciel
        m.ambientColor = !nuit ? Color3.Black() : eclaire ? LUEUR_TRAIN : LUEUR_PAYS
      } else if (genre === 'lampe' || genre === 'vitre') {
        if (nuit) m.emissiveColor = FEUX[genre === 'vitre' && !eclaire ? 'maison' : genre]
        m.directIntensity = m.environmentIntensity = nuit ? 0.3 : 1
      } else if (genre !== 'eau' && genre !== 'nuage') m.directIntensity = m.environmentIntensity = nuit ? ECLAT_NUIT : 1
    }
  }
  eclairer()
  // Les phares ont un halo ; les fenêtres s'allument sans, pour rester nettes de près.
  const halos = roulants.filter((m) => /^lampe\//.test(m.material?.name ?? ''))

  // Comme les surprises, rien ne tombe si les mouvements sont réduits, ou les secousses arrêtées dans « Au calme ».
  const averses = creerAverses(scene, () => (dedans ? cabine!.camera.globalPosition : camera.target), { anime: garde.secousses && !o.calme, taille, qualite: () => socle.qualite })
  let effets: Effets | null = null
  const habiller = () => {
    effets?.detruire()
    for (const m of registre(scene).matieres.values()) {
      m.maxSimultaneousLights = 1
      if (socle.qualite !== 'maximum' && m.clearCoat.isEnabled) m.clearCoat.isEnabled = false
    }
    const portent = new Set([...fixes, ...[...pays.maillages, ...roulants].filter((m) => (m.metadata as { ombre: boolean }).ombre)])
    // Les effets ne lisent la cible de l'œil que pour les rayons du soir, coupés ici.
    effets = creerEffets(scene, oeil() as ArcRotateCamera, ciel.soleil, portent, { qualite: socle.qualite, nuit: temps().nuit, rayons: false, halos: halos as Mesh[], fixe: true, eclat: nuit, portee: camera.upperRadiusLimit! + taille })
    const ombres = ciel.soleil.getShadowGenerator() as ShadowGenerator | null
    if (ombres && socle.qualite !== 'maximum') ombres.bias = JEU_OMBRE / (2 * epaisseur)
    effets.nettete(null)
    effets.suivreOmbres(bouge())
  }

  moteur.resize()
  cadrer()
  averses.definir(meteo)
  if (o.regard) {
    touchee = true
    camera.target.copyFrom(auSol(o.regard.cible.x, o.regard.cible.y, o.regard.cible.z))
    camera.setPosition(auSol(o.regard.oeil.x, o.regard.oeil.y, o.regard.oeil.z))
  }
  choisirOeil()
  placerCabine(0)
  regler()
  habiller()
  // Babylon donne le focus à l'image au premier appui : sans cela, la page défilait pour la montrer et l'appui se perdait.
  toile.focus = (options) => HTMLElement.prototype.focus.call(toile, { ...options, preventScroll: true })
  // L'image ne se commande pas au clavier : elle n'est pas un arrêt sur le chemin de Tab. (Babylon y met 1 dès la scène créée.)
  moteur.canvasTabIndex = toile.tabIndex = -1
  socle.tourner({
    dessiner: (dt) => {
      // Le vent pousse les nuages.
      ciel.animer(o.calme ? 0 : meteo === 'vent' ? dt * 6 : dt)
      averses.suivre()
      rouler(dt)
      pays.animer(dt)
      nature.animer(dt)
      placerCabine(dt)
      surprises.avancer(dt, nuit, scene.getActiveIndices() / 3 + TRIANGLES <= PLAFOND[bouge() ? 'enMarche' : 'arret'])
      effets?.suivreOmbres(bouge())
      revenir(dt)
      regler()
      suivreVue()
    },
    taille: cadrer,
    alleger: () => {
      habiller()
      averses.refaire()
    },
  })

  /** Un point de la scène, en pixels CSS de la toile ; `z` passe 1 derrière l'œil. */
  const projeter = (p: Vector3) => Vector3.Project(p, Matrix.IdentityReadOnly, scene.getTransformMatrix(), oeil().viewport.toGlobal(toile.clientWidth, toile.clientHeight))
  /** La même, pour un point donné en millimètres, hauteur au milieu. */
  const projeterMm: Projection = ([x, haut, z]) => {
    const p = projeter(auSol(x, -z, haut))
    return p.z < 1 ? p : null
  }
  const dansLImage = (p: Vector3) => {
    const { x, y, z } = projeter(p)
    return z < 1 && x > 0 && y > 0 && x < toile.clientWidth && y < toile.clientHeight
  }
  /** Combien de pixels font 100 mm de haut, là où sont les bêtes, ou la vache posée à la main. */
  const pixelsPour100 = (coin?: CoinVivant) => {
    const pre = pays.reperes.find((r) => r.niveau === (coin === 'vache' ? 'animal' : 'betes'))?.point
    return pre ? Math.abs(projeter(pre).y - projeter(pre.add(new Vector3(0, 100 * U, 0))).y) : 0
  }

  return {
    definirVue: (v) => {
      const vers = v === 'locomotive' && cabine !== null
      if (vers === dedans) return
      dedans = vers
      choisirOeil()
      placerCabine(0)
      regler()
      habiller()
      socle.redessiner()
    },
    definirDouce: (d) => {
      if (d === douce) return
      douce = d
      adoucir()
      socle.redessiner()
    },
    definirAllure: (a) => {
      conduite?.definirAllure(a)
      socle.redessiner()
    },
    definirManette: (c) => {
      conduite?.definirManette(c)
      socle.redessiner()
    },
    ecouterPupitre: (f) => conduite?.ecouterPupitre(f),
    ecouterPosition: (f) => conduite?.ecouterPosition(f),
    quai: train && arret !== null ? train.parcours.position(arret) : null,
    definirMelodie: (m) => conduite?.definirMelodie(m),
    ecouterClochettes: (nom, f) => conduite?.ecouterClochettes(nom, f),
    couvrir: (haut, bas, gauche = 0) => {
      if (haut === couvert.haut && bas === couvert.bas && gauche === couvert.gauche) return
      couvert = { haut, bas, gauche }
      cadrer()
      socle.redessiner()
    },
    ecouterBruits: (f) => conduite?.ecouterBruits(f),
    avertir: () => {
      train?.siffler()
      socle.redessiner()
    },
    regard: () => (bougee() ? { oeil: versPlan(camera.position), cible: versPlan(camera.target) } : null),
    definirNuit: (n) => {
      if (n === nuit) return
      nuit = n
      eclairer()
      pays.definirNuit(n)
      nature.definirNuit(n)
      cabine?.definirNuit(n)
      train?.definirNuit(n)
      habiller()
      socle.redessiner()
    },
    definirMeteo: (m) => {
      if (m === meteo) return
      meteo = m
      eclairer()
      averses.definir(m)
      habiller()
      socle.redessiner()
    },
    toutVoir,
    ecouterVue: (f) => {
      direVue = f
      f(vueDite)
    },
    allerALaGare: () => {
      const quai = pays.reperes.find((r) => r.niveau === 'quai')?.point
      if (!dedans && service && [quai, train?.vehicules[0]?.racine.position].some((p) => p && !dansLImage(p))) toutVoir()
      if (!service?.demander()) return false
      direGare(service.etat, false)
      return true
    },
    reprendre: () => {
      if (service?.etat.route !== 'va') return
      service.liberer()
      direGare(service.etat, false)
    },
    ecouterGare: (f) => {
      direGare = f
      f(service?.etat ?? null, false)
    },
    toucher: (x, y) => {
      const cote = oeil().getDirection(Vector3.Right())
      return viser(x, y, pays.reperes, (point, rayon) => {
        const [milieu, bord] = [projeter(point), projeter(point.add(cote.scale(rayon * U)))]
        return milieu.z < 1 ? { x: milieu.x, y: milieu.y, rayon: Math.hypot(bord.x - milieu.x, bord.y - milieu.y) } : null
      }, service !== null, (p) => derriereUneButte(versPlan(oeil().globalPosition), versPlan(p), buttes))
    },
    reagir: (coin) => {
      pays.vie.reagir(coin, sautVu(pixelsPour100(coin)))
      socle.redessiner()
    },
    sonde: () => {
      const surprise = surprises.etat()
      const [sx, sy, sz] = surprise ? viseeDe(surprise) : [0, 0, 0]
      const vue = projeter(auSol(sx, -sz, sy))
      return {
        surprise: surprise && { genre: surprise.genre, part: surprise.part, x: Math.round(vue.x), y: Math.round(vue.y), cadres: aLEcran(surprise, projeterMm) ?? [] },
        images: socle.images,
        prete: scene.isReady(),
        ips: socle.ips,
        qualite: socle.qualite,
        dessin: { appels: mesures.drawCallsCounter.current, triangles: Math.round(scene.getActiveIndices() / 3), maillages: scene.meshes.length },
        reperes: reperes.map(([nom, p]) => [nom, Math.round(projeter(p).x), Math.round(projeter(p).y)]),
        paysage: {
          reperes: pays.reperes.map(({ niveau, point }) => [niveau, Math.round(projeter(point).x), Math.round(projeter(point).y)]),
          ...pays.vie.mouvements(),
          vache: pays.vie.sautDesVaches(),
          elan: pays.vie.elanDesBetes(),
          sautPx: (pixelsPour100() * pays.vie.mouvements().betes) / 100,
          surLeQuai: pays.vie.voyageursVisibles(),
          enMontee: pays.vie.voyageursEnMontee(),
          signal: pays.vie.signalVisible(),
        },
        recul: camera.radius / U,
        nuit,
        meteo,
        averse: averses.compte(),
        vue: dedans ? 'locomotive' : 'ensemble',
        cabine: dedans ? { douce, champ: Math.round((cabine!.camera.fov * 180) / Math.PI), horizon: cabine!.horizon, coupOeil: cabine!.coupOeil } : null,
        cible: { x: (camera.target.x - milieu.x) / U, y: (camera.target.z - milieu.z) / U, portee: portee / U },
        gare: service?.etat ?? null,
        train: train && {
          vitesse: train.vitesse,
          distance: train.distance,
          vehicules: train.vehicules.map((v) => {
            const q = projeter(v.racine.position.add(new Vector3(0, 2, 0)))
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
      averses.detruire()
      train?.detruire()
      mesures.dispose()
      socle.detruire()
    },
  }
}
