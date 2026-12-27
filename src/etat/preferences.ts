import { locomotive, MODELE_DEFAUT, type ModeleLoco } from '../domaine/locomotives'

/**
 * Réglages du train gardés sur l'appareil, à part de la caisse et des favoris :
 * le son, la locomotive choisie, le jour ou la nuit, l'ambiance.
 */
export interface PreferencesTrain {
  son: boolean
  modele: ModeleLoco
  nuit: boolean
  /** Oiseaux le jour, grillons la nuit : réglage à part, dans « Réglages ». */
  ambiance: boolean
  /** Dans la locomotive : le poste de conduite à la place des trois boutons. */
  pupitre: boolean
}

export const CLE_TRAIN = 'tchoutchou-train-v1'
const DEFAUT: PreferencesTrain = { son: true, modele: MODELE_DEFAUT, nuit: false, ambiance: true, pupitre: false }

export function lirePreferences(): PreferencesTrain {
  try {
    const brut: unknown = JSON.parse(localStorage.getItem(CLE_TRAIN) ?? 'null')
    if (typeof brut !== 'object' || brut === null) return { ...DEFAUT }
    const d = brut as Record<string, unknown>
    // `locomotive` reconnaît aussi les noms d'avant (« rapide »).
    return {
      son: typeof d.son === 'boolean' ? d.son : DEFAUT.son,
      modele: locomotive(typeof d.modele === 'string' ? d.modele : null).id,
      nuit: typeof d.nuit === 'boolean' ? d.nuit : DEFAUT.nuit,
      ambiance: typeof d.ambiance === 'boolean' ? d.ambiance : DEFAUT.ambiance,
      pupitre: typeof d.pupitre === 'boolean' ? d.pupitre : DEFAUT.pupitre,
    }
  } catch {
    // Stockage refusé ou contenu abîmé : on repart des réglages de départ.
    return { ...DEFAUT }
  }
}

export function ecrirePreferences(p: PreferencesTrain): void {
  try {
    localStorage.setItem(CLE_TRAIN, JSON.stringify(p))
  } catch {
    // Navigation privée : le réglage vaut pour cette visite seulement.
  }
}

/** Le petit train du plan : arrêté par l'utilisateur, il le reste d'un écran et d'une visite à l'autre. */
export const CLE_TRAIN_PLAN = 'tchoutchou-train-plan-v1'

export function trainDuPlanArrete(): boolean {
  try {
    return localStorage.getItem(CLE_TRAIN_PLAN) === 'arret'
  } catch {
    return false
  }
}

export function garderTrainDuPlan(roule: boolean): void {
  try {
    if (roule) localStorage.removeItem(CLE_TRAIN_PLAN)
    else localStorage.setItem(CLE_TRAIN_PLAN, 'arret')
  } catch {
    // Navigation privée : le choix vaut pour cet écran seulement.
  }
}
