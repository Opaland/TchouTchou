import { useRef, type MouseEvent } from 'react'

/** Un petit doigt tape souvent deux fois : sous ce délai, le second appui est du même geste. En millisecondes. */
export const DELAI_DOUBLE_APPUI = 450

/**
 * Au bout du guide, « On l'a monté ! » arrive sous le doigt qui posait la dernière pièce : un second appui,
 * même lent, ne doit pas marquer le circuit à la place de l'enfant. En millisecondes.
 */
export const DELAI_AVANT_DE_MARQUER = 1000

/**
 * Pour un bouton à deux états : le second appui d'un double appui ne défait pas le premier.
 * Au clavier ou au lecteur d'écran, deux appuis voulus passent toujours : ils n'ont pas de compte de clics.
 */
export function useSansDoubleAppui() {
  const dernier = useRef<{ bouton: EventTarget | null; instant: number }>({ bouton: null, instant: 0 })
  return (e: MouseEvent, geste: () => void) => {
    const double = e.detail > 0 && dernier.current.bouton === e.currentTarget && e.timeStamp - dernier.current.instant < DELAI_DOUBLE_APPUI
    // Le délai repart à chaque appui, même ignoré : un enfant qui tapote ne change l'état qu'une fois.
    dernier.current = { bouton: e.currentTarget, instant: e.timeStamp }
    if (!double) geste()
  }
}
