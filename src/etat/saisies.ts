import { create } from 'zustand'

/**
 * Ce qui est tapé dans Réglages et pas encore enregistré. Changer d'écran ne
 * l'efface plus ; fermer ou recharger l'application, si : rien n'en est écrit
 * sur l'appareil, et une clé non enregistrée ne sert à aucune analyse.
 */
interface Saisies {
  /** Les mesures telles qu'elles sont tapées, en centimètres ; nul si elles sont celles enregistrées. */
  mesures: { droiteLongue: string; droiteCourte: string; diametreCercle: string } | null
  cle: string
}

export const useSaisies = create<Saisies>()(() => ({ mesures: null, cle: '' }))
