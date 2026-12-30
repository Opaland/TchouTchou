/**
 * Deux trains en même temps sur la même boucle. Ils roulent dans le même sens ;
 * celui qui rattrape l'autre ralentit, et attend s'il le faut : ils ne se
 * touchent jamais. Millimètres, secondes. Pur, sans interface.
 */
import { enBiais, longueurTotale, type Catalogue, type Circuit } from './circuit'
import { approcher } from './conduite'
import { locomotive, type ModeleLoco } from './locomotives'
import { composerTrain, longueurTrain, MARGE_TRAIN, type GenreVehicule, type Materiel } from './materiel'
import { defautsDeMontage } from './validation'

/** Voie toujours libre entre le nez d'un train et la queue de celui qui le précède. */
export const ECART_SECURITE = MARGE_TRAIN
/** Voie libre en plus de l'écart, devant chaque train au départ : sans elle, les deux resteraient figés. */
const ELAN_DEPART = 50
/** Les deux trains ensemble : deux rames de tram-train, et pas un véhicule de plus. */
export const MAX_VEHICULES_A_DEUX = 8
/** Freinage visé derrière l'autre train : plus doux que celui du levier, pour ne jamais piler. */
const FREINAGE_VISE = 200
/** Une image plus longue que cela (onglet revenu au premier plan) est comptée pour cela. */
const DT_MAX = 0.1

/** Ce qu'un train occupe, de part et d'autre du centre de sa locomotive. */
export interface Encombrement {
  avant: number
  arriere: number
}

export function encombrement(vehicules: number): Encombrement {
  const avant = longueurTrain(1) / 2
  return { avant, arriere: longueurTrain(vehicules) - avant }
}

export type RefusDeuxTrains = 'locomotives' | 'voie-ouverte' | 'croisement' | 'trop-court'

export type CompositionDeuxTrains =
  | { possible: true; trains: [GenreVehicule[], GenreVehicule[]] }
  | { possible: false; raison: RefusDeuxTrains }

/** Le tour qu'il faut pour que les deux trains soient posés et puissent démarrer. */
function tourNecessaire([a, b]: [Encombrement, Encombrement]): number {
  return a.avant + a.arriere + b.avant + b.arriere + 2 * (ECART_SECURITE + ELAN_DEPART)
}

const enBoite = (t: GenreVehicule[]) => encombrement(t.length)

/**
 * Les deux trains qu'on tire de la caisse, sur une boucle de `tour` millimètres.
 * Il faut deux locomotives comptées. Les wagons et les voitures comptés sont
 * distribués un à un entre les trains qui se défont ; une rame indivisible garde
 * les siens. On en décroche tant que les deux trains ne tiennent pas sur la voie.
 */
export function composerDeuxTrains(materiel: Materiel, modeles: [ModeleLoco, ModeleLoco], tour: number): CompositionDeuxTrains {
  if (materiel.locomotive < 2) return { possible: false, raison: 'locomotives' }
  const parts = modeles.map(() => ({ wagon: 0, voiture: 0 }))
  const preneurs = modeles.flatMap((m, i) => (locomotive(m).indivisible ? [] : [i]))
  const caisse = [...Array<'wagon'>(materiel.wagon).fill('wagon'), ...Array<'voiture'>(materiel.voiture).fill('voiture')]
  if (preneurs.length > 0) caisse.forEach((genre, k) => parts[preneurs[k % preneurs.length]!]![genre]++)

  const composer = (i: number) => composerTrain({ locomotive: 1, ...parts[i]! }, modeles[i]!, Infinity)
  for (;;) {
    const trains: [GenreVehicule[], GenreVehicule[]] = [composer(0), composer(1)]
    const tient = tourNecessaire([enBoite(trains[0]), enBoite(trains[1])]) <= tour
    if (tient && trains[0].length + trains[1].length <= MAX_VEHICULES_A_DEUX) return { possible: true, trains }
    // Le plus long des trains qui ont encore quelque chose à décrocher.
    const i = preneurs.filter((p) => trains[p]!.length > 1).sort((a, b) => trains[b]!.length - trains[a]!.length)[0]
    if (i === undefined) return { possible: false, raison: 'trop-court' }
    // `composerTrain` en a peut-être déjà laissé de côté : on repart de ce qu'il a gardé.
    const part = parts[i]!
    const gardes = trains[i]!.length - 1
    while (part.wagon + part.voiture >= gardes) {
      if (part.wagon >= part.voiture) part.wagon--
      else part.voiture--
    }
  }
}

/**
 * Comme `composerDeuxTrains`, en regardant d'abord la voie : une boucle qui se
 * monte, sans croisement à plat (les deux trains s'y heurteraient).
 */
export function preparerDeuxTrains(c: Circuit, cat: Catalogue, largeur: number, materiel: Materiel, modeles: [ModeleLoco, ModeleLoco]): CompositionDeuxTrains {
  const tour = longueurTotale(c, cat)
  const defauts = defautsDeMontage(c, cat, largeur).map((p) => p.code)
  if (!(tour > 0) || defauts.includes('ouvert') || defauts.includes('hauteur')) return { possible: false, raison: 'voie-ouverte' }
  // Dans un croisement en Y, il faut une règle de passage en plus : voir `avancerAuCroisement`.
  if (defauts.length > 0 || c.elements.some(enBiais)) return { possible: false, raison: 'croisement' }
  return composerDeuxTrains(materiel, modeles, tour)
}

/** `attend` : arrêté par l'autre ; `ralentit` : freiné par l'autre ; `arret` : on lui a demandé de s'arrêter. */
export type Marche = 'roule' | 'ralentit' | 'attend' | 'arret'

export interface TrainEnVoie extends Encombrement {
  /** Chemin parcouru par le centre de la locomotive ; il ne fait que croître. */
  distance: number
  vitesse: number
  marche: Marche
}

export interface EtatDeuxTrains {
  tour: number
  trains: [TrainEnVoie, TrainEnVoie]
}

/** Voie libre entre le nez du train `i` et la queue de l'autre, qui le précède sur la boucle. */
export function ecartDevant({ tour, trains }: EtatDeuxTrains, i: 0 | 1): number {
  const moi = trains[i]
  const autre = trains[i === 0 ? 1 : 0]
  const brut = autre.distance - autre.arriere - (moi.distance + moi.avant)
  return ((brut % tour) + tour) % tour
}

/**
 * Pose les deux trains à l'arrêt, le premier à `depart`, le second à l'opposé :
 * autant de voie libre devant l'un que devant l'autre. `null` s'ils ne tiennent pas.
 */
export function placerDeuxTrains(tour: number, places: [Encombrement, Encombrement], depart = 0): EtatDeuxTrains | null {
  const [a, b] = places
  if (!(tourNecessaire(places) <= tour)) return null
  const libre = (tour - a.avant - a.arriere - b.avant - b.arriere) / 2
  const train = (p: Encombrement, distance: number): TrainEnVoie => ({ avant: p.avant, arriere: p.arriere, distance, vitesse: 0, marche: 'arret' })
  return { tour, trains: [train(a, depart), train(b, depart + a.avant + libre + b.arriere)] }
}

/**
 * Fait avancer les deux trains de `dt` secondes. `cibles` : la vitesse que chacun
 * voudrait à cet endroit de la voie (voir `vitesseCible`), 0 pour l'arrêt. `limites` :
 * la voie que chacun a le droit de parcourir encore, quand autre chose que l'autre train l'arrête.
 */
export function avancerDeuxTrains(etat: EtatDeuxTrains, cibles: [number, number], dt: number, limites: [number, number] = [Infinity, Infinity]): EtatDeuxTrains {
  const t = dt > 0 ? Math.min(DT_MAX, dt) : 0
  if (t === 0) return etat
  const avancer = (i: 0 | 1): TrainEnVoie => {
    const train = etat.trains[i]
    const demandee = cibles[i] > 0 ? cibles[i] : 0
    // Ce qu'il reste à parcourir avant l'écart de sécurité, même si l'autre ne bougeait plus.
    const marge = Math.max(0, Math.min(ecartDevant(etat, i) - ECART_SECURITE, limites[i]))
    // La plus grande vitesse qui permet encore de s'arrêter dans cette marge, cette image comprise.
    const permise = FREINAGE_VISE * (Math.sqrt(t * t + (2 * marge) / FREINAGE_VISE) - t)
    const visee = Math.min(demandee, permise)
    // Démarrage et freinage : ceux d'un train seul.
    const voulue = approcher(train.vitesse, visee, t)
    const pas = Math.min(voulue * t, marge)
    const vitesse = pas < voulue * t ? pas / t : voulue
    let marche: Marche = 'roule'
    if (demandee === 0) marche = 'arret'
    else if (permise < demandee - 1) marche = vitesse < 1 ? 'attend' : 'ralentit'
    return { ...train, distance: train.distance + pas, vitesse, marche }
  }
  return { tour: etat.tour, trains: [avancer(0), avancer(1)] }
}
