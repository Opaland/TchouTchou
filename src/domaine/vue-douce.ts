/**
 * La « vue douce » depuis la locomotive, contre le mal des transports : l'œil avance et tourne moins vite, l'image
 * s'élargit, et l'horizon ne bouge plus. Millimètres, secondes, degrés. Sans interface.
 */

/** Le plus vite que l'œil avance, en millimètres par seconde : « Doucement » roule à 150, « Vite » va encore un peu plus vite. */
export const PLAFOND = 190
/** Le plus vite que l'image tourne dans une courbe, en radians par seconde : environ 45 degrés. */
const ROTATION = 0.8
/** Une courbe très serrée ne met pas le train au pas. */
const PLANCHER = 60
/** Ce que perd, par seconde, un train trop rapide pour la vue douce : il ralentit, il ne pile pas. */
const RALENTI = 120

/** Le champ de vision, en degrés, du haut en bas de l'image. */
export const CHAMP = { ordinaire: 68, douce: 80 } as const

/** Ce que la famille a choisi ; sans choix, ce que l'appareil demande (« moins d'animations »). */
export const vueDouceActive = (choix: boolean | undefined, mouvementsReduits: boolean): boolean => choix ?? mouvementsReduits

/** La vitesse que la vue douce permet là où la voie tourne d'autant (`courbure` : inverse du rayon, signe indifférent). */
export function plafondDoux(courbure: number): number {
  return Math.min(PLAFOND, Math.max(PLANCHER, ROTATION / Math.max(1e-6, Math.abs(courbure))))
}

/** `suivante` : la vitesse que le train allait prendre après `dt` secondes. Au-dessus du plafond, il y redescend sans à-coup. */
export function adoucir(vitesse: number, suivante: number, courbure: number, dt: number): number {
  const plafond = plafondDoux(courbure)
  return suivante <= plafond ? suivante : Math.max(plafond, Math.min(suivante, vitesse - RALENTI * dt))
}
