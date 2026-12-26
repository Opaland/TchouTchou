import { locomotive, MODELE_DEFAUT, type ModeleLoco } from '../domaine/locomotives'

/**
 * Réglages du train gardés sur l'appareil, à part de la caisse et des favoris :
 * le son, la locomotive choisie, le jour ou la nuit.
 */
export interface PreferencesTrain {
  son: boolean
  modele: ModeleLoco
  nuit: boolean
}

export const CLE_TRAIN = 'tchoutchou-train-v1'
const DEFAUT: PreferencesTrain = { son: true, modele: MODELE_DEFAUT, nuit: false }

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
