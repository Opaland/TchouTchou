import { creerInterrupteur } from './interrupteur'

/** « Commencer par mon circuit préféré » (issue 86), choisi par les parents dans Réglages, éteint au départ. */
export const commencerPrefere = creerInterrupteur('tchoutchou-commencer-prefere-v1')
export const useCommencerPrefere = () => commencerPrefere.use((s) => s.actif)
