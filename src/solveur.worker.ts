import type { Voulu } from './domaine/demande'
import { catalogue, indexer, type Cotes, type Inventaire } from './domaine/pieces'
import { diagnostiquer, expliquer, proposer, type Cause, type OptionsSolveur, type Proposition } from './domaine/solveur'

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
  resultat: Proposition[] | Cause | { cause: Cause; proche: Voulu }
}

self.onmessage = (e: MessageEvent<Demande>) => {
  const { numero, inventaire, cotes, options, diagnostic } = e.data
  const cat = indexer(catalogue(cotes))
  const reponse: Reponse = { numero, resultat: diagnostic ? (options.voulu ? expliquer : diagnostiquer)(inventaire, cat, options) : proposer(inventaire, cat, options) }
  self.postMessage(reponse)
}
