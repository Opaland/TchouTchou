import { useSyncExternalStore, type ReactNode } from 'react'
import '../styles/aides-atelier.css'

/**
 * La hauteur d'écran qu'il faut pour que la colonne, à côté du plan, porte une aide, ou deux, au-dessus d'« Annuler » et
 * de « Refaire » sans devenir plus haute que le plan : sinon la palette sauterait à la première pièce. Les deux tiroirs
 * raccourcissent le plan. Sur un écran d'ordinateur, il est toujours assez haut.
 */
const LARGE = '(min-width: 60rem) and (min-height: 40rem)'
const PLACES = { sans: ['(min-height: 49.5rem)', '(min-height: 54rem)'], avec: ['(min-height: 53.6rem)', '(min-height: 58rem)'] }
const suivre = (dire: () => void) => {
  const guets = [LARGE, ...PLACES.sans, ...PLACES.avec].map((q) => window.matchMedia(q))
  guets.forEach((g) => g.addEventListener('change', dire))
  return () => guets.forEach((g) => g.removeEventListener('change', dire))
}
const tient = (q: string) => window.matchMedia(q).matches

/** Combien d'aides vont dans la colonne du plan : zéro, une ou deux. Les autres passent sous les outils. */
export const useAidesEnColonne = (tiroirs: boolean) => useSyncExternalStore(suivre, () => (tient(LARGE) ? 2 : PLACES[tiroirs ? 'avec' : 'sans'].filter(tient).length))

/** La colonne à côté du plan : les aides en haut, « Annuler » et « Refaire » toujours à la même place, en bas. */
export function ColonneAtelier({ children }: { children: ReactNode }) {
  return (
    <div className="colonne-atelier">{children}</div>
  )
}

/** Les boutons d'aide, là où il y a de la place pour eux. */
export function AidesAtelier({ colonne = false, children }: { colonne?: boolean; children: ReactNode }) {
  return (
    <div className={colonne ? 'aides-atelier aides-a-cote' : 'aides-atelier aides-dessous'} role="group" aria-label="Aides">
      {children}
    </div>
  )
}

/** Deux bouts de voie, et des points entre eux. */
export function DessinTrou() {
  return (
    <svg className="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M1.5 8.5H7M1.5 15.5H7M4.2 6v12M17 8.5h5.5M17 15.5h5.5M19.8 6v12M10.6 12h.01M13.4 12h.01" />
    </svg>
  )
}
