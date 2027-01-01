import type { Circuit } from '../domaine/circuit'
import { encoder } from '../domaine/partage'

/**
 * Après « Transforme-le », le nouveau circuit est sur le tapis tourné comme les rails gardés l'ont laissé, pas comme on le
 * dessine d'ordinaire. Ce sens est gardé sur l'appareil, pour lui seul et pour le dernier circuit transformé : sa fiche,
 * sa carte et son guide le montrent comme l'enfant l'a devant les yeux (issue 1081).
 */
export const CLE_SENS = 'tchoutchou-sens-v1'

export function garderSens(circuit: Circuit, sens: number): void {
  try {
    window.localStorage.setItem(CLE_SENS, JSON.stringify({ de: encoder(circuit), sens }))
  } catch {
    // Stockage refusé ou plein : la fiche le dessine dans son sens ordinaire.
  }
}

/** En degrés, dans le sens des aiguilles ; `undefined` pour tout autre circuit, ou si ce qui est écrit ne se lit pas. */
export function sensDuTapis(circuit: Circuit): number | undefined {
  try {
    const lu = JSON.parse(window.localStorage.getItem(CLE_SENS) ?? 'null') as { de?: unknown; sens?: unknown } | null
    return lu && Number.isFinite(lu.sens) && lu.de === encoder(circuit) ? (lu.sens as number) : undefined
  } catch {
    return undefined
  }
}
