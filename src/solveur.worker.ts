import type { Voulu } from './domaine/demande'
import { catalogue, indexer, type Cotes, type Inventaire } from './domaine/pieces'
import { diagnostiquer, expliquer, proposer, type Cause, type OptionsSolveur, type Proposition } from './domaine/solveur'
import { defis, type Defi } from './domaine/defis'
import { renfort, type Renfort } from './domaine/renfort'

export interface Demande {
  /** Numéro de la demande, rendu avec la réponse. */
  numero: number
  inventaire: Inventaire
  cotes: Cotes
  options: OptionsSolveur
  /** Demande la raison pour laquelle rien ne tient, au lieu des propositions. */
  diagnostic?: boolean
  /** Demande quelles pièces de plus ouvriraient de nouveaux circuits. */
  renfort?: boolean
  /** Demande les défis que cette caisse permet. */
  defis?: boolean
}

export interface Reponse {
  numero: number
  /** Les propositions ; ou, pour un diagnostic, la raison pour laquelle rien ne tient. */
  resultat: Proposition[] | Cause | { cause: Cause; proche: Voulu } | Renfort | Defi[] | null
}

self.onmessage = (e: MessageEvent<Demande>) => {
  const { numero, inventaire, cotes, options, diagnostic, renfort: plus, defis: defier } = e.data
  const cat = indexer(catalogue(cotes))
  const resultat = defier
    ? defis(inventaire, cat, options)
    : plus
    ? renfort(inventaire, cat, options)
    : diagnostic
      ? (options.voulu ? expliquer : diagnostiquer)(inventaire, cat, options)
      : proposer(inventaire, cat, options)
  const reponse: Reponse = { numero, resultat }
  self.postMessage(reponse)
}
