import { catalogue, indexer, type Cotes, type Inventaire } from './domaine/pieces'
import { proposer, type OptionsSolveur, type Proposition } from './domaine/solveur'

export interface Demande {
  /** Numéro de la demande, rendu avec la réponse. */
  numero: number
  inventaire: Inventaire
  cotes: Cotes
  options: OptionsSolveur
}

export interface Reponse {
  numero: number
  resultat: Proposition[]
}

self.onmessage = (e: MessageEvent<Demande>) => {
  const { numero, inventaire, cotes, options } = e.data
  const reponse: Reponse = { numero, resultat: proposer(inventaire, indexer(catalogue(cotes)), options) }
  self.postMessage(reponse)
}
