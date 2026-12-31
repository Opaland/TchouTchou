import { bilan, type Bilan } from './domaine/bilan'
import type { Voulu } from './domaine/demande'
import { catalogue, indexer, type Cotes, type Inventaire } from './domaine/pieces'
import { diagnostiquer, expliquer, proposer, type Cause, type OptionsSolveur, type Proposition } from './domaine/solveur'
import { defis, type Defi } from './domaine/defis'
import { renfort, type Renfort } from './domaine/renfort'
import { circuitDuJour, surprendre } from './domaine/surprise'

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
  /** Demande le bilan de la caisse : ce qui dort, ce qui bloque. */
  bilan?: boolean
  /** Demande les défis que cette caisse permet. */
  defis?: boolean
  /** « Surprends-moi » : un seul circuit, au hasard. */
  surprise?: boolean
  /** « Le circuit du jour » : l'instant qui donne la date. */
  jour?: number
}

export interface Reponse {
  numero: number
  /** Les propositions (une seule pour une surprise) ; ou, pour un diagnostic, la raison pour laquelle rien ne tient. */
  resultat: Proposition[] | Proposition | Cause | { cause: Cause; proche: Voulu; rails?: number } | Renfort | Bilan | Defi[] | null
}

self.onmessage = (e: MessageEvent<Demande>) => {
  const { numero, inventaire, cotes, options, diagnostic, renfort: plus, bilan: compte, defis: defier, surprise, jour } = e.data
  const cat = indexer(catalogue(cotes))
  const resultat = surprise
    ? surprendre(inventaire, cat, options)
    : jour !== undefined
    ? circuitDuJour(inventaire, cat, options, jour)
    : defier
    ? defis(inventaire, cat, options)
    : compte
    ? bilan(inventaire, cat, options)
    : plus
    ? renfort(inventaire, cat, options)
    : diagnostic
      ? (options.voulu || options.taille !== undefined ? expliquer : diagnostiquer)(inventaire, cat, options)
      : proposer(inventaire, cat, options)
  const reponse: Reponse = { numero, resultat }
  self.postMessage(reponse)
}
