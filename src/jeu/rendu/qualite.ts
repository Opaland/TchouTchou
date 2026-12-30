/** Trois niveaux de rendu. Le jeu choisit selon l'appareil, et descend d'un cran s'il peine. */
import type { Engine } from '@babylonjs/core/Engines/engine'

export type Qualite = 'maximum' | 'allege' | 'econome'

/** `localStorage.setItem('tchoutchou-jeu-qualite', 'maximum')` fige un niveau, pour juger ou mesurer. */
const CLE = 'tchoutchou-jeu-qualite'
const NIVEAUX: Qualite[] = ['maximum', 'allege', 'econome']

/** Sans carte graphique, chaque point peint est calculé par le processeur. */
export const sansCarte = (moteur: Engine) => /swiftshader|llvmpipe|software/i.test(moteur.getGlInfo().renderer)

/** Ce à quoi l'appareil a dû descendre : le niveau suivant repart de là, sans nouvel à-coup. */
let retenue: Qualite | null = null
export const retenir = (q: Qualite | null) => {
  retenue = q
}

export function choisirQualite(moteur: Engine): { qualite: Qualite; imposee: boolean } {
  try {
    const voulue = localStorage.getItem(CLE) as Qualite
    if (NIVEAUX.includes(voulue)) return { qualite: voulue, imposee: true }
  } catch {
    // Pas de stockage : on juge sur l'appareil.
  }
  if (retenue) return { qualite: retenue, imposee: false }
  // Sans carte graphique, chaque effet coûte cher.
  if (moteur.webGLVersion < 2 || sansCarte(moteur)) return { qualite: 'econome', imposee: false }
  const memoire = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  const petit = window.matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 || memoire <= 4
  return { qualite: petit ? 'allege' : 'maximum', imposee: false }
}

export const moinsFin = (q: Qualite): Qualite => NIVEAUX[Math.min(NIVEAUX.length - 1, NIVEAUX.indexOf(q) + 1)]!

/** En dessous de ce nombre d'images par seconde, on allège. */
export const SEUILS: Record<Qualite, number> = { maximum: 28, allege: 22, econome: 0 }

/**
 * L'écart entre deux images (`reel`, en secondes) dit-il quelque chose de l'appareil ? Pas après une mise en veille, ni
 * quand le navigateur ne donne plus qu'un battement par seconde à une page couverte : l'image, elle, n'a demandé
 * qu'un court `travail`.
 */
export const mesurable = (reel: number, travail: number) => reel <= 3 && !(Math.abs(reel - 1) < 0.06 && travail < 0.1)
