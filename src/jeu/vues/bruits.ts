import { GAINS, lirePreferences } from '../../etat/preferences'

/** Deux bruits propres au jeu : le « toc » de bois du choc, et la petite fanfare de la victoire. */
let ctx: AudioContext | null = null

/** À appeler depuis un appui : sur iPhone, un son né hors d'un geste reste muet. */
export function preparerBruits() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    // Sans son, le jeu continue.
  }
}

function notes(liste: Array<[number, number, number]>, forme: OscillatorType) {
  // « Au calme » : ce sont des bruits du train, ils suivent son volume.
  const volume = 0.18 * GAINS[lirePreferences().volumes.train]
  if (!ctx || volume === 0) return
  for (const [hauteur, debut, duree] of liste) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = forme
    o.frequency.value = hauteur
    g.gain.setValueAtTime(volume, ctx.currentTime + debut)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + debut + duree)
    o.connect(g).connect(ctx.destination)
    o.start(ctx.currentTime + debut)
    o.stop(ctx.currentTime + debut + duree)
  }
}

export const jouerChoc = () => notes([[180, 0, 0.18], [120, 0.08, 0.22]], 'triangle')
export const jouerFete = () => notes([[523, 0, 0.2], [659, 0.18, 0.2], [784, 0.36, 0.2], [1047, 0.54, 0.6]], 'square')
