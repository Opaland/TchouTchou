/**
 * Qui conduit le train de la nouvelle vue, et ce qu'on en entend : les trois boutons, la manette du poste de conduite
 * ou la gare commandent ; les clochettes, le passage à niveau et le quai répondent quand il y passe. Sans dessin.
 */
import { conseillee, VITESSES, type Allure, type Cran } from '../domaine/conduite'
import { passages } from '../domaine/gare'
import { longueurTrain } from '../domaine/materiel'
import { croisees, SILENCE, type Melodie } from '../domaine/melodie'
import type { ServiceGare } from '../domaine/service-gare'
import { APPROCHE_SONNETTE, dureeSonnette, franchit, type PieceSonore } from '../domaine/sons'
import type { Train } from './train'

/** Ce que le son du train doit savoir. */
export interface Oreille {
  /** À chaque image, de 0 (arrêt) à 1 (à fond). */
  vitesse: (ratio: number) => void
  /** Envoyé à la gare, le train n'a plus qu'à s'y arrêter. */
  freine: () => void
  /** Il passe devant la gare sans s'y arrêter. */
  passe: () => void
  /** Il passe sur le rail à clochette, ou arrive sur un passage à niveau : sa sonnette dure `duree` secondes. */
  sonore: (quoi: PieceSonore['quoi'], duree: number) => void
}

export interface Conduite {
  definirAllure: (a: Allure) => void
  /** Le cran de la manette ; `null` : ce sont les trois boutons qui commandent. */
  definirManette: (cran: Cran | null) => void
  /** L'air des clochettes ; `null` : aucun. */
  definirMelodie: (melodie: Melodie | null) => void
  ecouterClochettes: (nom: string, ecoute: ((place: number, note: number) => void) | null) => void
  ecouterPupitre: (ecoute: ((vitesse: number, conseil: number) => void) | null) => void
  ecouterPosition: (ecoute: ((x: number, y: number, cap: number) => void) | null) => void
  ecouterBruits: (oreille: Oreille | null) => void
  /** Fait rouler le train. Ce que la gare a constaté : son état a changé, le train qu'on y envoyait vient de s'arrêter. */
  avancer: (dt: number) => { change: boolean; arrive: boolean }
}

export type TrainConduit = Pick<Train, 'parcours' | 'tour' | 'avancer'> & { readonly vitesse: number; readonly distance: number; vehicules: readonly unknown[] }

interface Lieux {
  /** `null` : pas d'arrêt en gare. */
  service: ServiceGare | null
  arret: number | null
  sonores: readonly PieceSonore[]
  /** Où se tiennent les clochettes, le long de la voie. Demandé au premier air seulement : le calcul est long sur un géant. */
  clochettes: () => readonly number[]
}

export function creerConduite(train: TrainConduit, { service, arret, sonores, clochettes }: Lieux): Conduite {
  let allure: Allure = 'arret'
  let manette: Cran | null = null
  let melodie: Melodie | null = null
  let places: readonly number[] | null = null
  let oreille: Oreille | null = null
  let pupitre: ((vitesse: number, conseil: number) => void) | null = null
  let position: ((x: number, y: number, cap: number) => void) | null = null
  const tintent = new Map<string, (place: number, note: number) => void>()
  let freinait = false

  const direPupitre = () => pupitre?.(train.vitesse, conseillee(train.parcours, train.distance))
  const direPosition = () => {
    if (!position) return
    const [ici, devant] = [train.parcours.position(train.distance), train.parcours.position(train.distance + 5)]
    position(ici.x, ici.y, (Math.atan2(devant.y - ici.y, devant.x - ici.x) * 180) / Math.PI)
  }
  /** Ce qui sonne entre deux images. */
  const sonner = (avant: number, demandee: Allure) => {
    const { distance, vitesse, tour } = train
    if (melodie) {
      places ??= clochettes()
      for (const place of croisees(avant, distance, tour, places)) {
        const note = melodie[place]!
        if (note !== SILENCE) for (const dire of tintent.values()) dire(place, note)
      }
    }
    if (!oreille) return
    // La clochette quand la locomotive atteint le milieu du rail, la sonnette un peu avant le passage à niveau.
    for (const { quoi, a } of sonores) {
      const sonnette = quoi === 'passage'
      if (franchit(avant, distance, sonnette ? a - APPROCHE_SONNETTE : a, tour)) oreille.sonore(quoi, sonnette ? dureeSonnette(vitesse, longueurTrain(train.vehicules.length)) : 0)
    }
    // Un train qui vient s'arrêter a déjà son carillon : le tintement est pour celui qui passe.
    if (arret !== null && demandee !== 'arret' && passages(distance, arret, tour) > passages(avant, arret, tour)) oreille.passe()
    oreille.vitesse(vitesse / VITESSES.vite)
  }

  return {
    definirAllure: (a) => {
      allure = a
    },
    definirManette: (c) => {
      manette = c
    },
    definirMelodie: (m) => {
      melodie = m
    },
    ecouterClochettes: (nom, f) => {
      if (f) tintent.set(nom, f)
      else tintent.delete(nom)
    },
    ecouterPupitre: (f) => {
      pupitre = f
      direPupitre()
    },
    ecouterPosition: (f) => {
      position = f
      direPosition()
    },
    ecouterBruits: (f) => {
      oreille = f
    },
    avancer: (dt) => {
      const avant = train.distance
      // Envoyé à la gare, le train se conduit seul : la manette attend.
      const cran = service?.etat.route === 'va' ? null : manette
      const demandee = cran === null ? allure : cran < 0 ? 'arret' : 'doucement'
      const ordre = service?.conduire(avant, train.vitesse, demandee) ?? { allure: demandee, vitesse: null }
      // Encore à l'arrêt quand on l'envoie, il n'a pas fini d'arriver : il n'est pas parti.
      const freine = service?.etat.route === 'va' && demandee !== 'arret' && ordre.allure === 'arret'
      if (freine && !freinait) oreille?.freine()
      freinait = freine
      train.avancer(dt, { ...ordre, cran })
      const constat = service?.constater(train.distance, train.vitesse, dt) ?? { change: false, arrive: false }
      if (constat.arrive) {
        allure = 'arret'
        if (manette !== null) manette = -1
      }
      sonner(avant, ordre.allure)
      direPosition()
      direPupitre()
      return constat
    },
  }
}
