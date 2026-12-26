import { catalogue, indexer, type Cotes, type Inventaire } from './domaine/pieces'
import { diagnostiquer, proposer, type Cause, type OptionsSolveur, type Proposition } from './domaine/solveur'

export interface Demande {
  inventaire: Inventaire
  cotes: Cotes
  options: OptionsSolveur
  /** Demande la raison pour laquelle rien ne tient, au lieu des propositions. */
  diagnostic?: boolean
}

self.onmessage = (e: MessageEvent<Demande>) => {
  const { inventaire, cotes, options, diagnostic } = e.data
  const cat = indexer(catalogue(cotes))
  const resultat: Proposition[] | Cause = diagnostic ? diagnostiquer(inventaire, cat, options) : proposer(inventaire, cat, options)
  self.postMessage(resultat)
}
