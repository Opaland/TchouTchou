import { GAINS, lirePreferences } from '../etat/preferences'

/**
 * Le « clac » du rail qui retombe dans la caisse : deux petits coups de bois, fabriqués sur place. Il suit le bouton
 * muet et le volume des bruits du train d'« Au calme » ; à appeler pendant un geste, sinon le navigateur se tait.
 */
export function clac(): void {
  const { son, volumes } = lirePreferences()
  const gain = son ? GAINS[volumes.train] : 0
  const Contexte = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (gain === 0 || !Contexte) return
  try {
    const ctx = new Contexte()
    const bruit = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.05), ctx.sampleRate)
    const points = bruit.getChannelData(0)
    // Un bruit qui s'éteint très vite : du bois contre du bois.
    for (let i = 0; i < points.length; i++) points[i] = (Math.random() * 2 - 1) * Math.exp((-9 * i) / points.length)
    for (const [quand, hauteur, force] of [[0, 1100, 0.5], [0.07, 750, 0.3]] as const) {
      const source = new AudioBufferSourceNode(ctx, { buffer: bruit })
      source
        .connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: hauteur, Q: 3 }))
        .connect(new GainNode(ctx, { gain: force * gain }))
        .connect(ctx.destination)
      source.start(ctx.currentTime + quand)
    }
    window.setTimeout(() => void ctx.close().catch(() => undefined), 500)
  } catch {
    // Pas de son sur cet appareil : le rail part quand même, et le bandeau le dit.
  }
}
