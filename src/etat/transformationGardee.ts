import type { Circuit } from '../domaine/circuit'
import { decoder, encoder } from '../domaine/partage'
import type { Transformation } from '../domaine/transforme'

/**
 * La transformation en route : le tapis est à moitié défait, quitter ou recharger la page ne doit pas la faire
 * recommencer (issue 1080). Une seule, gardée sur l'appareil, pour le circuit tel qu'il était monté.
 */
export const CLE_TRANSFORME = 'tchoutchou-transforme-v1'

const depart = (monte: Circuit, trous: readonly number[]) => `${encoder(monte)} ${trous.join(',')}`

export function garderTransformation(monte: Circuit, trous: readonly number[], transformation: Transformation, geste: number): void {
  try {
    window.localStorage.setItem(CLE_TRANSFORME, JSON.stringify({ de: depart(monte, trous), geste, transformation }))
  } catch {
    // Stockage refusé ou plein : la transformation se suit tant que l'écran reste ouvert.
  }
}

export function oublierTransformation(): void {
  try {
    window.localStorage.removeItem(CLE_TRANSFORME)
  } catch {
    // Stockage refusé : rien n'y a été écrit.
  }
}

/** Où l'on en était avec ce circuit ; `null` s'il n'y a rien, ou si ce qui est écrit ne se lit pas. */
export function transformationGardee(monte: Circuit, trous: readonly number[]): { transformation: Transformation; geste: number } | null {
  try {
    const lu = JSON.parse(window.localStorage.getItem(CLE_TRANSFORME) ?? 'null') as { de?: unknown; geste?: unknown; transformation?: Transformation } | null
    if (!lu || lu.de !== depart(monte, trous) || !lu.transformation) return null
    const { circuit, origine, gardes, restes, enlever, poser, pas } = lu.transformation
    const geste = lu.geste as number
    const listes = [gardes, restes, enlever, poser, pas].every(Array.isArray)
    if (!listes || !decoder(encoder(circuit)) || !Number.isFinite(origine.x + origine.y + origine.cap)) return null
    if (!Number.isInteger(geste) || geste < 0 || geste > pas.length) return null
    return { transformation: lu.transformation, geste }
  } catch {
    return null
  }
}
