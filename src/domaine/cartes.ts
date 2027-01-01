/** Les cartes d'action (issue 75) : des ordres à poser le long des vrais rails, auxquels celui qui pousse le train obéit. */
export interface CarteAction {
  id: 'arret' | 'sifflet' | 'demi-tour' | 'doucement' | 'attends'
  mot: string
  /** Ce que fait le train devant la carte : l'adulte le dit une fois, l'enfant le retient par le dessin. */
  geste: string
  /** Le contour distingue les cartes sans la couleur : imprimante en noir, enfant daltonien. */
  forme: 'octogone' | 'rond' | 'carre' | 'triangle' | 'losange'
  couleur: string
}

export const CARTES: readonly CarteAction[] = [
  { id: 'arret', mot: 'Arrêt', geste: 'Le train s’arrête, jusqu’à ce qu’on dise « En route ! ».', forme: 'octogone', couleur: '#c62828' },
  { id: 'sifflet', mot: 'Sifflet', geste: 'On fait « tchou tchou ! » et le train continue.', forme: 'rond', couleur: '#f9a825' },
  { id: 'demi-tour', mot: 'Demi-tour', geste: 'Le train repart dans l’autre sens.', forme: 'carre', couleur: '#1565c0' },
  { id: 'doucement', mot: 'Doucement', geste: 'Le train avance tout doucement, comme un escargot, jusqu’à la carte suivante.', forme: 'triangle', couleur: '#2e7d32' },
  { id: 'attends', mot: 'Attends 3', geste: 'On compte un, deux, trois, puis le train repart.', forme: 'losange', couleur: '#6a1b9a' },
]

/** Deux de chaque sur la planche : un circuit peut avoir deux arrêts. */
export const EXEMPLAIRES = 2
