import type { Catalogue } from '../domaine/circuit'
import { COFFRET_ESSAI, totalVoie, type Inventaire } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'

/**
 * La caisse qui dit ce qui tient les ponts. Sans rails saisis, on suppose celle d'un coffret
 * courant, comme les idées : son tunnel, et pas de pilier.
 */
export function useCaisseDesAppuis(cat: Catalogue): Inventaire {
  return useMagasin((s) => (totalVoie(s.inventaire, cat) > 0 ? s.inventaire : COFFRET_ESSAI.contenu))
}
