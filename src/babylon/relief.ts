/**
 * La vue « En relief » dessinée par Babylon, en chantier (issue 646) : la voie, ses pièces particulières, ses piliers,
 * son tunnel, le train qui roule, et le pays autour, décors posés à la main et jouets compris. Le choix du train, la
 * nuit, le bouton « Gare » et le reste des commandes viendront ; la vue de `src/trois` reste la vraie.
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
import { avancerPartiel, echantillonner, emprise, longueurElement, tracer, type Catalogue, type Circuit } from '../domaine/circuit'
import { placerCoffret } from '../domaine/coffret'
import type { Allure } from '../domaine/conduite'
import { placerDecor } from '../domaine/decor'
import { situerAvec, type DecorPose } from '../domaine/decor-pose'
import { arretEnGare, avancerVoyage, debutVoyage } from '../domaine/gare'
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
import { creerPaysage } from './paysage'
import { creerSocle } from './socle'
import { creerTrain } from './train'
import { coinsDesPieces, habiller as habillerPieces, piecesPosees, pilier, tissu, tunnel } from './voie'
import { sautVu, viser, type CoinVivant } from './vie'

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
  /** Les décors posés à la main, et le circuit sous lequel ils sont gardés quand des rails ont été échangés. */
  decors?: DecorPose[]
  origine?: Circuit
  /** Les tunnels à poser dans le paysage ; un seul d'ordinaire. */
  tunnels?: number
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
  /** Ce que le pays montre, projeté en pixels CSS, et ce qui y bouge ; `sautPx` : le saut des bêtes, en pixels. */
  paysage: { reperes: [string, number, number][]; betes: number; vache: number; elan: { ferme: number; vache: number }; sautPx: number; ailes: number; canards: number; surLeQuai: number; enMontee: number; signal: boolean }
  train: { vitesse: number; distance: number; vehicules: { genre: GenreVehicule; x: number; y: number; tangage: number; roue: number }[] } | null
}

export interface Relief {
  /** Arrêt, doucement ou vite : le train y vient progressivement. */
  definirAllure: (a: Allure) => void
  /** Ce que ce point de la toile, en pixels CSS, touche dans le paysage. Chaque cible est au moins grande comme un doigt. */
  toucher: (x: number, y: number) => CoinVivant | null
  /** Les bêtes sautent, le moulin s'emballe, les canards filent. */
  reagir: (coin: CoinVivant) => void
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
/** Le pays en reçoit moins : la voie et le train restent ce qu'on voit d'abord. */
const LUEUR_PAYS = LUEUR_TRAIN.scale(0.45)
/** Phares et fenêtres allumés : un jaune chaud, que l'éclairage de la nuit ne doit pas délaver. Celles des maisons, petites et loin, brillent plus que celles du train. */
const FEUX = { lampe: new Color3(0.95, 0.67, 0.08), vitre: new Color3(0.78, 0.52, 0.06), maison: new Color3(1, 0.86, 0.18) }
/** Une ombre commence à cette distance de ce qui la porte, en centimètres : plus près, une face se ferait de l'ombre à elle-même. */
const JEU_OMBRE = 0.7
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
  // Ce que la famille a posé ; un passage à niveau posé à la main habille sa droite comme la pièce de la caisse.
  const aLaMain = situerAvec(o.decors ?? [], circuit, cat, largeur, o.origine).map((d) => d.decor)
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
  const pays = creerPaysage(scene, {
    decor,
    jouets: placerCoffret(circuit, cat, largeur, decor),
    centre: { x: (e.minX + e.maxX) / 2, y: (e.minY + e.maxY) / 2 },
    taille: Math.max(e.largeur, e.profondeur, 400),
    nuit: o.nuit ?? false,
    calme: o.calme ?? false,
  })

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

  // Des voyageurs attendent sur le quai ; ils montent quand le train s'arrête devant eux, et d'autres arrivent quand il est reparti.
  const arret = train && arretEnGare(circuit, cat, decor)
  let voyage = debutVoyage()
  /** Le train a déjà roulé : à l'ouverture, arrêté par hasard devant la gare, personne ne monte encore. */
  let aRoule = false
  pays.vie.definirVoyageurs(arret === null ? 0 : voyage.attendent, true)
  pays.placer()
  const voyager = () => {
    if (!train || arret === null) return
    aRoule ||= train.vitesse > 1
    if (!aRoule) return
    const suite = avancerVoyage(voyage, train.distance, train.vitesse, arret, train.tour, train.longueur)
    if (suite.attendent !== voyage.attendent) {
      pays.vie.definirVoyageurs(suite.attendent)
      pays.placer()
    }
    voyage = suite
  }
  /** Les ombres se refont à chaque image tant que le train roule ou qu'un voyageur monte. */
  const bouge = () => (train?.vitesse ?? 0) > 0 || pays.vie.voyageursEnMontee() > 0

  const ciel = creerCiel(scene)
  ciel.appliquer(o.nuit ? 'nuit' : 'beau', milieu)
  // Un grand circuit dépasse la table du jeu : le soleil recule d'autant, pour que toute la voie porte son ombre.
  const recul = Math.max(260, taille * 1.2)
  ciel.soleil.position = milieu.subtract(ciel.soleil.direction.scale(recul))
  // La profondeur mesurée par les ombres : le circuit et son pays, pas toute la portée de l'œil. Sans cela, une maison ou un arbre, trop bas, n'aurait pas la sienne.
  const epaisseur = Math.min(recul - 1, taille * 1.2)
  ciel.soleil.shadowMinZ = recul - epaisseur
  ciel.soleil.shadowMaxZ = recul + epaisseur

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
    pays.eloigner(camera.maxZ / 2600)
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
  allumer(scene, t.nuit)
  if (o.nuit) scene.ambientColor = Color3.White()
  const laque = LAQUE[o.nuit ? 'nuit' : 'jour']
  for (const m of new Set([...fixes, ...pays.maillages, ...roulants].map((x) => x.material as PBRMaterial))) {
    const { genre, train: eclaire } = m.metadata as { genre: string; train?: boolean }
    if (genre === 'laque' || genre === 'mat') {
      m.albedoColor = laque.teinte.clone()
      // Un vernis de jouet, pas un miroir : sans cela, le tablier noir de la vapeur se peint en gris au soleil.
      m.metallicF0Factor = 0.5
      m.directIntensity = laque.soleil
      m.environmentIntensity = laque.ciel
      if (o.nuit) m.ambientColor = eclaire ? LUEUR_TRAIN : LUEUR_PAYS
    } else if (o.nuit && (genre === 'lampe' || genre === 'vitre')) {
      m.emissiveColor = FEUX[genre === 'vitre' && !eclaire ? 'maison' : genre]
      m.directIntensity = m.environmentIntensity = 0.3
    } else if (o.nuit && genre !== 'eau' && genre !== 'nuage') m.directIntensity = m.environmentIntensity = ECLAT_NUIT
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
    const portent = new Set([...fixes, ...[...pays.maillages, ...roulants].filter((m) => (m.metadata as { ombre: boolean }).ombre)])
    effets = creerEffets(scene, camera, ciel.soleil, portent, { qualite: socle.qualite, nuit: t.nuit, rayons: false, halos: halos as Mesh[], fixe: true, eclat: o.nuit ?? false, portee: camera.upperRadiusLimit! + taille })
    const ombres = ciel.soleil.getShadowGenerator() as ShadowGenerator | null
    if (ombres && socle.qualite !== 'maximum') ombres.bias = JEU_OMBRE / (2 * epaisseur)
    effets.nettete(null)
    effets.suivreOmbres(bouge())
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
      voyager()
      pays.animer(dt)
      effets?.suivreOmbres(bouge())
      regler()
    },
    taille: cadrer,
    alleger: habiller,
  })

  /** Un point de la scène, en pixels CSS de la toile ; `z` passe 1 derrière l'œil. */
  const projeter = (p: Vector3) => Vector3.Project(p, Matrix.IdentityReadOnly, scene.getTransformMatrix(), camera.viewport.toGlobal(toile.clientWidth, toile.clientHeight))
  /** Combien de pixels font 100 mm de haut, là où sont les bêtes, ou la vache posée à la main. */
  const pixelsPour100 = (coin?: CoinVivant) => {
    const pre = pays.reperes.find((r) => r.niveau === (coin === 'vache' ? 'animal' : 'betes'))?.point
    return pre ? Math.abs(projeter(pre).y - projeter(pre.add(new Vector3(0, 100 * U, 0))).y) : 0
  }

  return {
    definirAllure: (a) => {
      train?.definirAllure(a)
      socle.redessiner()
    },
    toucher: (x, y) => {
      const cote = camera.getDirection(Vector3.Right())
      // Toucher la gare pour y envoyer le train viendra avec le bouton « Gare » (issue 639).
      const coin = viser(x, y, pays.reperes, (point, rayon) => {
        const [milieu, bord] = [projeter(point), projeter(point.add(cote.scale(rayon * U)))]
        return milieu.z < 1 ? { x: milieu.x, y: milieu.y, rayon: Math.hypot(bord.x - milieu.x, bord.y - milieu.y) } : null
      }, false)
      return coin === 'gare' ? null : coin
    },
    reagir: (coin) => {
      pays.vie.reagir(coin, sautVu(pixelsPour100(coin)))
      socle.redessiner()
    },
    sonde: () => {
      return {
        images: socle.images,
        prete: scene.isReady(),
        ips: socle.ips,
        qualite: socle.qualite,
        dessin: { appels: mesures.drawCallsCounter.current, triangles: Math.round(scene.getActiveIndices() / 3) },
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
      train?.detruire()
      mesures.dispose()
      socle.detruire()
    },
  }
}
