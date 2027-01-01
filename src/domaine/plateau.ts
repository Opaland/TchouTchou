import type { Catalogue, Circuit } from './circuit'
import type { Inventaire } from './pieces'
import { aSortir } from './validation'

/**
 * Le plateau (issue 63) : juste les pièces que le guide fait poser, appuis du pont compris, et les `abris` (tunnels
 * posés par-dessus la voie). S'il en reste ou s'il en manque à la fin, l'enfant voit seul qu'il y a une erreur.
 */
export function plateauDe(c: Circuit, cat: Catalogue, inv: Inventaire, abris = 0): Inventaire {
  // Aucun tunnel de plus que ceux qu'on dit : le plan du guide est déjà décidé.
  const besoin = aSortir(c, cat, inv, 0, 0)
  if (abris > 0) besoin['tunnel'] = (besoin['tunnel'] ?? 0) + abris
  return besoin
}
