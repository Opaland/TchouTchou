import { useSyncExternalStore } from 'react'
import { GAINS, lirePreferences } from './preferences'

/** La voix de l'appareil (synthèse du navigateur), commune à la porte des grands et au guide de montage. */
const synthese = () => (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined' ? window.speechSynthesis : null)

export const saitParler = () => synthese() !== null

/** Le volume de la voix dans le guide : « Au calme », et zéro quand le bouton « Son » est coupé. */
export function gainVoix(): number {
  const { son, volumes } = lirePreferences()
  return son ? GAINS[volumes.voix] : 0
}

/** La voix française de l'appareil : de préférence de France, et une voix qui parle sans réseau. */
export function voixFrancaise(): SpeechSynthesisVoice | undefined {
  // Android écrit « fr_FR » là où les autres écrivent « fr-FR ».
  const voix = (synthese()?.getVoices() ?? []).filter((v) => /^fr([-_]|$)/i.test(v.lang))
  const note = (v: SpeechSynthesisVoice) => (v.localService ? 2 : 0) + (/^fr[-_]fr/i.test(v.lang) ? 1 : 0)
  return voix.sort((a, b) => note(b) - note(a))[0]
}

/** Les vieux Safari donnent leurs voix en retard sans prévenir : on regarde de nouveau, en millisecondes. */
const RELECTURES = [300, 1500, 4000]

function guetterVoix(change: () => void) {
  const s = synthese()
  if (!s) return () => {}
  if (typeof s.addEventListener === 'function' && 'onvoiceschanged' in s) {
    s.addEventListener('voiceschanged', change)
    return () => s.removeEventListener('voiceschanged', change)
  }
  const attentes = RELECTURES.map((delai) => window.setTimeout(change, delai))
  return () => attentes.forEach((a) => window.clearTimeout(a))
}

/** Vrai dès que l'appareil a une voix française ; elle arrive souvent après la page. */
export const useVoixFrancaise = () => useSyncExternalStore(guetterVoix, () => voixFrancaise() !== undefined, () => false)

export function taire(): void {
  synthese()?.cancel()
}

/** Dit une phrase, à la place de celle qui se disait. Rien à volume nul, ni page cachée. */
export function dire(texte: string, volume: number, debit = 1): void {
  const s = synthese()
  if (!s) return
  s.cancel()
  if (volume === 0 || document.hidden) return
  const phrase = new SpeechSynthesisUtterance(texte)
  phrase.lang = 'fr-FR'
  const voix = voixFrancaise()
  if (voix) phrase.voice = voix
  phrase.volume = volume
  phrase.rate = debit
  s.speak(phrase)
}
