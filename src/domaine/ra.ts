/** Où en est la pose du circuit dans la pièce : le sol n'est pas encore trouvé, il l'est, le circuit est posé. */
export type EtatRA = 'cherche' | 'sol' | 'pose'

/**
 * Les plans proche et lointain de la caméra en réalité augmentée, en mètres.
 * La vue ordinaire compte en millimètres : ses plans ne conviennent pas ici.
 */
export const PLANS_RA = { pres: 0.05, loin: 40 } as const

export function consigneRA(etat: EtatRA): string {
  if (etat === 'cherche') return 'Je cherche le sol. Bougez doucement le téléphone en regardant par terre.'
  if (etat === 'sol') return 'Le rond blanc montre le sol : touchez l’écran pour poser le circuit.'
  return 'Le circuit est posé. Touchez l’écran ailleurs pour le déplacer.'
}
