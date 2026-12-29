import { create } from 'zustand'
import type { Mesures } from '../domaine/calibrage'

/**
 * Ce qui est tapé dans Réglages et pas encore enregistré. Changer d'écran ne
 * l'efface plus ; fermer ou recharger l'application, si : rien n'en est écrit
 * sur l'appareil, et une clé non enregistrée ne sert à aucune analyse.
 */
interface Saisies {
  /** Les seules mesures retouchées, telles qu'elles sont tapées, en centimètres : les autres restent celles enregistrées, même changées dans une autre fenêtre. */
  mesures: Partial<Record<keyof Mesures, string>>
  /** Pourquoi le dernier enregistrement des mesures a été refusé, tant qu'on n'y a pas retouché. `pour` : les mesures enregistrées d'alors ; changées dans une autre fenêtre, la raison peut ne plus être vraie. */
  refus: { champ: keyof Mesures | null; texte: string; pour: string } | null
  cle: string
  /** La case « Se souvenir », si on y a touché : elle suit la clé tapée, sinon la clé serait gardée contre ce choix. */
  seSouvenir: boolean | null
}

export const useSaisies = create<Saisies>()(() => ({ mesures: {}, refus: null, cle: '', seSouvenir: null }))
