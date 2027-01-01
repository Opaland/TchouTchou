/** Le train de la nouvelle vue en relief : la rame choisie, qui roule sur la voie et suit ses pentes et ses courbes. */
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ParticleSystem } from '@babylonjs/core/Particles/particleSystem'
import type { Scene } from '@babylonjs/core/scene'
import { echantillonner, longueurTotale, tracer, type Catalogue, type Circuit } from '../domaine/circuit'
import { approcher, conduire, creerParcours, devers, vitesseCible, VITESSES, type Allure, type Cran, type Parcours } from '../domaine/conduite'
import { locomotive, type ModeleLoco } from '../domaine/locomotives'
import { composerTrain, voiePortante, type GenreVehicule, type Materiel } from '../domaine/materiel'
import { fumee } from '../jeu/rendu/effets'
import { auSol, peinture, tourner, U } from '../jeu/rendu/outils'
import { CREUX } from '../jeu/rendu/voie'
import { adoucir } from '../domaine/vue-douce'
import { finirLocomotive, finirWagon } from './finitions'
import { peindre, reteindre, versAvant } from './peindre'
import type { Lot } from './solides'
import { construireLocomotive, construireWagon, placerBielle, reculsDeLaRame, repeindre, type Bielle, type Forme } from './vehicules'

export interface OptionsTrain {
  modele: ModeleLoco
  materiel: Materiel
  nuit: boolean
  /** Les mouvements qu'on garde : pencher dans les courbes, tressauter, fumer. */
  penche: boolean
  secousses: boolean
  fumee: boolean
  /** La couleur du profil qui joue (issue 17). */
  robe?: string
}

export interface VehiculePose {
  genre: GenreVehicule
  racine: TransformNode
  caisse: TransformNode
  roues: { noeud: TransformNode; rayon: number }[]
  bielle: { noeud: TransformNode; forme: Bielle } | null
  empattement: number
}

export interface Train {
  vehicules: VehiculePose[]
  maillages: AbstractMesh[]
  readonly vitesse: number
  readonly distance: number
  /** Le chemin suivi. */
  parcours: Parcours
  /** La longueur d'un tour, et celle du train derrière sa locomotive, en millimètres. */
  tour: number
  longueur: number
  definirAllure: (a: Allure) => void
  /** `ordre` : la conduite reprise en main, l'allure et la vitesse à tenir (`null` : celle de l'allure). Avec un `cran`, c'est la manette du poste de conduite qui tire ou qui freine. */
  avancer: (dt: number, ordre?: { allure: Allure; vitesse: number | null; cran?: Cran | null }) => void
  /** Il siffle : la locomotive sursaute, sa cheminée lâche un jet. Vrai tant que cela se voit. */
  siffler: () => void
  /** La « vue douce » : ni penché ni tressautement, et moins vite, surtout dans les virages. */
  definirDouce: (douce: boolean) => void
  readonly sursaute: boolean
  /** Le noir du train et sa fumée se règlent sur l'heure. */
  definirNuit: (nuit: boolean) => void
  detruire: () => void
}

/** Les bouffées du jeu sont faites pour ses gros trains : ici, à la taille du jouet. */
const BOUFFEES = 0.5

/** Quand il siffle : la hauteur du sursaut, en millimètres, et les bouffées du jet, par seconde. */
const SAUT = 3.5
const JET = 60

/** Le plus raide des ponts monte à 25° ; au bout d'une voie qui finit en l'air, le train ne se dresse pas davantage que ceci, en radians. */
const TANGAGE_MAX = Math.PI / 6

/** En dessous de cette clarté, une teinte se perd dans le noir de la nuit ; le gris de lune qu'on y ajoute, plein sur du noir. */
const SOMBRE = 0.14
const LUNE = new Color3(0.06, 0.078, 0.086)

/** La nuit, le noir d'une chaudière devient un gris qui garde son relief. Une teinte claire ne change pas. Couleurs linéaires. */
export function sousLaLune(c: Color3): Color3 {
  const clarte = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  return c.add(LUNE.scale(Math.max(0, 1 - clarte / SOMBRE)))
}

/** Où se tient un véhicule dont le milieu est à `distance` : posé par ses deux essieux, comme un vrai. Millimètres, degrés, radians. */
export function poserSur(parcours: Parcours, distance: number, empattement: number): { x: number; y: number; z: number; cap: number; tangage: number } {
  const [a, b] = [parcours.position(distance + empattement), parcours.position(distance - empattement)]
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: (a.z + b.z) / 2,
    cap: (Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI,
    tangage: Math.max(-TANGAGE_MAX, Math.min(TANGAGE_MAX, Math.atan2(a.z - b.z, Math.hypot(a.x - b.x, a.y - b.y)))),
  }
}

/** `null` : la voie n'a pas de quoi porter un train. */
export function creerTrain(scene: Scene, circuit: Circuit, cat: Catalogue, o: OptionsTrain): Train | null {
  // Les roues roulent au fond des rainures.
  const parcours = creerParcours(echantillonner(circuit, cat, 6).map((p) => ({ x: p.x, y: p.y, z: p.z + CREUX })))
  if (parcours.total <= 0) return null
  const { ecart } = tracer(circuit, cat)
  const genres = composerTrain(o.materiel, o.modele, voiePortante(parcours.total, longueurTotale(circuit, cat), Math.hypot(ecart.distance, ecart.hauteur)))

  // Deux wagons pareils, et toutes les roues de même taille, ne sont dessinés qu'une fois, à plusieurs places.
  const formes = new Map<string, Forme>()
  const formeDe = (genre: GenreVehicule, rang: number): Forme => {
    const cle = `${genre}/${rang % 2}/${rang === genres.length - 2}`
    let f = formes.get(cle)
    if (!f) formes.set(cle, (f = repeindre(genre === 'locomotive' ? finirLocomotive(o.modele, construireLocomotive(o.modele)) : finirWagon(construireWagon(o.modele, rang, genre)), o.modele, o.robe)))
    return f
  }
  const modeles = new Map<string, Mesh>()
  const peints: { mesh: Mesh; teintes: string[] }[] = []
  const nuance = (nuit: boolean) => (nuit ? sousLaLune : (c: Color3) => c)
  const maillages: AbstractMesh[] = []
  const montrer = (cle: string, lot: Lot, parent: TransformNode): AbstractMesh => {
    const deja = modeles.get(cle)
    const m = deja ? deja.createInstance(cle) : peindre(scene, cle, lot, matiereDe(lot), { teintes: lot.matiere === null, nuancer: nuance(o.nuit) })
    if (!deja) {
      modeles.set(cle, m as Mesh)
      if (!lot.matiere) peints.push({ mesh: m as Mesh, teintes: lot.teintes })
    }
    m.isPickable = false
    m.metadata = { ombre: lot.ombre }
    m.parent = parent
    maillages.push(m)
    return m
  }
  const matiereDe = (lot: Lot) => {
    if (!lot.matiere) return peinture(scene, '#ffffff', { genre: 'laque', train: true })
    return lot.matiere.sorte === 'phare' ? peinture(scene, '#fff2c4', { genre: 'lampe' }) : peinture(scene, lot.matiere.couleur, { genre: 'vitre', train: true })
  }

  const liste = genres.map((genre, i) => formeDe(genre, i - 1))
  const vehicules = liste.map((f, i): VehiculePose => {
    const racine = new TransformNode(`${f.genre}-${i}`, scene)
    const caisse = new TransformNode('caisse', scene)
    caisse.parent = racine
    const rang = [...formes.values()].indexOf(f)
    f.caisse.forEach((lot, k) => montrer(`caisse-${rang}-${k}`, lot, caisse))
    const roues = f.roues.map(({ x, z, rayon, forme }) => {
      const noeud = new TransformNode('roue', scene)
      noeud.parent = racine
      noeud.position.set(...(versAvant([x, rayon, z]).map((v) => v * U) as [number, number, number]))
      const m = montrer(`roue-${rayon}-${[...new Set(forme.teintes)].join('-')}`, forme, noeud)
      // La forme a sa face travaillée d'un seul côté (vers +z, à gauche de la voie) : à droite, on la retourne.
      // (une copie naît tournée comme son modèle : on écrit les deux sens).
      m.rotation.y = x < 0 ? Math.PI : 0
      return { noeud, rayon }
    })
    let bielle: VehiculePose['bielle'] = null
    if (f.bielle) {
      bielle = { noeud: new TransformNode('bielle', scene), forme: f.bielle }
      bielle.noeud.parent = racine
      montrer('bielle', f.bielle.forme, bielle.noeud)
    }
    return { genre: f.genre, racine, caisse, roues, bielle, empattement: f.empattement }
  })
  const reculs = reculsDeLaRame(liste)

  let panache: ParticleSystem | null = null
  let souffler: (nuit: boolean) => void = () => {}
  const { cheminee } = liste[0]!
  if (cheminee && o.fumee) {
    const bouche = new TransformNode('bouche', scene)
    bouche.parent = vehicules[0]!.caisse
    bouche.position.set(...(versAvant(cheminee).map((v) => v * U) as [number, number, number]))
    souffler = (nuit) => {
      panache?.dispose(false)
      panache = fumee(scene, 'train', bouche, nuit ? 1 : 0, BOUFFEES)
    }
    souffler(o.nuit)
  }

  let allure: Allure = 'arret'
  let vitesse = 0
  let distance = 0
  /** De 1, il vient de siffler, à 0. */
  let sursaut = 0
  let douce = false
  const placer = (dt: number) => {
    const ratio = vitesse / VITESSES.vite
    vehicules.forEach((v, i) => {
      const d = distance - reculs[i]!
      const p = poserSur(parcours, d, v.empattement)
      v.racine.position.copyFrom(auSol(p.x, p.y, p.z))
      v.racine.rotation.set(0, tourner(p.cap), p.tangage)
      for (const r of v.roues) r.noeud.rotation.z = -d / r.rayon
      if (v.bielle) {
        const [haut, avance] = placerBielle(v.bielle.forme, d)
        v.bielle.noeud.position.set(avance * U, haut * U, 0)
      }
      // Il penche vers l'intérieur de la courbe, sans à-coup d'une courbe à l'autre.
      const penche = o.penche && !douce ? (devers(vitesse, parcours.courbure(d, 30)) * Math.PI) / 180 : 0
      v.caisse.rotation.x += (penche - v.caisse.rotation.x) * Math.min(1, dt * 5)
      if (o.secousses && !douce) {
        const saut = i === 0 && sursaut > 0 ? Math.sin((1 - sursaut) * Math.PI) * SAUT : 0
        v.caisse.position.y = (Math.sin(d * 0.11 + i) * 0.45 * ratio + saut) * U
        v.caisse.rotation.z = -Math.sin(d * 0.052 + i * 2) * 0.014 * ratio
      } else {
        v.caisse.position.y = 0
        v.caisse.rotation.z = 0
      }
    })
    if (panache) panache.emitRate = sursaut > 0 ? JET : locomotive(o.modele).fumee && vitesse > 4 ? 8 + ratio * 14 : 0
  }
  placer(0)

  return {
    vehicules,
    maillages,
    get vitesse() {
      return vitesse
    },
    get distance() {
      return distance
    },
    parcours,
    tour: parcours.total,
    longueur: reculs.at(-1) ?? 0,
    definirAllure: (a) => {
      allure = a
    },
    avancer: (dt, ordre) => {
      const [pente, courbure] = [parcours.pente(distance), parcours.courbure(distance, 30)]
      const avant = vitesse
      vitesse =
        ordre?.cran != null && ordre.vitesse === null
          ? conduire(vitesse, ordre.cran, pente, courbure, dt)
          : approcher(vitesse, ordre?.vitesse ?? vitesseCible(ordre?.allure ?? allure, pente, courbure), dt)
      // L'image tourne avec la courbe qui vient autant qu'avec celle où l'on est.
      if (douce) vitesse = adoucir(avant, vitesse, Math.max(Math.abs(courbure), Math.abs(parcours.courbure(distance + 80, 30))), dt)
      distance += vitesse * dt
      sursaut = Math.max(0, sursaut - dt * 3)
      placer(dt)
    },
    siffler: () => {
      if (o.secousses || panache) sursaut = 1
    },
    definirDouce: (d) => {
      douce = d
    },
    get sursaute() {
      return sursaut > 0
    },
    definirNuit: (nuit) => {
      for (const { mesh, teintes } of peints) reteindre(mesh, teintes, nuance(nuit))
      souffler(nuit)
      placer(0)
    },
    detruire: () => panache?.dispose(false),
  }
}
