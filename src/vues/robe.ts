import { teinteDe } from '../domaine/profils'
import { useMagasin } from '../etat/magasin'

/** La couleur de la locomotive du profil qui joue (issue 17) ; `undefined` : chaque modèle garde la sienne. */
export const useRobe = () => teinteDe(useMagasin((s) => s.profil))
