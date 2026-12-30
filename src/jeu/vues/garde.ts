import { delaiDappui } from '../../vues/appui'
import { useLayoutEffect, useMemo, useRef, type MouseEvent, type PointerEvent } from 'react'

/** Le second appui d'un double appui, même lent, est du même geste que le premier. En millisecondes. */
export const DELAI_MEME_GESTE = 1000

/** Un petit doigt tape souvent deux fois : sous ce délai, le même aiguillage ne revient pas à sa place. En millisecondes. */
const MEME_APPUI = 700

/**
 * Tourne un aiguillage, sauf si le même doigt vient de le faire. Le délai part de l'aiguillage tourné, pas d'un appui
 * ignoré ni refusé : l'enfant qui tapote n'est pas bloqué. `doigt` : d'où vient l'appui, la table ou le bouton du bas ;
 * absent au clavier, où chaque appui compte.
 */
export function creerGardeAiguillage() {
  let dernier = { cle: '', instant: -Infinity }
  return (id: string, doigt: { ou: string; instant: number } | undefined, tourner: () => boolean): 'ignore' | 'tourne' | 'refuse' => {
    const cle = doigt ? `${doigt.ou} ${id}` : ''
    if (doigt && dernier.cle === cle && doigt.instant - dernier.instant < delaiDappui(MEME_APPUI)) return 'ignore'
    if (!tourner()) return 'refuse'
    dernier = { cle, instant: doigt?.instant ?? 0 }
    return 'tourne'
  }
}

/**
 * Un écran qui s'ouvre sous le doigt n'entend pas le second appui de celui qui l'a ouvert. La garde repart quand
 * `ouverture` change. À la souris, seul un vrai double clic est ignoré ; le clavier passe toujours.
 */
export function useGarde(ouverture: unknown) {
  const depuis = useRef(-Infinity)
  const sourd = useRef(false)
  useLayoutEffect(() => {
    depuis.current = performance.now()
  }, [ouverture])
  return useMemo(() => {
    // L'instant est celui du doigt, pas celui où une machine occupée traite enfin l'appui.
    const tot = (e: { timeStamp: number }) => e.timeStamp - depuis.current < delaiDappui(DELAI_MEME_GESTE)
    return {
      /** L'appui en cours est à ignorer : pour ce qui n'écoute pas les clics, comme la table en 3D. */
      ignore: () => sourd.current,
      props: {
        onPointerDownCapture: (e: PointerEvent) => {
          sourd.current = e.pointerType !== 'mouse' && tot(e)
        },
        onMouseDownCapture: (e: MouseEvent) => {
          if (e.detail > 1 && tot(e)) sourd.current = true
        },
        onClickCapture: (e: MouseEvent) => {
          // Sans compte de clics, l'appui vient du clavier ou d'un lecteur d'écran.
          if (!sourd.current || e.detail === 0) return
          e.stopPropagation()
          e.preventDefault()
        },
      },
    }
  }, [])
}
