import { completer } from './domaine/atelier'
import type { Element } from './domaine/circuit'
import { catalogue, indexer, type Cotes, type Inventaire } from './domaine/pieces'

export interface DemandeFin {
  elements: Element[]
  inventaire: Inventaire
  cotes: Cotes
}

// « Finir tout seul » cherche ici, à l'écart : l'écran reste vivant pendant ce temps.
self.onmessage = (e: MessageEvent<DemandeFin>) => {
  const { elements, inventaire, cotes } = e.data
  const suite: Element[] | null = completer(elements, inventaire, indexer(catalogue(cotes)), { largeur: cotes.largeur })
  self.postMessage(suite)
}
