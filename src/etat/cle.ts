import { create } from 'zustand'

/**
 * La clé Anthropic du parent. Rangée à part de `tchoutchou-v1` : elle ne suit
 * ni la caisse, ni les liens de partage, et n'est jamais écrite ailleurs.
 */
export const NOM_CLE = 'tchoutchou-cle'

/** Une clé plausible : un seul mot, de longueur raisonnable. Rien n'est vérifié en ligne. */
export function cleValide(texte: string): boolean {
  return /^[\x21-\x7e]{20,300}$/.test(texte)
}

function lire(): string | null {
  try {
    const v = window.localStorage.getItem(NOM_CLE)
    return v && cleValide(v) ? v : null
  } catch {
    return null
  }
}

interface EtatCle {
  cle: string | null
  /** Faux si l'appareil a refusé de garder la clé : elle ne vaut alors que jusqu'à la fermeture. */
  enregistrer: (cle: string) => boolean
  effacer: () => void
}

export const useCle = create<EtatCle>()((set) => ({
  cle: typeof window === 'undefined' ? null : lire(),
  enregistrer: (cle) => {
    set({ cle })
    try {
      window.localStorage.setItem(NOM_CLE, cle)
      return true
    } catch {
      return false
    }
  },
  effacer: () => {
    set({ cle: null })
    try {
      window.localStorage.removeItem(NOM_CLE)
    } catch {
      // Rien à effacer si le stockage est fermé.
    }
  },
}))

let visee = false
/** Demande à Réglages de s'ouvrir sur le champ de la clé. */
export function viserCle() {
  visee = true
}
/** Vrai une seule fois après `viserCle`. */
export function cleVisee(): boolean {
  const v = visee
  visee = false
  return v
}
