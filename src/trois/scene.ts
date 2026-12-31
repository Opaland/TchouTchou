import { PLANS_RA, type EtatRA } from '../domaine/ra'
import { derriereUneButte, sautVu, viser, type CoinVivant } from '../babylon/vie'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { StereoEffect } from 'three/examples/jsm/effects/StereoEffect.js'
import { USDZExporter } from 'three/examples/jsm/exporters/USDZExporter.js'
import { avancerPartiel, echantillonner, emprise, enBiais, longueurElement, longueurTotale, tracer, type Catalogue, type Circuit, type Pose } from '../domaine/circuit'
import { type Allure, approcher, conduire, conseillee, type Cran, creerParcours, devers, vitesseCible, VITESSES } from '../domaine/conduite'
import { croisees, SILENCE, type Melodie } from '../domaine/melodie'
import { creerClochettes } from './clochettes'
import { aQuai, arretEnGare, avancerVoyage, debutVoyage, ecartAuQuai, passages, retrouver, vitesseVersLeQuai, type Voyage } from '../domaine/gare'
import { placerDecor } from '../domaine/decor'
import { situerAvec, type DecorPose } from '../domaine/decor-pose'
import { locomotive as fiche, MODELE_DEFAUT, type ModeleLoco } from '../domaine/locomotives'
import { composerTrain, longueurTrain, MATERIEL_VIDE, voiePortante, type Materiel } from '../domaine/materiel'
import { APPROCHE_SONNETTE, dureeSonnette, franchit, piecesSonores, type PieceSonore } from '../domaine/sons'
import { NIVEAUX, niveaux } from '../domaine/relief'
import type { Inventaire } from '../domaine/pieces'
import { placerCoffret } from '../domaine/coffret'
import { donnerSurprises, placerSurprise, type GenreSurprise } from '../domaine/surprises'
import { adoucir, CHAMP } from '../domaine/vue-douce'
import { aLEcran, bienVue, commandesPosees, type Projection, type Rectangle } from '../babylon/bien-vue'
import { PLAFOND, TRIANGLES, viseeDe } from '../babylon/surprises'
import { montrerSurprises } from './surprises'
import { appuisPoses } from '../domaine/validation'
import { creerCoffret } from './coffret'
import { creerPays } from './decor'
import { fusionner, separerTeintes } from './fusion'
import { bande, EPAISSEUR, ouvrages } from './ouvrages'
import { DEPASSEMENT_ROUTE } from '../domaine/pieces'
import { GRAND_CIRCUIT, type Regard } from '../domaine/relief'
import { creerLocomotive, creerWagon, genreDessine, liberer, OEIL, reculsDeLaRame, type Vehicule } from './vehicules'

export type Vue = 'ensemble' | 'locomotive'

export interface OptionsScene {
  /** Mouvements réduits : ni tangage, ni fumée, ni décor animé. Le train roule quand même. */
  calme?: boolean
  /** Les mouvements du train qu'on garde. */
  animations?: { penche: boolean; secousses: boolean; fumee: boolean }
  /** Les décors posés à la main. */
  decors?: DecorPose[]
  /** Le circuit sous lequel ils sont gardés, quand des rails ont été échangés. */
  origine?: Circuit
  modele?: ModeleLoco
  nuit?: boolean
  allure?: Allure
  /** Les véhicules que la famille a comptés ; rien de compté : le train de toujours. */
  materiel?: Materiel
  /** Les tunnels à poser dans le paysage ; un seul d'ordinaire. */
  tunnels?: number
  /** La caisse : elle dit si c'est un pilier ou un tunnel qui tient chaque bout de pont. */
  caisse?: Inventaire
  /** Où en était le jeu quand on a quitté la vue : le train repart de là. */
  reprise?: Reprise
  /** L'angle choisi dans la nouvelle vue, à retrouver dans celle-ci ; sans lui, le cadrage d'ouverture. */
  regard?: Regard | null
  /** La « vue douce » dans la locomotive et dans le casque. */
  douce?: boolean
}

/** De quoi retrouver le train où on l'a laissé. */
export interface Reprise {
  distance: number
  /** La longueur d'un tour quand on a quitté la vue : les mesures des rails ont pu changer depuis. */
  tour: number
  vitesse: number
  aRoule: boolean
  voyage: Voyage
  /** Il glissait vers le quai : la scène refaite le sait dès sa première image. */
  glisse: boolean
}

/** Ce que la scène dit d'elle-même aux parcours de test, lu sur les objets réellement dessinés. */
export interface Sonde {
  /** Distance de l'œil à ce qu'il regarde, en mm, et étendue de la voie à l'écran, en pixels. */
  oeil: { recul: number; largeur: number; hauteur: number }
  /** Vitesse en millimètres par seconde, distance parcourue, longueur d'un tour. */
  vitesse: number
  distance: number
  tour: number
  /** Les rails à clochette et passages à niveau, sur le chemin du train. */
  sonores: PieceSonore[]
  /** Pente de la voie sous la locomotive, positive en montée. */
  pente: number
  /** Longueur de voie que le train peut occuper : le tour sur une boucle, les rails posés sinon. */
  voie: number
  /** Par véhicule, de la locomotive au dernier : ce qui est dessiné (marque posée avec la forme), cap et roulis de la caisse en degrés, angle des roues en radians. */
  vehicules: { genre: string; cap: number; roulis: number; secousse: number; roue: number }[]
  /** Hauteur de l'œil au-dessus du bas de la caisse de tête, en mm : dans la locomotive, elle ne change pas. */
  oeilSurCaisse: number
  /** Nombre de bouffées de fumée visibles. */
  fumee: number
  /** Force de l'éclairage des phares. */
  phares: number
  /** Points remarquables projetés à l'écran, en pixels CSS : rails par niveau, piliers, décor, fenêtres, locomotive, cheminée. */
  reperes: [string, number, number][]
  /** Coût de la dernière image, ombres comprises. */
  dessin: { appels: number; triangles: number }
  /** Les clochettes posées le long de la voie. */
  clochettes: number
  pointsClochettes: { x: number; y: number }[]
  /** Ce qui bouge dans le paysage quand on le touche. */
  /** De 0, le conducteur regarde la voie, à 1, il regarde le quai. */
  coupOeil: number
  paysage: { betes: number; sautPx: number; ailes: number; canards: number }
  /** Dans la locomotive : le champ de vision en degrés, et où tombe l'horizon, de 0 (en haut de l'image) à 1. */
  cabine: { douce: boolean; champ: number; horizon: number }
  /** La surprise du paysage, s'il y en a une : ce qu'on en voit, de 0 à 1, où elle est et la place qu'elle prend, en pixels CSS. */
  surprise: { genre: GenreSurprise; part: number; x: number; y: number; cadres: Rectangle[] } | null
  /** Le jeu de la gare : où s'arrêter, de combien la locomotive a dépassé le milieu du quai, et le voyage. `null` sans gare le long de la voie. */
  gare: (EtatGare & { arret: number; ecart: number; surLeQuai: number; enMontee: number; signal: boolean }) | null
}

export type EtapeGlisse = 'glisse' | 'arrive' | 'repris'

/** Où en est le jeu de la gare, pour l'écran. */
export interface EtatGare extends Voyage {
  tours: number
}

export interface Scene3D {
  /** Reçoit le jeu de la gare à chaque changement, et tout de suite son état du moment. Jamais appelé si le circuit n'a pas d'arrêt en gare. */
  ecouterGare: (ecoute: ((etat: EtatGare) => void) | null) => void
  /** « Va à la gare » : le train roule jusqu'au quai et s'y arrête tout seul. `false` : il redevient libre. */
  definirDestination: (gare: boolean) => void
  /** Vue d'ensemble : l'œil descend près du train et le suit ; `false` rend la vue d'avant. */
  definirDePres: (actif: boolean) => void
  /** Où est la locomotive, vue d'en haut, en millimètres : à chaque image. */
  ecouterPosition: (ecoute: ((x: number, y: number, cap: number) => void) | null) => void
  /** Le point de la voie devant le quai ; `null` sans arrêt en gare. */
  quai: { x: number; y: number } | null
  /** D'où l'on regarde le circuit en vue d'ensemble, si l'on a bougé la vue ; `null` : c'est le cadrage d'ouverture. */
  regard: () => Regard | null
  /** Où en est le jeu, pour le retrouver en revenant. */
  reprise: () => Reprise
  /** Un panneau couvre la vue d'ensemble : ce qui est pris en haut (boutons), en bas (panneau) et à gauche, en pixels. */
  couvrir: (haut: number, bas: number, gauche?: number) => void
  /** Les clochettes le long de la voie ; `null` : aucune. */
  definirMelodie: (melodie: Melodie | null) => void
  /** Le train vient de croiser une clochette : sa place et sa note. Chaque écoute a son nom, `null` la retire. */
  ecouterClochettes: (nom: string, ecoute: ((place: number, note: number) => void) | null) => void
  /** Le train passe devant la gare sans s'y arrêter. */
  ecouterPassage: (ecoute: (() => void) | null) => void
  /** Le train envoyé à la gare : `freine` quand il n'a plus qu'à s'y arrêter, `arrive` quand il est immobile à quai. */
  ecouterArrivee: (ecoute: ((etape: 'freine' | 'arrive') => void) | null) => void
  /**
   * « Arrêt » ou le frein juste avant la gare : `glisse` tant que le train va seul jusqu'au quai, puis `arrive`
   * quand il y est arrêté, ou `repris` si on l'a relancé entre-temps. Dit tout de suite l'état du moment.
   */
  ecouterGlisse: (ecoute: ((etape: EtapeGlisse) => void) | null) => void
  /** Ce que ce point de la toile, en pixels CSS, touche dans le paysage. Chaque cible est au moins grande comme un doigt. */
  toucher: (x: number, y: number) => 'gare' | CoinVivant | null
  /** La vache saute, le moulin s'emballe, les canards filent. */
  reagir: (coin: CoinVivant) => void
  definirVue: (v: Vue) => void
  /** La « vue douce » : dans la locomotive, l'œil avance et tourne moins vite, l'image est plus large et l'horizon ne bouge pas. */
  definirDouce: (douce: boolean) => void
  sonde: () => Sonde
  definirMarche: (enMarche: boolean) => void
  /** Arrêt, doucement ou vite : le train y vient progressivement. */
  definirAllure: (allure: Allure) => void
  /** Le cran de la manette du poste de conduite ; `null` : ce sont les trois boutons qui commandent. */
  definirManette: (cran: Cran | null) => void
  /** La vitesse et la vitesse conseillée, en millimètres par seconde, à chaque image : pour le compteur. */
  ecouterPupitre: (ecoute: ((vitesse: number, conseil: number) => void) | null) => void
  definirModele: (modele: ModeleLoco) => void
  definirNuit: (nuit: boolean) => void
  /** Ce qui se voit quand on siffle : un sursaut, et un jet de vapeur s'il y en a. */
  avertir: () => void
  /** Reçoit à chaque image la vitesse réelle, de 0 (arrêt) à 1 (à fond). */
  ecouterVitesse: (ecoute: ((ratio: number) => void) | null) => void
  /** Reçoit chaque passage sur un rail à clochette, et chaque arrivée sur un passage à niveau. */
  ecouterSonores: (ecoute: ((quoi: PieceSonore['quoi'], duree: number) => void) | null) => void
  /** Deux images côte à côte, pour un casque en carton. */
  definirCasque: (actif: boolean) => void
  /** Android : pose le circuit au sol à taille réelle à travers la caméra. */
  demarrerAR: (surface: HTMLElement, quandFini: () => void, quandEtat?: (etat: EtatRA) => void) => Promise<void>
  /** Android : referme la caméra et revient à la vue ordinaire. */
  quitterRA: () => void
  /** iPhone : le circuit à taille réelle, au format lu par l'appareil photo. */
  exporterUSDZ: () => Promise<Blob>
  detruire: () => void
}

/** Du plan (x, y, hauteur z) vers three.js (y vers le haut). */
function versTrois(p: { x: number; y: number; z: number }, dessus = 0): THREE.Vector3 {
  return new THREE.Vector3(p.x, p.z + dessus, -p.y)
}

/** Et retour. */
const versPlan = (p: THREE.Vector3) => ({ x: p.x, y: -p.z, z: p.y })

/** Petits traits en travers de la voie, en un seul objet : ils défilent et donnent la vitesse. */
function traverses(circuit: Circuit, cat: Catalogue, poses: Pose[], largeur: number): THREE.BufferGeometry {
  const sommets: number[] = []
  const normales: number[] = []
  circuit.elements.forEach((el, i) => {
    if (enBiais(el)) return
    const longueur = longueurElement(el, cat)
    const n = Math.max(1, Math.round(longueur / 36))
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n
      const demi = 1.8 / Math.max(1, longueur)
      const coins = [t - demi, t + demi].flatMap((u) => {
        const p = avancerPartiel(poses[i]!, el, cat, u)
        const cap = (p.cap * Math.PI) / 180
        return [-1, 1].map((cote) => new THREE.Vector3(p.x - Math.sin(cap) * cote * largeur * 0.43, p.z + EPAISSEUR + 0.3, -(p.y + Math.cos(cap) * cote * largeur * 0.43)))
      })
      // coins : arrière droit, arrière gauche, avant droit, avant gauche.
      for (const j of [0, 2, 3, 0, 3, 1]) {
        sommets.push(coins[j]!.x, coins[j]!.y, coins[j]!.z)
        normales.push(0, 1, 0)
      }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(sommets, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3))
  return g
}

const JOUR = { ciel: '#bfe6fb', haut: 1.45, ambiance: 0.55, soleil: 1.4, teinte: '#fff4dd' }
const NUIT = { ciel: '#131c3a', haut: 0.55, ambiance: 0.3, soleil: 0.45, teinte: '#9db4ff' }

export function webglDisponible(): boolean {
  try {
    const c = document.createElement('canvas')
    const essai = c.getContext('webgl2') ?? c.getContext('webgl')
    // On rend tout de suite ce contexte d'essai : le navigateur n'en accorde qu'une poignée.
    essai?.getExtension('WEBGL_lose_context')?.loseContext()
    return Boolean(essai)
  } catch {
    return false
  }
}

/** Rend la carte graphique d'une scène qui n'a pas pu se construire : le navigateur n'accorde qu'une poignée de contextes. */
export function rendreLaCarte(toile: HTMLCanvasElement): void {
  try {
    ;(toile.getContext('webgl2') ?? toile.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    // Rien à rendre.
  }
}

/** Le coup d'œil vers le quai : sa durée, combien de temps on y reste, en secondes, et à combien de millimètres de l'arrêt il commence. */
const DUREE_COUP_OEIL = 0.6
const REGARD = 2.5
const TETE_TOURNEE = 70
/** Distance de l'œil au train, de près, en millimètres. */
const RECUL_DE_PRES = 1100
/** De combien l'œil s'écarte du quai et monte, en millimètres. */
const RECUL_REGARD = 85
const HAUTEUR_REGARD = 75

export function creerScene(toile: HTMLCanvasElement, circuit: Circuit, cat: Catalogue, largeur: number, options: OptionsScene = {}): Scene3D {
  const calme = options.calme ?? false
  // « Au calme » arrête un mouvement à la fois ; « moins d'animations », sur l'appareil, les arrête tous.
  const bouge = {
    penche: !calme && (options.animations?.penche ?? true),
    secousses: !calme && (options.animations?.secousses ?? true),
    fumee: !calme && (options.animations?.fumee ?? true),
  }
  const rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true })
  // On remet les compteurs à zéro nous-mêmes, une fois par image : la passe des ombres y est comptée.
  rendu.info.autoReset = false
  rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  rendu.shadowMap.enabled = true
  rendu.shadowMap.autoUpdate = false
  rendu.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const ciel = new THREE.Color(JOUR.ciel)
  scene.background = ciel
  const BRUME_PRES = 4000
  const BRUME_LOIN = 14000
  const brume = new THREE.Fog(ciel, BRUME_PRES, BRUME_LOIN)
  scene.fog = brume

  // Tout ce qui se pose au sol : rails, piliers, train. Les unités sont des millimètres.
  const monde = new THREE.Group()
  scene.add(monde)

  const e = emprise(circuit, cat, largeur)
  const centre = new THREE.Vector3((e.minX + e.maxX) / 2, 0, -(e.minY + e.maxY) / 2)
  const taille = Math.max(e.largeur, e.profondeur, 400)

  // L'éclairage est dosé pour qu'une face au soleil rende la teinte exacte du
  // matériau : les rails gardent les couleurs de la légende.
  const lumiereHaut = new THREE.HemisphereLight('#ffffff', '#b9d8c6', JOUR.haut)
  const ambiance = new THREE.AmbientLight('#ffffff', JOUR.ambiance)
  const soleil = new THREE.DirectionalLight(JOUR.teinte, JOUR.soleil)
  soleil.position.set(centre.x - taille * 0.6, taille * 1.3, centre.z + taille * 0.7)
  soleil.target.position.copy(centre)
  soleil.castShadow = true
  soleil.shadow.mapSize.set(2048, 2048)
  soleil.shadow.normalBias = 1
  const portee = taille * 0.9
  Object.assign(soleil.shadow.camera, { left: -portee, right: portee, top: portee, bottom: -portee, near: 10, far: taille * 4 })
  scene.add(lumiereHaut, ambiance, soleil, soleil.target)

  // Le tapis de jeu : un pré.
  const tapis = new THREE.Mesh(
    new THREE.CircleGeometry(taille * 4, 64),
    new THREE.MeshStandardMaterial({ color: '#63b36b', roughness: 1 }),
  )
  tapis.rotation.x = -Math.PI / 2
  tapis.position.set(centre.x, -0.5, centre.z)
  tapis.receiveShadow = true
  scene.add(tapis)

  // Les rails, colorés selon leur hauteur.
  const { poses, ecart } = tracer(circuit, cat)
  const niv = niveaux(circuit, cat)
  const rainure = new THREE.MeshStandardMaterial({ color: '#7a5a2a', roughness: 0.9 })
  const matieres = new Map(
    Object.entries(NIVEAUX).map(([k, v]) => [k, new THREE.MeshStandardMaterial({ color: v.couleur, roughness: 0.7 })]),
  )
  const bords = new Map(
    Object.entries(NIVEAUX).map(([k, v]) => [k, new THREE.MeshStandardMaterial({ color: v.bord, roughness: 0.7 })]),
  )
  // Rails, rainures, garde-corps et piliers sont réunis en un objet par matière : un circuit de trente rails coûtait cent cinquante objets.
  const voie = new THREE.Group()
  const bleuPilier = new THREE.MeshStandardMaterial({ color: '#2a5fb0', roughness: 0.7 })
  circuit.elements.forEach((el, i) => {
    // Les Y d'un croisement portent deux voies qui se coupent : tout leur bois vient d'`ouvrages`.
    if (enBiais(el)) return
    // Une droite n'a besoin que de ses deux bouts ; courbes et rampes sont découpées finement.
    const pas = cat.get(el.piece)?.genre === 'droite' ? 1 : Math.max(2, Math.ceil(longueurElement(el, cat) / 14))
    const suite: Pose[] = []
    for (let k = 0; k <= pas; k++) suite.push(avancerPartiel(poses[i]!, el, cat, 0.006 + (0.988 * k) / pas))
    const rail = new THREE.Mesh(bande(suite, 0, largeur, 0, EPAISSEUR), matieres.get(niv[i]!))
    rail.castShadow = true
    rail.receiveShadow = true
    voie.add(rail)
    for (const cote of [-1, 1]) {
      voie.add(new THREE.Mesh(bande(suite, cote * largeur * 0.25, largeur * 0.14, EPAISSEUR, EPAISSEUR + 0.6), rainure))
      // Rampes et pont ont un garde-corps : de loin comme de la cabine, on lit un pont.
      if (niv[i] !== 'sol') {
        const garde = new THREE.Mesh(bande(suite, cote * (largeur / 2 + 1.2), 2.4, 2, EPAISSEUR + 5), bords.get(niv[i]!))
        garde.castShadow = true
        voie.add(garde)
      }
    }
  })
  // Ce que la famille a posé ; un passage à niveau posé à la main habille sa droite comme la pièce de la caisse.
  const aLaMain = situerAvec(options.decors ?? [], circuit, cat, largeur, options.origine)
  const routesPosees = aLaMain.flatMap(({ decor, rang }) => (decor.genre === 'passage' ? [{ ...decor, z: 0, rang: rang! }] : []))
  const passagesPoses = routesPosees.map((p) => p.rang)
  if (circuit.elements.length > 0) {
    const traits = new THREE.Mesh(
      traverses(circuit, cat, poses, largeur),
      new THREE.MeshStandardMaterial({ color: '#5a3d1a', roughness: 0.9, transparent: true, opacity: 0.3 }),
    )
    voie.add(traits)
  }
  // Un point de bois nu par rail, entre les deux rainures et entre deux traits : les parcours y mesurent la teinte.
  const reperes: { niveau: string; point: THREE.Vector3 }[] = circuit.elements.map((el, i) => {
    const n = Math.max(1, Math.round(longueurElement(el, cat) / 36))
    const p = avancerPartiel(poses[i]!, el, cat, n > 1 ? 1 / n : 0.25)
    return { niveau: niv[i]!, point: versTrois(p, EPAISSEUR) }
  })
  // Les piliers sous chaque jonction en hauteur, avec leur chapeau.
  const appuis = appuisPoses(circuit, cat, options.caisse ?? {}, largeur)
  for (const p of appuis) reperes.push({ niveau: 'pilier', point: versTrois({ ...p, z: p.z / 2 }) })
  // Passage à niveau, clochette, arcs de pont, branche d'aiguillage, piliers : ce qui dépasse du rail.
  for (const o of ouvrages(circuit, cat, largeur, appuis, routesPosees, bleuPilier)) voie.add(o.objet)
  // Tous les bois peints ne diffèrent que par leur teinte : ils partent en un seul objet, avec leur ombre.
  const peintes = new Set<THREE.Material>([...matieres.values(), ...bords.values(), bleuPilier])
  monde.add(fusionner(voie, { peintes, commune: new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }) }))
  for (const m of peintes) m.dispose()

  // Le pays autour de la voie : sans repères, on ne sent pas le train avancer.
  // Un tunnel qui porte le pont n'est plus à poser dans le paysage.
  const portent = appuis.filter((p) => p.par === 'tunnel').length
  const decorPose = placerDecor(circuit, cat, largeur, Math.max(0, (options.tunnels ?? 1) - portent), aLaMain.map((d) => d.decor))
  const pays = creerPays(decorPose, centre, taille, calme)
  const decor = pays.groupe
  scene.add(decor)
  reperes.push(...pays.reperes)
  // Les jouets du coffret de décor, dans la place que le pays laisse.
  const coffret = creerCoffret(circuit, cat, largeur, decorPose)
  decor.add(coffret.groupe)
  reperes.push(...coffret.reperes)
  // De temps en temps, une surprise ; aucune si les mouvements sont réduits, ou les secousses arrêtées dans « Au calme ».
  const vueSurprises = montrerSurprises(decor)
  const surprises = donnerSurprises(vueSurprises, (genre, alea) => {
    // Depuis la locomotive, l'image change à chaque mètre : la place se juge en vue d'ensemble seulement.
    const commandes = vue === 'ensemble' ? commandesPosees(toile) : null
    const image = { largeur: toile.clientWidth, hauteur: toile.clientHeight }
    return placerSurprise(genre, circuit, cat, largeur, decorPose, placerCoffret(circuit, cat, largeur, decorPose), alea, (s) => commandes === null || bienVue(s, image, commandes, projeterMm))
  }, !bouge.secousses)

  // Le chemin du train : points réguliers le long de la voie, sur le dessus du rail.
  const points = echantillonner(circuit, cat, 6)
  const parcours = creerParcours(points.map((p) => ({ x: p.x, y: p.y, z: p.z + EPAISSEUR })))
  const sonores = piecesSonores(circuit, points, cat, passagesPoses)
  const roulable = parcours.total > 0
  // Sur une voie qui ne se referme pas, le chemin revient au départ par le vide : le train n'a que les rails posés.
  const portante = voiePortante(parcours.total, longueurTotale(circuit, cat), Math.hypot(ecart.distance, ecart.hauteur))
  const surChemin = (distance: number, cible: THREE.Vector3): THREE.Vector3 => {
    const p = parcours.position(distance)
    return cible.set(p.x, p.z, -p.y)
  }

  let modele = fiche(options.modele ?? MODELE_DEFAUT).id
  let nuit = options.nuit ?? false
  const materiel = options.materiel ?? MATERIEL_VIDE
  let train: Vehicule[] = []
  /** Distance, le long de la voie, du centre de chaque véhicule derrière celui de la locomotive. */
  let reculs = [0]
  const allumer = () => {
    for (const v of train) for (const m of v.lumieres) m.emissiveIntensity = nuit ? 1.5 : 0.04
  }
  const composer = () => {
    for (const v of train) {
      monde.remove(v.groupe)
      liberer(v.groupe)
    }
    // Le compte de la caisse dit combien de véhicules suivent, le modèle à quoi ils ressemblent ;
    // le train ne dépasse jamais ce que la voie peut porter sans qu'il rattrape sa queue.
    const genres = composerTrain(materiel, modele, portante)
    train = genres.map((genre, i) => (genre === 'locomotive' ? creerLocomotive(modele) : creerWagon(modele, i - 1, genre)))
    reculs = reculsDeLaRame(train)
    for (const v of train) {
      v.groupe.visible = roulable
      monde.add(v.groupe)
    }
    allumer()
  }
  composer()

  // La fumée de la locomotive à vapeur : quelques boules recyclées.
  const fumee = new THREE.Group()
  fumee.name = 'fumee'
  monde.add(fumee)
  const bouleFumee = new THREE.SphereGeometry(1, 10, 8)
  const bouffees = Array.from({ length: 18 }, () => {
    const o = new THREE.Mesh(bouleFumee, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0, depthWrite: false }))
    o.visible = false
    fumee.add(o)
    return { o, age: 0, vie: 0, vitesse: new THREE.Vector3() }
  })
  let aSouffler = 0
  let prochaine = 0
  const souffler = (force: number) => {
    const sortie = train[0]?.cheminee
    if (!sortie || !bouge.fumee) return
    const b = bouffees[prochaine]!
    prochaine = (prochaine + 1) % bouffees.length
    b.o.position.copy(sortie).applyMatrix4(train[0]!.groupe.matrix)
    b.o.visible = true
    b.age = 0
    b.vie = 1.1 + force * 0.5
    // Suite fixe plutôt que le hasard : la fumée s'écarte un peu, toujours pareil.
    const a = prochaine * 2.4
    b.vitesse.set(Math.cos(a) * 6, 46 + force * 20, Math.sin(a) * 6)
  }

  const VUE_LOIN = 30000
  const camera = new THREE.PerspectiveCamera(50, 1, 5, VUE_LOIN)

  // Distance, en millimètres, où les deux yeux du mode casque se rejoignent.
  camera.focus = 400
  /** D'où l'on regarde le circuit à l'ouverture : de trois quarts, d'assez haut. */
  /** Combien de pixels font 100 mm de haut, là où sont les bêtes, ou la vache posée à la main. */
  const pixelsPour100 = (coin?: CoinVivant) => {
    const pre = reperes.find((r) => r.niveau === (coin === 'vache' ? 'animal' : 'betes'))
    if (!pre) return 0
    const bas = pre.point.clone().project(camera)
    const haut = pre.point.clone().setY(pre.point.y + 100).project(camera)
    return (Math.abs(haut.y - bas.y) / 2) * toile.clientHeight
  }

  const DEPART = new THREE.Vector3(0.12, 0.78, 0.92).normalize()
  const OUVERTURE_ENSEMBLE = 50
  // Ce qui doit tenir dans l'image : la voie, d'un bord à l'autre, et le train dessus.
  const coins = echantillonner(circuit, cat, 30).flatMap((p) => {
    const cap = (p.cap * Math.PI) / 180
    return [-1, 1].flatMap((cote) => [0, EPAISSEUR + 46].map((h) => versTrois({ x: p.x - (Math.sin(cap) * cote * largeur) / 2, y: p.y + (Math.cos(cap) * cote * largeur) / 2, z: p.z }, h).sub(centre)))
  })
  // La route d'un passage à niveau dépasse de la voie : elle tient aussi dans l'image.
  const routes = circuit.elements.flatMap((el, i) => {
    const type = cat.get(el.piece)
    return type?.habit === 'passage' ? [{ ...avancerPartiel(poses[i]!, el, cat, 0.5), longueur: type.longueur ?? 0 }] : []
  })
  for (const m of [...routes, ...routesPosees.map((p) => ({ ...p, longueur: cat.get('passage-a-niveau')?.longueur ?? 100 }))]) {
    const cap = (m.cap * Math.PI) / 180
    const travers = m.longueur / 2 + DEPASSEMENT_ROUTE
    for (const cote of [-1, 1]) coins.push(versTrois({ x: m.x - Math.sin(cap) * cote * travers, y: m.y + Math.cos(cap) * cote * travers, z: m.z }, EPAISSEUR).sub(centre))
  }
  /** Le même regard, d'un quart de tour : un long circuit tient alors dans la hauteur d'un téléphone debout. */
  const DE_COTE = DEPART.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)
  /**
   * Le cadrage d'ouverture : le point regardé et la plus petite distance d'où la
   * voie entière tient dans l'image. Le circuit remplit la scène, le pays déborde.
   * Vue de trois quarts, la voie paraît plus basse devant que derrière, et plus
   * large devant que derrière : on déplace le point regardé, vers le fond puis de
   * côté, jusqu'à ce qu'il reste autant de marge en haut qu'en bas, à gauche qu'à
   * droite. Viser le centre gâcherait un bord de l'image.
   */
  const cadrer = (aspect: number, depuis: THREE.Vector3): { cible: THREE.Vector3; recul: number } => {
    const versDroite = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), depuis).normalize()
    const versHaut = new THREE.Vector3().crossVectors(depuis, versDroite)
    const versFond = new THREE.Vector3(-depuis.x, 0, -depuis.z).normalize()
    const v = Math.tan((OUVERTURE_ENSEMBLE * Math.PI) / 360) * 0.9
    const h = v * aspect
    /** Le recul qu'exige chaque bord de l'image quand on regarde le centre décalé de `avance` vers le fond et de `cote` vers la droite. */
    const essayer = (avance: number, cote: number) => {
      let [dessus, dessous, droite, gauche] = [150, 150, 150, 150]
      for (const c of coins) {
        const p = c.clone().addScaledVector(versFond, -avance).addScaledVector(versDroite, -cote)
        const profondeur = p.dot(depuis)
        dessus = Math.max(dessus, profondeur + p.dot(versHaut) / v)
        dessous = Math.max(dessous, profondeur - p.dot(versHaut) / v)
        droite = Math.max(droite, profondeur + p.dot(versDroite) / h)
        gauche = Math.max(gauche, profondeur - p.dot(versDroite) / h)
      }
      return { recul: Math.max(dessus, dessous, droite, gauche), penche: dessus - dessous, deporte: droite - gauche }
    }
    /** Le décalage, entre `-taille` et `taille`, où `trop` change de signe. */
    const equilibrer = (trop: (decalage: number) => boolean): number => {
      let [pres, loin] = [-taille, taille]
      for (let i = 0; i < 14; i++) {
        const milieu = (pres + loin) / 2
        if (trop(milieu)) pres = milieu
        else loin = milieu
      }
      return (pres + loin) / 2
    }
    // Trop de voie en haut de l'image : on regarde plus loin. Se décaler de côté n'y change rien.
    const avance = equilibrer((a) => essayer(a, 0).penche > 0)
    // Trop de voie à droite : on regarde plus à droite.
    const cote = equilibrer((c) => essayer(avance, c).deporte > 0)
    const cible = centre.clone().addScaledVector(versFond, avance).addScaledVector(versDroite, cote)
    return { cible, recul: essayer(avance, cote).recul }
  }
  /** Un grand circuit paraît minuscule : on le regarde par le côté quand l'œil y gagne au moins un sixième. */
  const ouvrir = (aspect: number) => {
    const face = { ...cadrer(aspect, DEPART), depuis: DEPART }
    if (taille < GRAND_CIRCUIT) return face
    const travers = { ...cadrer(aspect, DE_COTE), depuis: DE_COTE }
    return travers.recul * 1.2 < face.recul ? travers : face
  }
  const depart = ouvrir(1)
  camera.position.copy(depart.cible).addScaledVector(depart.depuis, depart.recul)
  const orbite = new OrbitControls(camera, toile)
  orbite.target.copy(depart.cible)
  orbite.maxPolarAngle = Math.PI / 2 - 0.05
  orbite.minDistance = 150
  orbite.maxDistance = taille * 4
  orbite.enableDamping = true
  orbite.addEventListener('start', () => {
    cadre = true
  })
  orbite.update()

  let vue: Vue = 'ensemble'
  let douce = options.douce ?? false
  /** La vue douce ne vaut que dans la locomotive, casque compris. */
  const adoucie = () => douce && vue === 'locomotive'
  const ouvrirLOeil = () => {
    camera.fov = vue === 'ensemble' ? OUVERTURE_ENSEMBLE : CHAMP[douce ? 'douce' : 'ordinaire']
    camera.updateProjectionMatrix()
  }
  let versLaGare = false
  /** Envoyé à la gare et déjà dans l'approche du quai : il freine, quoi que dise le levier. */
  let freine = false
  let ecouteArrivee: ((etape: 'freine' | 'arrive') => void) | null = null
  /** Arrêt demandé dans l'approche du quai : le train roule encore, et l'écran le dit. */
  let glisse = options.reprise?.glisse ?? false
  let ecouteGlisse: ((etape: EtapeGlisse) => void) | null = null
  let cadre = false
  /** « De près » : la vue d'avant, à rendre quand on revient au large. */
  let dePres: { position: THREE.Vector3; cible: THREE.Vector3 } | null = null
  let allure: Allure = options.allure ?? 'doucement'
  let derniereAllure: Allure = allure === 'arret' ? 'doucement' : allure
  let vitesse = roulable ? (options.reprise?.vitesse ?? 0) : 0
  let affichee = -1
  let distance = roulable && options.reprise ? retrouver(options.reprise.distance, options.reprise.tour, parcours.total) : 0
  let temps = 0
  let sursaut = 0
  let cote = 1
  let penchee = 1
  const projete = new THREE.Vector3()
  /** Un point en millimètres, là où il tombe sur la toile en ce moment, en pixels CSS. */
  const projeterMm: Projection = (p) => {
    projete.set(...p).project(camera)
    return projete.z > 1 ? null : { x: ((projete.x + 1) / 2) * toile.clientWidth, y: ((1 - projete.y) / 2) * toile.clientHeight }
  }
  const avantLoco = new THREE.Vector3()
  const dessin = { appels: 0, triangles: 0 }
  /** L'image la plus coûteuse vue jusqu'ici, sans surprise : depuis la locomotive, on n'en voit qu'une partie. */
  let plusLourde = 0
  let ecoute: ((ratio: number) => void) | null = null
  let entendre: Parameters<Scene3D['ecouterSonores']>[0] = null
  // Le jeu de la gare : des voyageurs sur le quai, qui montent quand le train s'arrête devant eux.
  const arret = roulable ? arretEnGare(circuit, cat, decorPose) : null
  let voyage: Voyage = options.reprise ? { ...options.reprise.voyage, montes: 0 } : debutVoyage()
  const clochettes = creerClochettes(monde, parcours, arret ?? 0, decorPose, longueurTotale(circuit, cat), calme)
  let melodie: Melodie | null = null
  const ecoutesClochettes = new Map<string, (place: number, note: number) => void>()
  let passagesFaits = arret === null ? 0 : passages(distance, arret, parcours.total)
  let toursFaits = Math.max(0, passagesFaits - 1)
  let manette: Cran | null = null
  let ecoutePupitre: ((vitesse: number, conseil: number) => void) | null = null
  let ecoutePosition: ((x: number, y: number, cap: number) => void) | null = null
  const direPosition = () => {
    if (!ecoutePosition || !roulable) return
    const p = parcours.position(distance)
    const devantLui = parcours.position(distance + 5)
    ecoutePosition(p.x, p.y, (Math.atan2(devantLui.y - p.y, devantLui.x - p.x) * 180) / Math.PI)
  }
  let ecoutePassage: (() => void) | null = null
  /** À quai, le conducteur tourne la tête vers ceux qui montent : 0 regarde la voie, 1 le quai. */
  let coupOeil = 0
  /** Secondes pendant lesquelles il regarde encore le quai. */
  let aVoir = 0
  let venirAQuai = false
  const quaiVu = reperes.find((r) => r.niveau === 'quai')?.point
  const surLaVoie = new THREE.Quaternion()
  /** Le train a déjà roulé : à l'ouverture, arrêté par hasard devant la gare, personne ne monte encore. */
  let aRoule = options.reprise?.aRoule ?? false
  let ecouteGare: ((etat: EtatGare) => void) | null = null
  pays.definirVoyageurs(arret === null ? 0 : voyage.attendent, true)
  let dernier = performance.now()
  let casque = false
  const stereo = new StereoEffect(rendu)
  stereo.setEyeSeparation(3)

  // Réalité augmentée : un viseur suit le sol, un appui pose le circuit.
  const viseur = new THREE.Mesh(
    new THREE.RingGeometry(0.07, 0.09, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  )
  viseur.visible = false
  scene.add(viseur)
  let ar: { source: XRHitTestSource | null; etat: EtatRA; dire: (etat: EtatRA) => void } | null = null
  const devant = new THREE.Vector3()
  const derriere = new THREE.Vector3()
  const gauche = new THREE.Vector3()
  const memoire = { position: camera.position.clone(), cible: centre.clone() }
  /** Angle, en degrés sous l'axe de la locomotive, où l'œil voit le bord du capot. */
  // Mesuré sur des captures. La vapeur se conduit à la fenêtre : sa chaudière est à côté, pas dessous.
  const CAPOT: Record<ModeleLoco, number> = { electrique: 26.5, vapeur: 28, diesel: 26.5, grandeVitesse: 24.5, tramtrain: 27, regional: 25.5, marchandises: 24.5, autorail: 26.5 }

  const placer = (dt: number) => {
    if (!roulable) return
    const ratio = vitesse / VITESSES.vite
    // Le coup de klaxon fait sauter la locomotive. Pas dans le casque : c'est la tête de l'enfant qui sauterait avec elle.
    const saut = sursaut > 0 && !(casque && vue === 'locomotive') && !adoucie() ? Math.sin((1 - sursaut) * Math.PI) * 3.5 : 0
    train.forEach((v, i) => {
      // Chaque véhicule suit la voie par ses deux essieux : le train se plie dans les courbes.
      const d = distance - reculs[i]!
      surChemin(d + v.empattement, devant)
      surChemin(d - v.empattement, derriere)
      v.groupe.position.copy(devant).add(derriere).multiplyScalar(0.5)
      v.groupe.lookAt(devant)
      v.groupe.updateMatrix()
      v.rouler(d)
      // Le repère du véhicule a sa gauche vers +x : pencher à gauche, c'est tourner dans le sens négatif.
      const penche = bouge.penche && !adoucie() ? (-devers(vitesse, parcours.courbure(d, 30)) * Math.PI) / 180 : 0
      v.caisse.rotation.z += (penche - v.caisse.rotation.z) * Math.min(1, dt * 5)
      if (!bouge.secousses || adoucie()) {
        v.caisse.position.y = 0
        v.caisse.rotation.x = 0
      } else {
        v.caisse.position.y = Math.sin(d * 0.11 + i) * 0.45 * ratio + (i === 0 ? saut : 0)
        v.caisse.rotation.x = Math.sin(d * 0.052 + i * 2) * 0.014 * ratio
      }
    })
    if (vue === 'locomotive' && !ar) {
      const loco = train[0]!
      const [largeurOeil, oy, oz] = OEIL[modele]
      // La vapeur se conduit penché à la fenêtre, du côté de la courbe : la cheminée ne bouche pas la vue.
      const virage = parcours.courbure(distance + 70, 40)
      if (Math.abs(virage) > 0.002) cote = virage > 0 ? 1 : -1
      // En vue douce, il change de fenêtre en quatre secondes, sans se jeter de l'autre côté.
      penchee += douce ? Math.sign(cote - penchee) * Math.min(Math.abs(cote - penchee), dt * 0.5) : (cote - penchee) * Math.min(1, dt * 4)
      const ox = largeurOeil * penchee
      // L'œil saute avec la caisse : resté en bas, il passait au travers du toit.
      camera.position.set(ox, oy + saut, oz).applyMatrix4(loco.groupe.matrix)
      gauche.set(1, 0, 0).applyQuaternion(loco.groupe.quaternion)
      surChemin(distance + 230, devant).addScaledVector(gauche, ox)
      const recul = Math.hypot(devant.x - camera.position.x, devant.z - camera.position.z)
      // On regarde un peu vers le bas : l'horizon se tient au tiers haut de l'image.
      // Dans une rampe on ne suit la pente qu'à moitié : sinon le ciel ou le sol mange l'image.
      const hauteur = camera.position.y + (devant.y + oy - camera.position.y) * 0.4
      const demi = Math.tan((camera.fov * Math.PI) / 360)
      let pique = Math.atan2(camera.position.y - hauteur + (recul * demi) / 3, recul)
      // Le capot ne prend jamais plus de trois dixièmes de l'image, deux quand l'écran est debout :
      // en montée, ou téléphone tenu droit, le regard se relève avec le nez de la locomotive.
      avantLoco.set(0, 0, 1).applyQuaternion(loco.groupe.quaternion)
      const part = camera.aspect < 1 ? 0.2 : 0.3
      pique = Math.min(pique, -Math.asin(avantLoco.y) + (CAPOT[modele] * Math.PI) / 180 - Math.atan((1 - 2 * part) * demi))
      // En vue douce, comme sur une voie à plat, même dans une rampe : l'horizon ne monte ni ne descend.
      // L'image plus large montre aussi les côtés du capot : il lui en faut un peu moins.
      if (douce) pique = Math.min(Math.atan(demi / 3), (CAPOT[modele] * Math.PI) / 180 - Math.atan((1 - 2 * (part - 0.03)) * demi))
      camera.lookAt(devant.x, camera.position.y - recul * Math.tan(pique), devant.z)
      // Casque sur le nez, ou mouvements réduits, on ne tourne pas la tête de quelqu'un à sa place.
      const vers = quaiVu && !casque && !calme && !douce && (aVoir > 0 || venirAQuai) ? 1 : 0
      coupOeil += Math.sign(vers - coupOeil) * Math.min(Math.abs(vers - coupOeil), dt / DUREE_COUP_OEIL)
      if (quaiVu && coupOeil > 0) {
        const part = coupOeil * coupOeil * (3 - 2 * coupOeil)
        surLaVoie.copy(camera.quaternion)
        // Téléphone debout, l'image est étroite : il recule davantage, pour voir le train à quai et pas la seule locomotive.
        const large = 1 + Math.max(0, 1 - camera.aspect) * 2.6
        // De son siège il aurait les voyageurs contre la vitre : il se lève et recule, pour les voir par-dessus le toit.
        camera.position.addScaledVector(devant.copy(camera.position).sub(quaiVu).setY(0).normalize(), RECUL_REGARD * large * part)
        camera.position.y += HAUTEUR_REGARD * large * part
        camera.lookAt(quaiVu)
        camera.quaternion.slerp(surLaVoie, 1 - part)
      }
    }
  }

  let couvert = { haut: 0, bas: 0, gauche: 0 }
  const ajusterTaille = () => {
    const l = toile.clientWidth
    const h = toile.clientHeight
    if (l === 0 || h === 0) return
    rendu.setSize(l, h, false)
    // Un panneau couvre le bas de l'image : le circuit se cadre entre les boutons et lui, et le pré continue dessous.
    const libre = vue === 'ensemble' ? Math.max(h * 0.12, h - couvert.haut - couvert.bas) : h
    const large = vue === 'ensemble' ? Math.max(l * 0.2, l - couvert.gauche) : l
    camera.aspect = large / libre
    if (libre < h || large < l) camera.setViewOffset(large, libre, large - l, -couvert.haut, l, h)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
    if (!cadre) {
      // Tant que personne n'a tourné la vue, la voie remplit l'image : on recadre
      // à l'ouverture, au plein écran et à la rotation de l'appareil.
      const { cible, recul, depuis } = ouvrir(camera.aspect)
      // De près, c'est la vue mise de côté qui se recadre ; l'œil, lui, reste sur le train.
      const vers = dePres ?? (vue === 'ensemble' ? { position: camera.position, cible: orbite.target } : memoire)
      vers.position.copy(cible).addScaledVector(depuis, recul)
      vers.cible.copy(cible)
      orbite.maxDistance = Math.max(taille * 4, recul * 2.5)
      // Un grand circuit sur un écran étroit se regarde de loin : la brume recule avec
      // l'œil, sinon elle délave la voie. Un petit circuit garde la brume de toujours.
      brume.near = Math.max(BRUME_PRES, recul * 1.6)
      brume.far = Math.max(BRUME_LOIN, recul * 5)
      camera.far = Math.max(VUE_LOIN, recul * 6)
      camera.updateProjectionMatrix()
      if (vue === 'ensemble') orbite.update()
    }
  }
  const observateur = new ResizeObserver(ajusterTaille)
  observateur.observe(toile)
  ajusterTaille()
  if (options.regard) {
    cadre = true
    camera.position.copy(versTrois(options.regard.oeil))
    orbite.target.copy(versTrois(options.regard.cible))
    orbite.update()
  }

  const appliquerNuit = () => {
    const a = nuit ? NUIT : JOUR
    ciel.set(a.ciel)
    brume.color.set(a.ciel)
    lumiereHaut.intensity = a.haut
    ambiance.intensity = a.ambiance
    soleil.intensity = a.soleil
    soleil.color.set(a.teinte)
    pays.definirNuit(nuit)
    coffret.definirNuit(nuit)
    vueSurprises.eclairer(nuit)
    clochettes.definirAspect(vue === 'ensemble', nuit)
    allumer()
  }
  appliquerNuit()

  rendu.setAnimationLoop((maintenant: number, trame?: XRFrame) => {
    rendu.info.reset()
    const dt = Math.max(0, Math.min(0.1, (maintenant - dernier) / 1000))
    dernier = maintenant
    if (roulable) {
      const avant = vitesse
      // Envoyé à la gare : à l'approche du quai, l'arrêt se demande tout seul.
      if (versLaGare && !freine && arret !== null && aRoule && vitesseVersLeQuai(ecartAuQuai(distance, arret, parcours.total), vitesse) !== null) {
        freine = true
        ecouteArrivee?.('freine')
      }
      // Au poste de conduite, la manette commande ; envoyé à la gare, le train se conduit seul.
      const cran = manette !== null && !versLaGare && !freine ? manette : null
      const demandee = freine ? 'arret' : cran === null ? allure : cran < 0 ? 'arret' : 'doucement'
      // Arrêt demandé juste avant la gare : le train vient s'arrêter le long du quai. Déjà immobile, il le reste.
      const versQuai = demandee === 'arret' && arret !== null && aRoule && (freine || vitesse > 1) ? vitesseVersLeQuai(ecartAuQuai(distance, arret, parcours.total), vitesse) : null
      const [pente, courbure] = [parcours.pente(distance), parcours.courbure(distance, 30)]
      vitesse = cran !== null && versQuai === null ? conduire(vitesse, cran, pente, courbure, dt) : approcher(vitesse, versQuai ?? vitesseCible(demandee, pente, courbure), dt)
      // L'image tourne avec la courbe qui vient autant qu'avec celle où l'on est.
      if (adoucie()) vitesse = adoucir(avant, vitesse, Math.max(Math.abs(courbure), Math.abs(parcours.courbure(distance + 80, 30))), dt)
      // Commencée dans l'approche, la glisse dure jusqu'à l'immobilité : les derniers millimètres n'en sont plus.
      const glissait = glisse
      glisse = !versLaGare && demandee === 'arret' && vitesse >= 1 && (glisse || versQuai !== null)
      if (glisse !== glissait) ecouteGlisse?.(glisse ? 'glisse' : demandee === 'arret' && vitesse < 1 ? 'arrive' : 'repris')
      if (melodie !== null) {
        for (const place of croisees(distance, distance + vitesse * dt, parcours.total, clochettes.places)) {
          const note = melodie[place]!
          if (note === SILENCE) continue
          clochettes.frapper(place)
          for (const ecoute of ecoutesClochettes.values()) ecoute(place, note)
        }
      }
      const parti = distance
      distance += vitesse * dt
      // La clochette quand la locomotive atteint le milieu du rail, la sonnette un peu avant le passage à niveau.
      for (const s of sonores) {
        const sonnette = s.quoi === 'passage'
        const a = sonnette ? s.a - APPROCHE_SONNETTE : s.a
        if (franchit(parti, distance, a, parcours.total)) entendre?.(s.quoi, sonnette ? dureeSonnette(vitesse, longueurTrain(train.length)) : 0)
      }
      // Jusqu'à la montée, sans trou : les derniers millimètres ne sont plus de l'approche, le regard y hésitait.
      const ecart = arret === null ? null : ecartAuQuai(distance, arret, parcours.total)
      venirAQuai = ecart !== null && aRoule && demandee === 'arret' && voyage.attendent > 0 && ecart > -TETE_TOURNEE && aQuai(ecart)
      // Dès qu'on lui demande de repartir, il regarde devant lui.
      aVoir = demandee !== 'arret' ? 0 : Math.max(0, aVoir - dt)
      if (freine && versQuai === null && vitesse < 1) {
        freine = false
        versLaGare = false
        allure = 'arret'
        if (manette !== null) manette = -1
        ecouteArrivee?.('arrive')
      }
      if (arret !== null) {
        if (vitesse > 1) aRoule = true
        const suite = aRoule ? avancerVoyage(voyage, distance, vitesse, arret, parcours.total, reculs.at(-1) ?? 0) : voyage
        const passe = passages(distance, arret, parcours.total)
        // Un train qui vient s'arrêter a déjà son carillon : le tintement est pour celui qui passe.
        if (passe > passagesFaits && demandee !== 'arret') ecoutePassage?.()
        passagesFaits = passe
        const faits = Math.max(0, passe - 1)
        if (suite !== voyage || faits !== toursFaits) {
          if (suite.attendent !== voyage.attendent) pays.definirVoyageurs(suite.attendent)
          if (suite.montes > voyage.montes) aVoir = REGARD
          voyage = suite
          toursFaits = faits
          ecouteGare?.({ ...voyage, tours: toursFaits })
        }
      }
      const ratio = vitesse / VITESSES.vite
      if (fiche(modele).fumee && vitesse > 4) {
        // Plus de bouffées quand on va vite, et encore plus quand on accélère.
        aSouffler += dt * (2.5 + ratio * 5 + (vitesse > avant + 0.01 ? 7 : 0))
        while (aSouffler >= 1) {
          aSouffler -= 1
          souffler(ratio)
        }
      }
    }
    sursaut = Math.max(0, sursaut - dt * 3)
    clochettes.avancer(dt)
    placer(dt)
    direPosition()
    ecoutePupitre?.(vitesse, conseillee(parcours, distance))
    for (const b of bouffees) {
      if (!b.o.visible) continue
      b.age += dt
      const part = b.age / b.vie
      if (part >= 1) {
        b.o.visible = false
        continue
      }
      b.o.position.addScaledVector(b.vitesse, dt)
      b.o.scale.setScalar(3.5 + part * 11)
      b.o.material.opacity = (vue === 'locomotive' ? 0.5 : 0.85) * (1 - part)
    }
    // Dans la pièce, on ne montre que le circuit.
    if (!ar) surprises.avancer(dt, nuit, plusLourde + TRIANGLES <= PLAFOND)
    if (!calme) {
      temps += dt
      pays.animer(temps, dt)
    }
    const arrondie = Math.round(vitesse)
    if (arrondie !== affichee) {
      affichee = arrondie
      toile.dataset.vitesse = String(arrondie)
    }
    ecoute?.(vitesse / VITESSES.vite)
    if (ar && trame) {
      const repere = rendu.xr.getReferenceSpace()
      const touche = ar.source ? trame.getHitTestResults(ar.source)[0] : undefined
      const pose = touche && repere ? touche.getPose(repere) : undefined
      viseur.visible = Boolean(pose)
      if (pose) viseur.position.copy(pose.transform.position)
      // Tant que rien n'est posé, la consigne dit si le sol est trouvé.
      const etat: EtatRA = ar.etat === 'pose' ? 'pose' : pose ? 'sol' : 'cherche'
      if (etat !== ar.etat) {
        ar.etat = etat
        ar.dire(etat)
      }
    } else if (vue === 'ensemble' || !roulable) {
      // De près, l'œil avance avec le train : on peut toujours tourner autour.
      if (dePres) {
        const pas = devant.copy(train[0]!.groupe.position).sub(orbite.target)
        camera.position.add(pas)
        orbite.target.add(pas)
      }
      orbite.update()
    }
    // Les deux yeux du casque voient la même scène : ses ombres se calculent une fois par image, pas une fois par œil.
    rendu.shadowMap.needsUpdate = true
    if (casque && !ar) stereo.render(scene, camera)
    else rendu.render(scene, camera)
    dessin.appels = rendu.info.render.calls
    dessin.triangles = rendu.info.render.triangles
    if (!surprises.etat()) plusLourde = Math.max(plusLourde, dessin.triangles)
  })

  /** Compte les demandes de caméra : quitter périme celle qui n'a pas encore abouti. */
  let demandeRA = 0

  const quitterAR = () => {
    ar = null
    rendu.xr.enabled = false
    viseur.visible = false
    tapis.visible = true
    decor.visible = true
    soleil.castShadow = true
    scene.background = ciel
    scene.fog = brume
    monde.visible = true
    monde.scale.setScalar(1)
    monde.position.set(0, 0, 0)
    camera.near = 5
    camera.far = VUE_LOIN
    camera.updateProjectionMatrix()
    ajusterTaille()
  }

  return {
    definirDePres(actif) {
      if (actif === (dePres !== null) || !roulable) return
      // Depuis la cabine, la vue d'ensemble attend dans `memoire`.
      const vers = vue === 'ensemble' ? { position: camera.position, cible: orbite.target } : memoire
      if (actif) {
        dePres = { position: vers.position.clone(), cible: vers.cible.clone() }
        const sens = vers.position.clone().sub(vers.cible).normalize()
        vers.cible.copy(train[0]!.groupe.position)
        vers.position.copy(vers.cible).addScaledVector(sens, RECUL_DE_PRES)
      } else {
        vers.position.copy(dePres!.position)
        vers.cible.copy(dePres!.cible)
        dePres = null
      }
      if (vue === 'ensemble') orbite.update()
    },
    definirVue(v) {
      if (v === vue) return
      if (v === 'locomotive') {
        memoire.position.copy(camera.position)
        memoire.cible.copy(orbite.target)
      } else {
        camera.position.copy(memoire.position)
        orbite.target.copy(memoire.cible)
      }
      orbite.enabled = v === 'ensemble'
      vue = v
      ouvrirLOeil()
      coupOeil = 0
      clochettes.definirAspect(v === 'ensemble', nuit)
      ajusterTaille()
    },
    definirDouce(d) {
      if (d === douce) return
      douce = d
      ouvrirLOeil()
    },
    sonde() {
      /** L'étendue de la voie à l'écran et la distance de l'œil à ce qu'il regarde : pour les parcours. */
      const regard = () => {
        const [xs, ys] = [[] as number[], [] as number[]]
        for (const coin of coins) {
          projete.copy(coin).add(centre).project(camera)
          xs.push(((projete.x + 1) / 2) * toile.clientWidth)
          ys.push(((1 - projete.y) / 2) * toile.clientHeight)
        }
        return { recul: camera.position.distanceTo(orbite.target), largeur: Math.max(...xs) - Math.min(...xs), hauteur: Math.max(...ys) - Math.min(...ys) }
      }
      const versEcran = (niveau: string, point: THREE.Vector3): [string, number, number] => {
        projete.copy(point).project(camera)
        // Derrière l'œil, un point n'est nulle part à l'écran.
        if (projete.z > 1) return [niveau, -1, -1]
        return [niveau, Math.round(((projete.x + 1) / 2) * toile.clientWidth), Math.round(((1 - projete.y) / 2) * toile.clientHeight)]
      }
      const points = reperes.map((r) => versEcran(r.niveau, r.point))
      const surprise = surprises.etat()
      const vuSurprise = surprise && versEcran(surprise.genre, new THREE.Vector3(...viseeDe(surprise)))
      const loco = train[0]
      if (loco && roulable) {
        points.push(versEcran('locomotive', new THREE.Vector3(0, 24, 0).applyMatrix4(loco.groupe.matrix)))
        if (loco.cheminee) points.push(versEcran('cheminee', loco.cheminee.clone().applyMatrix4(loco.groupe.matrix)))
      }
      return {
        vitesse,
        distance,
        tour: parcours.total,
        sonores,
        pente: parcours.pente(distance),
        voie: portante,
        vehicules: train.map((v) => ({
          genre: genreDessine(v),
          cap: (Math.atan2(avantLoco.set(0, 0, 1).applyQuaternion(v.groupe.quaternion).x, avantLoco.z) * 180) / Math.PI,
          roulis: (v.caisse.rotation.z * 180) / Math.PI,
          secousse: Math.abs(v.caisse.position.y) + Math.abs(v.caisse.rotation.x),
          roue: v.roues[0]?.rotation.x ?? 0,
        })),
        oeilSurCaisse: loco ? camera.position.clone().applyMatrix4(loco.groupe.matrix.clone().invert()).y - loco.caisse.position.y : 0,
        fumee: bouffees.filter((b) => b.o.visible).length,
        phares: loco?.lumieres[0]?.emissiveIntensity ?? 0,
        reperes: points,
        dessin: { ...dessin },
        clochettes: clochettes.visibles(),
        pointsClochettes: clochettes.points(),
        paysage: { ...pays.mouvements(), sautPx: (pixelsPour100() * pays.mouvements().betes) / 100 },
        coupOeil,
        cabine: { douce: adoucie(), champ: camera.fov, horizon: 0.5 + (Math.tan(Math.asin(camera.getWorldDirection(projete).y)) / Math.tan((camera.fov * Math.PI) / 360)) / 2 },
        surprise: surprise && { genre: surprise.genre, part: surprise.part, x: vuSurprise![1], y: vuSurprise![2], cadres: aLEcran(surprise, projeterMm) ?? [] },
        oeil: regard(),
        gare: arret === null ? null : { ...voyage, tours: toursFaits, arret, ecart: ecartAuQuai(distance, arret, parcours.total), surLeQuai: pays.voyageursVisibles(), enMontee: pays.voyageursEnMontee(), signal: pays.signalVisible() },
      }
    },
    definirMarche(m) {
      allure = m ? derniereAllure : 'arret'
    },
    definirAllure(a) {
      allure = a
      if (a !== 'arret') derniereAllure = a
    },
    definirManette(c) {
      manette = c
    },
    regard() {
      if (!cadre) return null
      const { position, cible } = dePres ?? (vue === 'ensemble' ? { position: camera.position, cible: orbite.target } : memoire)
      return { oeil: versPlan(position), cible: versPlan(cible) }
    },
    reprise: () => ({ distance, tour: parcours.total, vitesse, aRoule, voyage, glisse }),
    couvrir(haut, bas, gauche = 0) {
      if (haut === couvert.haut && bas === couvert.bas && gauche === couvert.gauche) return
      couvert = { haut, bas, gauche }
      ajusterTaille()
    },
    definirMelodie(m) {
      melodie = m
      clochettes.definir(m)
    },
    ecouterClochettes(nom, f) {
      if (f) ecoutesClochettes.set(nom, f)
      else ecoutesClochettes.delete(nom)
    },
    ecouterPupitre(f) {
      ecoutePupitre = f
      f?.(vitesse, conseillee(parcours, distance))
    },
    definirModele(m) {
      if (m === modele) return
      modele = m
      composer()
    },
    definirNuit(n) {
      nuit = n
      appliquerNuit()
    },
    avertir() {
      if (!roulable) return
      if (bouge.secousses) sursaut = 1
      for (let i = 0; i < 4; i++) souffler(1.2)
    },
    ecouterVitesse(f) {
      ecoute = f
    },
    ecouterSonores(f) {
      entendre = f
    },
    ecouterGare(f) {
      ecouteGare = f
      if (arret !== null) f?.({ ...voyage, tours: toursFaits })
    },
    definirDestination(gare) {
      versLaGare = gare && arret !== null
      if (!versLaGare) freine = false
    },
    ecouterPosition(f) {
      ecoutePosition = f
      direPosition()
    },
    quai: arret === null ? null : parcours.position(arret),
    ecouterPassage(f) {
      ecoutePassage = f
    },
    ecouterArrivee(f) {
      ecouteArrivee = f
    },
    ecouterGlisse(f) {
      ecouteGlisse = f
      f?.(glisse ? 'glisse' : 'repris')
    },
    toucher(x, y) {
      if (vue !== 'ensemble') return null
      const cote = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion)
      const projeter = (p: THREE.Vector3) => {
        const e = p.clone().project(camera)
        return { x: ((e.x + 1) / 2) * toile.clientWidth, y: ((1 - e.y) / 2) * toile.clientHeight, devant: e.z < 1 }
      }
      return viser(x, y, reperes, (point, rayon) => {
        const milieu = projeter(point)
        const bord = projeter(point.clone().addScaledVector(cote, rayon))
        return milieu.devant ? { x: milieu.x, y: milieu.y, rayon: Math.hypot(bord.x - milieu.x, bord.y - milieu.y) } : null
      }, arret !== null, (p) => derriereUneButte(versPlan(camera.position), versPlan(p), decorPose.filter((d) => d.genre === 'tunnel')))
    },
    reagir(coin) {
      pays.reagir(coin, sautVu(pixelsPour100(coin)))
    },
    definirCasque(actif) {
      casque = actif
      ajusterTaille()
    },
    async demarrerAR(surface, quandFini, quandEtat) {
      const xr = navigator.xr
      if (!xr) throw new Error('WebXR absent')
      const demande = ++demandeRA
      const session = await xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test'],
        optionalFeatures: ['dom-overlay'],
        domOverlay: { root: surface },
      })
      // « Quitter » a pu être touché pendant que le téléphone ouvrait la caméra.
      if (demande !== demandeRA) return void session.end()
      // La caméra est ouverte : c'est d'ici que se compte le temps passé à chercher le sol.
      quandEtat?.('cherche')
      rendu.xr.enabled = true
      rendu.xr.setReferenceSpaceType('local')
      await rendu.xr.setSession(session)
      if (demande !== demandeRA) return void session.end().then(quitterAR)
      ar = { source: null, etat: 'cherche', dire: quandEtat ?? (() => undefined) }
      ar.dire('cherche')
      // En réalité augmentée l'unité est le mètre : le circuit garde sa taille réelle.
      // Les plans de la caméra passent aussi au mètre : avec ceux de la vue ordinaire, comptés en
      // millimètres, tout ce qui est à moins de 5 mètres était coupé, viseur et circuit compris.
      camera.near = PLANS_RA.pres
      camera.far = PLANS_RA.loin
      camera.updateProjectionMatrix()
      monde.scale.setScalar(0.001)
      monde.visible = false
      tapis.visible = false
      decor.visible = false
      soleil.castShadow = false
      scene.background = null
      scene.fog = null
      session.addEventListener('select', () => {
        if (!viseur.visible) return
        monde.position.set(viseur.position.x - centre.x * 0.001, viseur.position.y, viseur.position.z - centre.z * 0.001)
        monde.visible = true
        if (ar && ar.etat !== 'pose') {
          ar.etat = 'pose'
          ar.dire('pose')
        }
      })
      session.addEventListener('end', () => {
        quitterAR()
        quandFini()
      })
      const regard = await session.requestReferenceSpace('viewer')
      const source = await session.requestHitTestSource?.({ space: regard })
      if (ar) ar.source = source ?? null
    },
    quitterRA() {
      demandeRA++
      void rendu.xr.getSession()?.end().catch(() => undefined)
    },
    async exporterUSDZ() {
      const copie = monde.clone()
      // La fumée ne s'emporte pas dans la pièce.
      const vapeur = copie.getObjectByName('fumee')
      if (vapeur) copie.remove(vapeur)
      // Le format de l'iPhone ne connaît pas les objets répétés d'un seul trait : on en fait des objets simples.
      for (const serie of copie.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh)) {
        copie.remove(serie)
        for (let i = 0; serie.visible && i < serie.count; i++) {
          const matiere = (serie.material as THREE.MeshStandardMaterial).clone()
          if (serie.instanceColor) serie.getColorAt(i, matiere.color)
          const seul = new THREE.Mesh(serie.geometry, matiere)
          serie.getMatrixAt(i, seul.matrix)
          if (seul.matrix.determinant() === 0) continue
          seul.matrix.decompose(seul.position, seul.quaternion, seul.scale)
          copie.add(seul)
        }
      }
      // Ce format ignore la teinte des sommets : sans cela, les rails et les roues sortiraient blancs.
      separerTeintes(copie)
      copie.scale.setScalar(0.001)
      copie.position.set(-centre.x * 0.001, 0, -centre.z * 0.001)
      const racine = new THREE.Scene()
      racine.add(copie)
      racine.updateMatrixWorld(true)
      const donnees = await new USDZExporter().parseAsync(racine)
      return new Blob([donnees as BlobPart], { type: 'model/vnd.usdz+zip' })
    },
    detruire() {
      rendu.setAnimationLoop(null)
      ecoute = null
      entendre = null
      // Une caméra demandée, accordée après coup, se referme aussitôt.
      demandeRA++
      void rendu.xr.getSession()?.end().catch(() => undefined)
      observateur.disconnect()
      orbite.dispose()
      liberer(scene)
      rendu.renderLists.dispose()
      rendu.dispose()
      // Sans cela le navigateur garde le contexte WebGL ; au bout de quelques circuits ouverts, il en refuse de nouveaux.
      rendu.forceContextLoss()
    },
  }
}
