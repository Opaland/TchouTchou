import { create } from 'zustand'

/**
 * L'appareil refuse d'enregistrer (mémoire pleine ou bloquée). Jamais gardé : c'est justement ce qui ne marche pas.
 * `refuse` : la dernière écriture a échoué. `lu` : on l'a dit et la personne a répondu, on n'y revient plus.
 */
export const useRefus = create(() => ({ refuse: false, lu: false }))

/**
 * La sauvegarde manquait ou ne se lisait plus, et les caisses sont revenues de leur double : tout, sauf ce que
 * contenait celle qui était ouverte. `caisse` : son nom, tant que l'écran le dit. Jamais gardé.
 */
export const useRetrouvees = create<{ caisse: string | null; autres: number }>(() => ({ caisse: null, autres: 0 }))
