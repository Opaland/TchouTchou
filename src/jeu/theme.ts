/** Les décors au choix : ce qu'il y a autour du circuit. Sans moteur 3D, pour le menu comme pour la scène. */
import { useRefus } from '../etat/refus'

export const THEMES = ['campagne', 'ville', 'metro', 'farwest', 'espace'] as const
export type Theme = (typeof THEMES)[number]

/** Le nom écrit sur le bouton. */
export const NOMS_THEMES: Record<Theme, string> = { campagne: 'Campagne', ville: 'Ville', metro: 'Métro', farwest: 'Far West', espace: 'Espace' }
/** Le nom dit à voix haute, avec son article. */
export const DITS_THEMES: Record<Theme, string> = { campagne: 'La campagne', ville: 'La ville', metro: 'Le métro', farwest: 'Le Far West', espace: 'L’espace' }
export const DESSINS_THEMES: Record<Theme, string> = { campagne: '🌳', ville: '🏠', metro: '🚇', farwest: '🌵', espace: '🚀' }

const CLE = 'tchoutchou-jeu-decor'

export function lireTheme(): Theme {
  try {
    const t = localStorage.getItem(CLE) as Theme
    return THEMES.includes(t) ? t : 'campagne'
  } catch {
    return 'campagne'
  }
}

export function garderTheme(t: Theme) {
  try {
    localStorage.setItem(CLE, t)
  } catch {
    // Navigation privée ou mémoire pleine : le choix vaut pour cette visite, et l'écran le dit.
    useRefus.setState({ refuse: true })
  }
}
