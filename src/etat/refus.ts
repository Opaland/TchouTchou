import { create } from 'zustand'

/**
 * L'appareil refuse d'enregistrer (mémoire pleine ou bloquée). Jamais gardé : c'est justement ce qui ne marche pas.
 * `refuse` : la dernière écriture a échoué. `lu` : on l'a dit et la personne a répondu, on n'y revient plus.
 */
export const useRefus = create(() => ({ refuse: false, lu: false }))
