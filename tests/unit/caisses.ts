import type { Inventaire } from '../../src/domaine/pieces'

/**
 * Des caisses écrites en clair pour les tests du solveur. Ce sont les compositions que l'application
 * prêtait aux coffrets Ikea jusqu'au 26/12/2026 ; les vrais coffrets (`COFFRETS`) sont autres, et
 * `coffrets.test.ts` les éprouve. Ici, on veut des caisses qui ne bougent pas quand `COFFRETS` change.
 */

/** Vingt pièces : un ovale, un pont et ses deux piliers. */
export const CAISSE_20: Inventaire = { 'courbe-grande': 8, 'droite-longue': 2, 'droite-courte': 2, rampe: 2, pilier: 2 }

/** Quarante-cinq pièces : des rails des quatre sortes, un pont sur piliers, et le décor. */
export const CAISSE_45: Inventaire = {
  'courbe-grande': 12, 'courbe-petite': 4, 'droite-longue': 6, 'droite-courte': 4, rampe: 2, pilier: 2, tunnel: 1, gare: 1, arbre: 4,
}

/** Cinquante pièces : des rails des quatre sortes, un pont, ses deux piliers et le tunnel qui le porte au croisement. */
export const CAISSE_50: Inventaire = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2, tunnel: 1 }

/** `n` fois la caisse de cinquante pièces. */
export function caisses50(n: number): Inventaire {
  return Object.fromEntries(Object.entries(CAISSE_50).map(([id, q]) => [id, q * n]))
}

/** Cinq cents pièces : dix caisses de cinquante. */
export const CAISSE_500: Inventaire = caisses50(10)
