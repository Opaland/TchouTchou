import { catalogue, indexer, type Cotes, type Inventaire } from './domaine/pieces'
import { diagnostiquer, proposer, type Cause, type OptionsSolveur, type Proposition } from './domaine/solveur'

export interface Demande {
  /** Numéro de la demande, rendu avec la réponse. */
  numero: number
  inventaire: Inventaire
  cotes: Cotes
  options: OptionsSolveur
  /** Demande la raison pour laquelle rien ne tient, au lieu des propositions. */
  diagnostic?: boolean
}

export interface Reponse {
  numero: number
  /** Les propositions ; ou, pour un diagnostic, la raison pour laquelle rien ne tient. */
  resultat: Proposition[] | Cause
}

self.onmessage = (e: MessageEvent<Demande>) => {
  const { numero, inventaire, cotes, options, diagnostic } = e.data
  const cat = indexer(catalogue(cotes))
  const reponse: Reponse = { numero, resultat: diagnostic ? diagnostiquer(inventaire, cat, options) : proposer(inventaire, cat, options) }
  self.postMessage(reponse)
}
