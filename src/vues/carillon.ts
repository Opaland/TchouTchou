import { useEffect, useRef } from 'react'
import { lirePreferences } from '../etat/preferences'

/** Le temps que le carillon finisse de sonner quand on quitte aussitôt l'atelier, en millisecondes. */
const FIN_DU_CARILLON = 5000

/**
 * Le carillon de gare fête un défi réussi, au moment où la boucle se ferme : pas en rouvrant un défi déjà fini.
 * Il suit le bouton muet et le volume des bruits du train d'« Au calme » ; son coupé, rien n'est même chargé.
 */
export function useCarillonDefi(enDefi: boolean, reussi: boolean) {
  const sonner = useRef<Promise<(() => void) | null> | null>(null)
  useEffect(() => {
    if (!enDefi) return
    let ctx: AudioContext | null = null
    // Un son ne peut naître que pendant un geste : il se prépare à la première pièce touchée, et la cloche a le temps d'arriver.
    const preparer = () => {
      const { son, volumes } = lirePreferences()
      const Contexte = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!son || volumes.train === 'coupe' || !Contexte) return
      if (ctx) {
        // Un appel ou une autre application l'a interrompu : le geste suivant le relance.
        if (ctx.state !== 'running') void ctx.resume().catch(() => undefined)
        return
      }
      try {
        const neuf = new Contexte()
        ctx = neuf
        sonner.current = import('../trois/son').then((m) => m.preparerCarillon(neuf)).catch(() => null)
      } catch {
        // Pas de son sur cet appareil : l'étoile et le train suffisent.
      }
    }
    // Page cachée, le contexte s'endort : il garderait le haut-parleur éveillé pour rien.
    const veiller = () => {
      if (!ctx || ctx.state === 'closed') return
      void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => undefined)
    }
    window.addEventListener('click', preparer, true)
    document.addEventListener('visibilitychange', veiller)
    return () => {
      window.removeEventListener('click', preparer, true)
      document.removeEventListener('visibilitychange', veiller)
      sonner.current = null
      const quitte = ctx
      if (quitte) window.setTimeout(() => void quitte.close().catch(() => undefined), FIN_DU_CARILLON)
    }
  }, [enDefi])
  const avant = useRef(reussi)
  useEffect(() => {
    const vient = reussi && !avant.current
    avant.current = reussi
    // La cloche peut arriver après coup, sur un réseau lent : entre-temps, la boucle s'est peut-être rouverte.
    if (vient) void sonner.current?.then((jouer) => avant.current && jouer?.())
  }, [reussi])
}
