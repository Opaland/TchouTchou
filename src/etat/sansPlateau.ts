import { creerInterrupteur } from './interrupteur'

/**
 * Les parents coupent « Prépare ton plateau » (issue 1095). Éteint au départ : le plateau est là.
 * Coupé, le guide commence à la première pièce, et sa fin ne parle plus de plateau.
 */
export const sansPlateau = creerInterrupteur('tchoutchou-sans-plateau-v1')
export const useSansPlateau = () => sansPlateau.use((s) => s.actif)
