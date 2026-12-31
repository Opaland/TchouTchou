/** Les ambiances au choix : le temps qu'il fait et l'heure qu'il est. Sans moteur 3D, pour l'écran comme pour la scène. */
import { useRefus } from '../etat/refus'
import type { Theme } from './theme'

export const AMBIANCES = ['beau', 'soir', 'nuit', 'pluie', 'neige', 'brouillard', 'vent'] as const
export type Ambiance = (typeof AMBIANCES)[number]

export const NOMS_AMBIANCES: Record<Ambiance, string> = {
  beau: 'Beau temps',
  soir: 'Soleil couchant',
  nuit: 'Nuit',
  pluie: 'Pluie',
  neige: 'Neige',
  brouillard: 'Brouillard',
  vent: 'Vent',
}

export const DESSINS_AMBIANCES: Record<Ambiance, string> = { beau: '☀️', soir: '🌇', nuit: '🌙', pluie: '🌧️', neige: '❄️', brouillard: '🌫️', vent: '🌬️' }

/** Le temps qu'il fait seul, sans l'heure : le choix de la vue « En relief », qui a son bouton « Nuit » à part. */
export const METEOS = ['beau', 'pluie', 'neige', 'brouillard', 'vent'] as const satisfies readonly Ambiance[]
export type Meteo = (typeof METEOS)[number]
export const estMeteo = (v: unknown): v is Meteo => (METEOS as readonly unknown[]).includes(v)

/** Les décors couverts : ni la pluie ni la neige n’y tombent. */
const A_COUVERT: Partial<Record<Theme, string>> = { metro: 'sous terre', espace: 'dans l’espace' }

/** Ce que le bouton du temps annonce : il ne promet pas ce que le décor ne montre pas. */
export function direAmbiance(a: Ambiance, theme: Theme): string {
  const lieu = A_COUVERT[theme]
  return lieu && (a === 'pluie' || a === 'neige') ? `${NOMS_AMBIANCES[a]}\u00a0: ${lieu}, rien ne tombe` : NOMS_AMBIANCES[a]
}

const CLE = 'tchoutchou-jeu-ambiance'

export function lireAmbiance(): Ambiance {
  try {
    const a = localStorage.getItem(CLE) as Ambiance
    return AMBIANCES.includes(a) ? a : 'beau'
  } catch {
    return 'beau'
  }
}

export function garderAmbiance(a: Ambiance) {
  try {
    localStorage.setItem(CLE, a)
  } catch {
    // Navigation privée ou mémoire pleine : le choix vaut pour cette visite, et l'écran le dit.
    useRefus.setState({ refuse: true })
  }
}
