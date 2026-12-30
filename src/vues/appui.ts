import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'

/** Un petit doigt tape souvent deux fois : sous ce délai, le second appui est du même geste. En millisecondes. */
export const DELAI_DOUBLE_APPUI = 450

/**
 * Quand un geste met autre chose sous le même doigt (ou sous la touche Entrée), un second appui, même lent, est
 * encore du même geste : poser un rail, lire un échange ou voir la fête prend plus d'une seconde. En millisecondes.
 */
export const DELAI_GARDE = 1000

/** Une touche tenue enfoncée ne compte pas pour plusieurs appuis. */
export const sansRepetition = (e: KeyboardEvent) => {
  if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault()
}

export function creerGarde() {
  let depart = Number.NEGATIVE_INFINITY
  const depuis = (instant: number) => instant - depart
  const partir = (instant: number) => {
    depart = instant
  }
  /** Vrai s'il faut ignorer cet appui. Le délai repart alors, sauf avis contraire : tant qu'on tapote, rien ne se passe. */
  const tropTot = (instant: number, repart = true) => {
    const trop = depuis(instant) < DELAI_GARDE
    if (trop && repart) partir(instant)
    return trop
  }
  return { partir, depuis, tropTot }
}

/** Une garde d'une seconde : `partir` la lance, `tropTot` dit s'il faut ignorer un appui. Les instants sont ceux des événements. */
export const useGarde = () => useState(creerGarde)[0]

/** La même, pour des boutons qui montrent qu'ils n'obéissent pas : `eteint` est vrai tant qu'elle dure. */
export function useGardeVisible() {
  const garde = useGarde()
  const [attente, setAttente] = useState(0)
  useEffect(() => {
    if (!attente) return
    const fin = window.setTimeout(() => setAttente(0), DELAI_GARDE)
    return () => window.clearTimeout(fin)
  }, [attente])
  const partir = (instant: number) => {
    garde.partir(instant)
    setAttente(instant)
  }
  const tropTot = (instant: number, repart = true) => {
    const trop = garde.tropTot(instant, false)
    if (trop && repart) partir(instant)
    return trop
  }
  return { partir, tropTot, depuis: garde.depuis, eteint: attente > 0 }
}

/**
 * Pour le bouton qui reçoit le focus à la place de celui qu'on vient d'actionner au clavier : une touche tenue, ou un
 * second Entrée dans la seconde, ne l'actionne pas. `arriver` se dit quand le focus arrive ; au doigt, rien ne change.
 */
export function useFocusRecu() {
  const garde = useGarde()
  return useMemo(
    () => ({
      arriver: () => garde.partir(performance.now()),
      /** Un appui sans compte de clics vient du clavier ou du lecteur d'écran. */
      ignore: (e: MouseEvent) => e.detail === 0 && garde.tropTot(e.timeStamp),
    }),
    [garde],
  )
}

/**
 * Pour un bouton à deux états : le second appui d'un double appui ne défait pas le premier.
 * Au clavier ou au lecteur d'écran, deux appuis voulus passent toujours : ils n'ont pas de compte de clics.
 */
export function useSansDoubleAppui() {
  const dernier = useRef<{ bouton: EventTarget | null; instant: number }>({ bouton: null, instant: 0 })
  return (e: MouseEvent, geste: () => void, repart = true) => {
    const double = e.detail > 0 && dernier.current.bouton === e.currentTarget && e.timeStamp - dernier.current.instant < DELAI_DOUBLE_APPUI
    // Le délai repart à chaque appui, même ignoré : un enfant qui tapote ne change l'état qu'une fois. Sauf avis
    // contraire, pour un bouton qui avance d'un cran à chaque fois : tapoté, il continue.
    if (!double || repart) dernier.current = { bouton: e.currentTarget, instant: e.timeStamp }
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
  return { arme, appuyer, props: { ref: bouton, onKeyDown: sansRepetition, 'data-arme': arme || undefined } }
}

/**
 * Un appui franc sur une image qu'on fait aussi tourner : un doigt qui a glissé, ou un second doigt, n'a rien touché.
 * `appui` reçoit le point visé, en pixels de l'image.
 */
export function ecouterAppuis(image: HTMLElement, appui: (x: number, y: number) => void): void {
  let depart: { id: number; x: number; y: number } | null = null
  image.addEventListener('pointerdown', (e) => {
    depart = e.isPrimary && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null
  })
  image.addEventListener('pointermove', (e) => {
    if (depart?.id === e.pointerId && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > (e.pointerType === 'touch' ? 16 : 8)) depart = null
  })
  image.addEventListener('pointerup', (e) => {
    const pose = depart
    depart = null
    if (!pose || pose.id !== e.pointerId) return
    const r = image.getBoundingClientRect()
    appui(e.clientX - r.x, e.clientY - r.y)
  })
}
