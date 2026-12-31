import type { ReactNode } from 'react'
import { useGainVoix, useVoixFrancaise } from '../etat/voix'
import { direNom } from './nom-dit'
import '../styles/nommer.css'

/** Vrai quand l'appareil peut dire un nom : il a sa voix française, et « Son » et « Les voix » ne sont pas coupés. */
export function useSaitNommer(): boolean {
  const voix = useVoixFrancaise()
  return useGainVoix() > 0 && voix
}

/**
 * Le dessin et le nom d'une pièce, qui se nomme quand on la touche (issue 42). Sans voix, ou au calme, ce sont le
 * dessin et le nom tels quels : pas de bouton qui ne dirait rien. `seul` : le dessin sans son nom écrit, que le
 * bouton doit alors porter pour le lecteur d'écran.
 */
export function Nommer({ id, nom, seul = false, children }: { id: string; nom: string; seul?: boolean; children: ReactNode }) {
  if (!useSaitNommer()) return <>{children}</>
  return (
    <span className="nommer-place">
      <button type="button" className="nommer" data-nomme={id} onClick={() => direNom(id, nom)}>
        <span className="cache">Écouter le nom : {seul && nom}</span>
        {children}
      </button>
    </span>
  )
}
