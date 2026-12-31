import { completer, raccords } from './domaine/atelier'
import type { Element } from './domaine/circuit'
import { catalogue, indexer, type Cotes, type Inventaire } from './domaine/pieces'

export interface DemandeFin {
  elements: Element[]
  inventaire: Inventaire
  cotes: Cotes
  /** « Boucher le trou » : plusieurs raccords au choix, au lieu d'une seule fin. */
  auChoix?: boolean
}

// « Finir tout seul » et « Boucher le trou » cherchent ici, à l'écart : l'écran reste vivant pendant ce temps.
self.onmessage = (e: MessageEvent<DemandeFin>) => {
  const { elements, inventaire, cotes, auChoix } = e.data
  self.postMessage((auChoix ? raccords : completer)(elements, inventaire, indexer(catalogue(cotes)), { largeur: cotes.largeur }))
}
