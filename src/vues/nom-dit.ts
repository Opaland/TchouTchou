import { avecArticle, direAuPetit } from './lecture'

/** Ce qui se dit plus court, ou autrement, que ce qui s'écrit. Les rails se disent comme dans le guide de montage. */
const COURTS: Record<string, string> = {
  gare: 'La gare',
  arbre: 'L’arbre',
  animal: 'La vache',
  passage: 'Le passage à niveau',
  pilier: 'Le pilier',
  'grand-pont': 'Le grand pont',
  locomotive: 'La locomotive',
  wagon: 'Le wagon',
  voiture: 'La voiture',
}

/** Le nom d'une pièce, d'un décor ou d'un véhicule, avec son article : un seul mot pour toute la famille. */
export const nomDitDe = (id: string, nom: string): string => `${COURTS[id] ?? avecArticle(id, nom)}.`

/** Dit le nom pendant le geste même, à la place de ce qui se disait. Muet sans voix de l'appareil, ou au calme. */
export const direNom = (id: string, nom: string): void => direAuPetit(nomDitDe(id, nom))
