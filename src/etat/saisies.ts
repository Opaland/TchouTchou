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
  /** La case « Se souvenir », si on y a touché : elle suit la clé tapée, sinon la clé serait gardée contre ce choix. */
  seSouvenir: boolean | null
}

export const useSaisies = create<Saisies>()(() => ({ mesures: null, cle: '', seSouvenir: null }))
