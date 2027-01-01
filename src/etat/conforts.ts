import type { Conforts } from '../domaine/copie'
import { commencerPrefere } from './commencerPrefere'
import { jeuTranquille } from './jeuTranquille'
import { lectureConfortable } from './lectureConfortable'
import { sansJeu, sansRelief } from './pause'
import { sansPlateau } from './sansPlateau'
import { annulerTri, reprendreTri, useTri } from './triIdees'

/** Les réglages oui ou non qui voyagent avec la copie de secours, et leur nom à l'écran. */
const TOUS = [
  { id: 'jeuTranquille', nom: 'Jeu tranquille', reglage: jeuTranquille },
  { id: 'lectureConfortable', nom: 'Lecture confortable', reglage: lectureConfortable },
  { id: 'sansRelief', nom: 'Pause du relief', reglage: sansRelief },
  { id: 'sansJeu', nom: 'Pause de Chef de gare', reglage: sansJeu },
  { id: 'sansPlateau', nom: 'Montage sans plateau à préparer', reglage: sansPlateau },
  { id: 'commencerPrefere', nom: 'Commencer par mon circuit préféré', reglage: commencerPrefere },
] as const

export const lesConforts = (): Conforts => ({ ...Object.fromEntries(TOUS.map((t) => [t.id, t.reglage.actif()])), triIdees: useTri.getState().tri })
/** Ceux que cette copie allumerait ici, par leur nom. */
export const confortsEnPlus = (lus: Conforts = {}): string[] => TOUS.filter((t) => lus[t.id] && !t.reglage.actif()).map((t) => `« ${t.nom} »`)
export const reprendreConforts = (lus: Conforts = {}) => {
  TOUS.forEach((t) => t.reglage.reprendre(lus[t.id] === true))
  reprendreTri(lus.triIdees)
}
export const annulerConforts = () => {
  TOUS.forEach((t) => t.reglage.annuler())
  annulerTri()
}
