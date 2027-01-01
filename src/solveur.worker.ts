import { bilan, type Bilan } from './domaine/bilan'
import type { Circuit } from './domaine/circuit'
import { chercherTransformation, type Place, type Transformation } from './domaine/transforme'
import { catalogue, indexer, type Cotes, type Inventaire } from './domaine/pieces'
import { diagnostiquer, expliquer, proposer, type Cause, type Explication, type OptionsSolveur, type Proposition } from './domaine/solveur'
import { casseTetes, indice, type CasseTete } from './domaine/casse-tete'
import type { Element } from './domaine/circuit'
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
  /** Demande les grilles du casse-tête « rails comptés », niveau par niveau. */
  casseTete?: boolean
  /** « Un indice » du casse-tête : la grille et les rails déjà posés. */
  indice?: { grille: CasseTete; posees: Element[] }
  /** « Surprends-moi » : un seul circuit, au hasard. */
  surprise?: boolean
  /** « Le circuit du jour » : l'instant qui donne la date. */
  jour?: number
  /** « Transforme-le » : le circuit monté ; la réponse est le plus proche autre circuit. */
  transforme?: Circuit
  /** Avec `transforme` : la caisse avec laquelle le guide a réparti les appuis. */
  appuis?: Inventaire
  /** Avec `transforme` : les rangs des rails introuvables au montage. */
  trous?: number[]
  /** Avec `transforme` : où le circuit monté est posé dans « Ma pièce ». */
  place?: Place
}

export interface Reponse {
  numero: number
  /** Les propositions (une seule pour une surprise) ; ou, pour un diagnostic, la raison pour laquelle rien ne tient. */
  resultat: Proposition[] | Proposition | Cause | Explication | Renfort | Bilan | Defi[] | CasseTete[][] | Element | 'retirer' | Transformation | null
}

self.onmessage = (e: MessageEvent<Demande>) => {
  const { numero, inventaire, cotes, options, diagnostic, renfort: plus, bilan: compte, defis: defier, surprise, jour, transforme, appuis, trous, place, casseTete, indice: aide } = e.data
  const cat = indexer(catalogue(cotes))
  const resultat = transforme
    ? chercherTransformation(transforme, inventaire, cat, options, appuis, trous, place)
    : surprise
    ? surprendre(inventaire, cat, options)
    : jour !== undefined
    ? circuitDuJour(inventaire, cat, options, jour)
    : aide
    ? indice(aide.grille, aide.posees, cat, cotes.largeur)
    : casseTete
    ? casseTetes(inventaire, cat, cotes.largeur)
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
