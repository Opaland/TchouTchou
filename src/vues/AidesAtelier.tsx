import { useSyncExternalStore, type ReactNode } from 'react'
import '../styles/aides-atelier.css'

const tient = (q: string) => window.matchMedia(q).matches

/**
 * Ce que la colonne, à côté du plan, peut porter au-dessus d'« Annuler » et de « Refaire » sans devenir plus haute que
 * lui, sinon la palette sauterait à la première pièce : rien, le cadran sans un mot, une aide, ou deux. On le compte en
 * vrais `rem` : un texte agrandi par la page ne change pas les `@media`. Les hauteurs du plan sont celles de
 * src/style.css ; les deux tiroirs le raccourcissent.
 */
export type PlaceDesAides = 0 | 'cadran' | 1 | 2
function placeDesAides(tiroirs: boolean): PlaceDesAides {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 18
  // Fenêtre basse : le plan est collé à gauche, et prend ce que la colonne lui laisse. Texte très agrandi : la colonne passe sous le plan.
  if (tient('(max-height: 32rem) and (min-width: 36rem)') || !tient(`(min-width: ${17.2 * rem}px)`)) return 0
  const large = tient('(min-width: 60rem)')
  const court = tient('(max-height: 50rem) and (max-width: 35.99rem)')
  /** La fenêtre donne-t-elle au plan au moins cette hauteur, en pixels ? */
  const planFait = (h: number) => {
    const fenetre = large ? h / 0.46 : court ? Math.max(h + (tiroirs ? 31.3 : 27.8) * rem, h / 0.31) : h + (tiroirs ? 36 : 32.4) * rem
    return tient(`(min-height: ${Math.ceil(fenetre)}px)`)
  }
  // « Annuler », « Refaire » et leur intervalle, puis chaque aide et le sien ; quelques pixels de marge.
  const histoire = 7.2 * rem + 4
  if (planFait(histoire + 2 * 4.15 * rem)) return 2
  if (planFait(histoire + 4.15 * rem)) return 1
  return planFait(7.1 * rem + Math.max(60, 2.4 * rem)) ? 'cadran' : 0
}

function suivre(dire: () => void) {
  // La racine change de hauteur quand le texte grandit, sans que la fenêtre change.
  const veille = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(dire)
  veille?.observe(document.documentElement)
  window.addEventListener('resize', dire)
  return () => {
    veille?.disconnect()
    window.removeEventListener('resize', dire)
  }
}

/** Ce qui va dans la colonne du plan. Le reste passe sous les outils. */
export const usePlaceDesAides = (tiroirs: boolean) => useSyncExternalStore(suivre, () => placeDesAides(tiroirs))

/** La colonne à côté du plan : les aides en haut, « Annuler » et « Refaire » toujours à la même place, en bas. `serree` : le cadran y tient tout juste. */
export function ColonneAtelier({ serree, children }: { serree: boolean; children: ReactNode }) {
  return (
    <div className={serree ? 'colonne-atelier serree' : 'colonne-atelier'}>{children}</div>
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
