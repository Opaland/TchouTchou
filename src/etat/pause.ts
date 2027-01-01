import { creerInterrupteur } from './interrupteur'

/**
 * Les pauses choisies par les parents, pour revenir au circuit en bois (issue 1078). Éteintes au départ : tout est là.
 * Rien n'est effacé, et aucun écran de l'enfant ne dit ce qui manque.
 *
 * `sansRelief` : plus de « En relief » ni de « Dans la locomotive » (avec eux le casque, la caméra et le plein écran de la 3D),
 * d'où que l'on vienne. Le plan, son train, le guide et l'image restent.
 * `sansJeu` : ni le wagon « Jouer » ni « Piloter dans le jeu » ; une partie ouverte se referme.
 *
 * Vérifié par tests/e2e/pause-relief.spec.ts : une nouvelle entrée vers la 3D s'y ajoute.
 */
export const sansRelief = creerInterrupteur('tchoutchou-sans-relief-v1')
export const useSansRelief = () => sansRelief.use((s) => s.actif)
export const sansJeu = creerInterrupteur('tchoutchou-sans-jeu-v1')
export const useSansJeu = () => sansJeu.use((s) => s.actif)
