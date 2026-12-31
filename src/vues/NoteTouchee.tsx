import { useCallback, useEffect, useState } from 'react'
import { Icone } from './Icone'

/** Le temps que la note reste au-dessus de ce qu'on a touché, en millisecondes. */
const DUREE = 1500

/**
 * Avec « réduire les animations », le paysage touché ne bouge pas : une note immobile, au-dessus du doigt, montre qu'il a
 * répondu, même le son coupé.
 */
export function useNoteTouchee() {
  const [ou, setOu] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => {
    if (!ou) return
    const fin = window.setTimeout(() => setOu(null), DUREE)
    return () => window.clearTimeout(fin)
  }, [ou])
  const montrer = useCallback((x: number, y: number) => setOu({ x, y }), [])
  return {
    montrer,
    note: ou && (
      <span className="note-touchee" style={{ left: ou.x, top: ou.y }} aria-hidden="true">
        <Icone nom="note" />
      </span>
    ),
  }
}
