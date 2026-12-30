import type { Conforts } from '../domaine/copie'
import { jeuTranquille } from './jeuTranquille'
import { lectureConfortable } from './lectureConfortable'

/** Les réglages oui ou non qui voyagent avec la copie de secours, et leur nom à l'écran. */
const TOUS = [
  { id: 'jeuTranquille', nom: 'Jeu tranquille', reglage: jeuTranquille },
  { id: 'lectureConfortable', nom: 'Lecture confortable', reglage: lectureConfortable },
] as const

export const lesConforts = (): Conforts => Object.fromEntries(TOUS.map((t) => [t.id, t.reglage.actif()]))
/** Ceux que cette copie allumerait ici, par leur nom. */
export const confortsEnPlus = (lus: Conforts = {}): string[] => TOUS.filter((t) => lus[t.id] && !t.reglage.actif()).map((t) => `« ${t.nom} »`)
export const reprendreConforts = (lus: Conforts = {}) => TOUS.forEach((t) => t.reglage.reprendre(lus[t.id] === true))
export const annulerConforts = () => TOUS.forEach((t) => t.reglage.annuler())
