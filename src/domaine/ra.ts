/** Où en est la pose du circuit dans la pièce : la caméra s'ouvre (le téléphone peut demander la permission), le sol n'est pas encore trouvé, il l'est, le circuit est posé. */
export type EtatRA = 'ouvre' | 'cherche' | 'sol' | 'pose'

/**
 * Les plans proche et lointain de la caméra en réalité augmentée, en mètres.
 * La vue ordinaire compte en millimètres : ses plans ne conviennent pas ici.
 */
export const PLANS_RA = { pres: 0.05, loin: 40 } as const

/** Au bout de ce temps sans sol, en millisecondes, la consigne dit quoi changer. */
export const ATTENTE_SOL = 15_000

/** `insiste` : le sol reste introuvable depuis un moment. */
export function consigneRA(etat: EtatRA, insiste = false): string {
  if (etat === 'ouvre') return 'La caméra s’ouvre. Si le téléphone demande la permission, acceptez.'
  if (etat === 'cherche' && insiste) return 'Toujours pas de sol. Basculez légèrement le téléphone vers le sol. Il faut un sol à motifs et bien éclairé, ailleurs que dans un train ou une voiture qui roule.'
  if (etat === 'cherche') return 'Je cherche le sol. Basculez légèrement le téléphone vers le sol. Bougez doucement.'
  if (etat === 'sol') return 'Le rond blanc montre le sol : touchez l’écran pour poser le circuit.'
  return 'Le circuit est posé. Touchez l’écran ailleurs pour le déplacer.'
}
