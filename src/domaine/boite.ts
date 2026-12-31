import type { Circuit } from './circuit'
import { signature } from './signature'

/** Le huit imprimé sur les boîtes Lillabo de 20 et de 45 pièces (docs/COFFRETS.md), écrit comme une signature. */
const HUIT_DE_LA_BOITE = 'DDDDDDLLGGGGGGMN'

/** Vrai pour le circuit que la famille a vu sur sa boîte : la même forme, quel que soit son nom ici (issue 401). */
export const estCeluiDeLaBoite = (c: Circuit): boolean => signature(c) === HUIT_DE_LA_BOITE
