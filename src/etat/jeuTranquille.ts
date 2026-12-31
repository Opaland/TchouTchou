import { creerInterrupteur } from './interrupteur'
import { useMagasin } from './magasin'

/**
 * « Jeu tranquille » : ni médailles, ni défis, ni planche, ni compteurs. Rien n'est effacé, tout revient quand on le coupe.
 *
 * Ce qu'il cache, à tenir à jour (vérifié par tests/e2e/jeu-tranquille.spec.ts) :
 * - l'entrée et l'écran des défis, et le défi ouvert dans l'atelier ;
 * - l'entrée et l'écran de « Ma collection », et le numéro de vignette sur la fiche ;
 * - le drapeau « Monté… », partout où il s'affiche, le bouton « On l'a monté ! » et sa fête ;
 * - l'étoile et le « bravo » d'une mission finie : elle dit « La mission est finie. » ;
 * - le compte des circuits montés et les trois piles de « Mes circuits » ;
 * - dans « Chef de gare » (src/jeu), les étoiles des niveaux, le score pendant la partie, et sur la carte de fin les étoiles,
 *   le record et le temps à battre ; le tableau des scores. Les étoiles se gagnent toujours, en silence : elles ouvrent les niveaux ;
 * - « Seulement des circuits jamais montés », sauf s'il est déjà coché : il faut pouvoir l'enlever.
 *
 * « Et maintenant ? » (une mission, le rangement) n'est pas une récompense : le guide fini le montre, sans rien marquer.
 *
 * « Étoiles du jeu », dans Réglages derrière la porte des grands, reste : c'est là qu'un parent les remet à zéro.
 */
export const jeuTranquille = creerInterrupteur('tchoutchou-jeu-tranquille-v1')
export const useJeuTranquille = () => jeuTranquille.use((s) => s.actif)

/** Referme les défis et la collection s'ils sont ouverts : allumé dans un autre onglet, ou écran retrouvé après un rechargement. L'essai du défi est retenu. */
export function rangerRecompenses(): void {
  const s = useMagasin.getState()
  if (s.atelier && s.horsDefi) s.fermerAtelier()
  if (s.defis) s.montrerDefis(false)
  if (s.collection) s.montrerCollection(false)
}
