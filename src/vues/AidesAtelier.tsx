import { useSyncExternalStore, type ReactNode } from 'react'
import '../styles/aides-atelier.css'

/** Assez de hauteur pour que la colonne, à côté du plan, porte quatre boutons. */
const HAUT = '(min-height: 52.4rem), (min-width: 60rem) and (min-height: 46rem)'
const suivre = (dire: () => void) => {
  const guet = window.matchMedia(HAUT)
  guet.addEventListener('change', dire)
  return () => guet.removeEventListener('change', dire)
}

/** Les aides vont-elles dans la colonne du plan ? Sinon elles passent sous les outils : elles ne poussent jamais la palette. */
export const useAidesEnColonne = () => useSyncExternalStore(suivre, () => window.matchMedia(HAUT).matches)

/** La colonne à côté du plan : les aides en haut, « Annuler » et « Refaire » toujours à la même place, en bas. */
export function ColonneAtelier({ aides, children }: { aides: ReactNode; children: ReactNode }) {
  return (
    <div className="colonne-atelier">
      {aides}
      {children}
    </div>
  )
}

/** Les boutons d'aide, là où il y a de la place pour eux. */
export function AidesAtelier({ colonne, children }: { colonne: boolean; children: ReactNode }) {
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
