/** Les étoiles gagnées, gardées sur l'appareil à part du reste. */
export const CLE_JEU = 'tchoutchou-jeu-v1'

export type Etoiles = Record<string, number>

export function lireEtoiles(): Etoiles {
  try {
    const brut: unknown = JSON.parse(localStorage.getItem(CLE_JEU) ?? '{}')
    if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return {}
    return Object.fromEntries(Object.entries(brut).filter((e): e is [string, number] => Number.isInteger(e[1]) && (e[1] as number) >= 1 && (e[1] as number) <= 3))
  } catch {
    return {}
  }
}

/** Garde le meilleur résultat. */
export function garderEtoiles(niveau: string, n: number): Etoiles {
  const toutes = lireEtoiles()
  if (n > (toutes[niveau] ?? 0)) toutes[niveau] = n
  try {
    localStorage.setItem(CLE_JEU, JSON.stringify(toutes))
  } catch {
    // Navigation privée : les étoiles valent pour cette visite.
  }
  return toutes
}

/** Le premier niveau est ouvert ; chacun des autres s'ouvre quand le précédent est réussi. */
export const ouvert = (ids: string[], etoiles: Etoiles, i: number) => i === 0 || (etoiles[ids[i - 1]!] ?? 0) > 0

/** Le niveau où l'on en est : le premier pas encore réussi ; tout réussi, le dernier. */
export function niveauCourant(ids: string[], etoiles: Etoiles): number {
  const i = ids.findIndex((id) => !etoiles[id])
  return i < 0 ? ids.length - 1 : i
}
