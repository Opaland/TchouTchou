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
 * - « Seulement des circuits jamais montés », sauf s'il est déjà coché : il faut pouvoir l'enlever.
 *
 * « Et maintenant ? » (une mission, le rangement) n'est pas une récompense : le guide fini le montre, sans rien marquer.
 *
 * « Chef de gare » (src/jeu) garde ses étoiles.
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
