import type { StateStorage } from 'zustand/middleware'

/**
 * La mémoire de l'appareil, partagée par tous les onglets de l'application. Chacun retient le dernier
 * texte qu'il a lu ou écrit : un texte différent vient donc d'un autre onglet, et se relit avant qu'un
 * appui ici ne l'efface.
 */
let connu: string | null = null
let muet = false

const lire = (nom: string): string | null => {
  try {
    return window.localStorage.getItem(nom)
  } catch {
    // Navigateur qui refuse toute mémoire : l'application marche, sans rien retenir.
    return null
  }
}

export const stockage: StateStorage = {
  getItem: (nom) => (connu = lire(nom)),
  setItem: (nom, texte) => {
    if (muet) return
    try {
      window.localStorage.setItem(nom, texte)
      connu = texte
    } catch {
      // Mémoire pleine ou refusée : l'écran continue. S'arrêter ici laissait une page blanche.
    }
  },
  removeItem: (nom) => {
    try {
      window.localStorage.removeItem(nom)
    } catch {
      // Rien à retirer d'une mémoire refusée.
    }
  },
}

/** Ce qu'un autre onglet a écrit depuis notre dernier passage ; `null` si rien n'a bougé ou si cela ne se lit pas. */
export function ecritAilleurs(nom: string): unknown {
  const texte = lire(nom)
  if (texte === null || texte === connu) return null
  connu = texte
  try {
    return (JSON.parse(texte) as { state?: unknown } | null)?.state ?? null
  } catch {
    return null
  }
}

/** Change l'état sans l'écrire : ce qui vient de la mémoire n'a pas à y retourner, deux onglets se répondraient sans fin. */
export function sansEcrire(changer: () => void) {
  muet = true
  try {
    changer()
  } finally {
    muet = false
  }
}
