import { catalogue, indexer, type Cotes, type Inventaire } from './domaine/pieces'
import { proposer, type OptionsSolveur, type Proposition } from './domaine/solveur'

export interface Demande {
  inventaire: Inventaire
  cotes: Cotes
  options: OptionsSolveur
}

self.onmessage = (e: MessageEvent<Demande>) => {
  const { inventaire, cotes, options } = e.data
  const resultat: Proposition[] = proposer(inventaire, indexer(catalogue(cotes)), options)
  self.postMessage(resultat)
}
