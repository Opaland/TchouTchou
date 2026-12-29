import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'

/** Un petit doigt tape souvent deux fois : sous ce délai, le second appui est du même geste. En millisecondes. */
export const DELAI_DOUBLE_APPUI = 450

/**
 * Au bout du guide, « On l'a monté ! » arrive sous le doigt qui posait la dernière pièce : un second appui,
 * même lent, ne doit pas marquer le circuit à la place de l'enfant. En millisecondes.
 */
export const DELAI_AVANT_DE_MARQUER = 1000

/**
 * Poser un rail prend plus d'une seconde : un second appui sur « Pièce posée », même lent, est du même geste,
 * et ne compte pas une deuxième pièce. En millisecondes.
 */
export const DELAI_ENTRE_DEUX_PIECES = 1000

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

/**
 * Pour un geste qui défait quelque chose : le premier appui l'arme, le bouton dit alors « Oui, … », et le second
 * le fait. Un enfant qui tapote ne fait rien : des appuis rapprochés comptent pour un seul. Toucher ou viser autre
 * chose, ou Échap, désarme. Au clavier, ce sont deux fois Entrée (une touche tenue enfoncée ne compte pas).
 */
export function useDeuxGestes(aConfirmer = true) {
  const [demande, setArme] = useState(false)
  // Plus rien à défaire (le train s'est arrêté, le plein écran s'est quitté autrement) : le bouton se désarme.
  if (demande && !aConfirmer) setArme(false)
  const arme = demande && aConfirmer
  const bouton = useRef<HTMLButtonElement>(null)
  const dernier = useRef(-Infinity)
  useEffect(() => {
    if (!arme) return
    const ailleurs = (e: Event) => {
      if (!(e.target instanceof Node) || !bouton.current?.contains(e.target)) setArme(false)
    }
    const echap = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setArme(false)
    }
    document.addEventListener('pointerdown', ailleurs, true)
    document.addEventListener('focusin', ailleurs)
    document.addEventListener('keydown', echap)
    return () => {
      document.removeEventListener('pointerdown', ailleurs, true)
      document.removeEventListener('focusin', ailleurs)
      document.removeEventListener('keydown', echap)
    }
  }, [arme])
  /** Sans rien à confirmer, un seul appui suffit (un double appui n'en fait toujours qu'un). */
  const appuyer = (e: MouseEvent, geste: () => void) => {
    // Un appui fabriqué pour le second doigt n'a pas de compte de clics : il est pourtant d'un doigt.
    const rapproche = (e.detail > 0 || !e.nativeEvent.isTrusted) && e.timeStamp - dernier.current < DELAI_DOUBLE_APPUI
    dernier.current = e.timeStamp
    if (rapproche) return
    if (aConfirmer && !arme) return setArme(true)
    setArme(false)
    geste()
  }
  const sansRepetition = (e: KeyboardEvent) => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault()
  }
  return { arme, appuyer, props: { ref: bouton, onKeyDown: sansRepetition, 'data-arme': arme || undefined } }
}
