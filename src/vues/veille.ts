import { useEffect } from 'react'

/**
 * L'écran reste allumé tant que le composant est là (guide de montage, « Transforme-le »). Le verrou tombe quand la page
 * passe à l'arrière-plan : on le reprend au retour.
 */
export function useEcranAllume(): void {
  useEffect(() => {
    let parti = false
    let verrou: WakeLockSentinel | undefined
    const prendre = async () => {
      try {
        const v = await navigator.wakeLock?.request('screen')
        if (parti) void v?.release()
        else verrou = v
      } catch {
        // Refusé (batterie faible, navigateur ancien) : le guide marche quand même.
      }
    }
    const auRetour = () => {
      if (document.visibilityState === 'visible') void prendre()
    }
    void prendre()
    document.addEventListener('visibilitychange', auRetour)
    return () => {
      parti = true
      document.removeEventListener('visibilitychange', auRetour)
      void verrou?.release()
    }
  }, [])
}
