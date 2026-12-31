import type { Allure } from './conduite'
import { avancerVoyage, debutVoyage, ecartAuQuai, justePasse, passages, vitesseVersLeQuai, type Voyage } from './gare'

/**
 * Le service de la gare, image après image : le train envoyé à la gare y va et s'y arrête tout seul ; celui qu'on
 * arrête juste avant glisse jusqu'au quai ; les voyageurs montent, les tours se comptent. Millimètres le long de la
 * voie, secondes. Sans interface.
 */

/** Après une arrivée, le temps pendant lequel un nouvel appui sur « Gare » est ignoré : un petit doigt appuie plusieurs fois. En secondes. */
export const REPIT = 2
/** En dessous, le train est arrêté (millimètres par seconde). */
const IMMOBILE = 1

export interface EtatGare extends Voyage {
  /** Tours bouclés, comptés de gare à gare. */
  tours: number
  /** `va` : envoyé à la gare. `glisse` : on l'a arrêté juste avant, il finit le long du quai. */
  route: 'libre' | 'va' | 'glisse'
  /** Envoyé à la gare alors qu'il y était déjà : il fait un tour entier, et on le dit (issue 418). */
  tourEntier?: true
}

export interface ServiceGare {
  readonly etat: EtatGare
  /** « Va à la gare. » `false` : il y va ou y arrive déjà, l'appui de trop ne défait rien. */
  demander: () => boolean
  /** Le levier reprend la main. */
  liberer: () => void
  /** Avant d'avancer : l'allure à tenir, et la vitesse imposée à l'approche du quai (`null` : celle de l'allure). */
  conduire: (distance: number, vitesse: number, allure: Allure) => { allure: Allure; vitesse: number | null }
  /** Après avoir avancé. `change` : l'état n'est plus le même. `arrive` : le train envoyé à la gare vient de s'y arrêter. */
  constater: (distance: number, vitesse: number, dt: number) => { change: boolean; arrive: boolean }
}

/** `arret` : où s'arrêter ; `tour` : la longueur d'un tour ; `longueur` : celle du train derrière sa locomotive. */
export function creerServiceGare(arret: number, tour: number, longueur: number): ServiceGare {
  let etat: EtatGare = { ...debutVoyage(), tours: 0, route: 'libre' }
  let freine = false
  /** Le train a déjà roulé : à l'ouverture, arrêté par hasard devant la gare, personne ne monte encore. */
  let aRoule = false
  let repit = 0
  /** On a appuyé sur « Gare » pendant la glisse : ce doigt-là a droit au même répit qu'à une arrivée. */
  let insiste = false
  let allure: Allure = 'arret'
  let versQuai: number | null = null
  /** Immobile au quai, ou juste après, à la dernière image. */
  let dejaPasse = false

  return {
    get etat() {
      return etat
    },
    demander() {
      if (etat.route === 'glisse') insiste = true
      if (etat.route !== 'libre' || repit > 0) return false
      etat = { ...etat, route: 'va', ...(dejaPasse && { tourEntier: true }) }
      return true
    },
    liberer() {
      freine = false
      if (etat.route === 'va') etat = { ...etat, route: 'libre', tourEntier: undefined }
    },
    conduire(distance, vitesse, demandee) {
      const approche = vitesseVersLeQuai(ecartAuQuai(distance, arret, tour), vitesse)
      if (etat.route === 'va' && approche !== null) freine = true
      allure = freine ? 'arret' : demandee
      // Déjà immobile, un train arrêté le reste.
      versQuai = allure === 'arret' && (freine || vitesse > IMMOBILE) ? approche : null
      return { allure, vitesse: versQuai }
    },
    constater(distance, vitesse, dt) {
      const avant = etat
      repit = Math.max(0, repit - dt)
      dejaPasse = vitesse < IMMOBILE && justePasse(ecartAuQuai(distance, arret, tour), longueur)
      aRoule ||= vitesse > IMMOBILE
      const arrive = freine && versQuai === null && vitesse < IMMOBILE
      let { route } = etat
      if (arrive) {
        freine = false
        route = 'libre'
        repit = REPIT
      } else if (route !== 'va') {
        // Commencée dans l'approche, la glisse dure jusqu'à l'immobilité.
        const glisse = allure === 'arret' && vitesse >= IMMOBILE && (route === 'glisse' || versQuai !== null)
        if (route === 'glisse' && !glisse) {
          if (insiste && allure === 'arret') repit = REPIT
          insiste = false
        }
        route = glisse ? 'glisse' : 'libre'
      }
      const { voyageurs, attendent, montes, depasse } = aRoule ? avancerVoyage(etat, distance, vitesse, arret, tour, longueur) : etat
      const tours = Math.max(0, passages(distance, arret, tour) - 1)
      const change = voyageurs !== avant.voyageurs || attendent !== avant.attendent || montes !== avant.montes || depasse !== avant.depasse || tours !== avant.tours || route !== avant.route
      if (change) etat = { voyageurs, attendent, montes, tours, route, ...(depasse && { depasse }), ...(route === 'va' && avant.tourEntier && { tourEntier: true }) }
      return { change, arrive }
    },
  }
}
