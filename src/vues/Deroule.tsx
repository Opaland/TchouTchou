import '../styles/deroule.css'
import { Icone, type NomIcone } from './Icone'

export type EtapeDeroule = 'sortir' | 'construire' | 'rouler' | 'ranger'

const ETAPES: Array<{ id: EtapeDeroule; nom: string; icone: NomIcone }> = [
  { id: 'sortir', nom: 'Sortir', icone: 'sortir' },
  { id: 'construire', nom: 'Construire', icone: 'monter' },
  { id: 'rouler', nom: 'Rouler', icone: 'locomotive' },
  { id: 'ranger', nom: 'Ranger', icone: 'ranger' },
]

/**
 * Le déroulé (issue 86) : sortir, construire, rouler, ranger, toujours dans cet ordre et à la même place, l'étape en
 * cours marquée. Il montre, il ne se touche pas : un doigt d'enfant ne change pas d'écran par lui.
 * `fixe` : à la fin d'un guide ou d'un rangement, la page descend vers la suite ; il reste collé en haut. Il se place
 * alors à côté de la page et non dedans, pour rester collé d'un bout à l'autre.
 */
export function Deroule({ etape, fixe }: { etape: EtapeDeroule; fixe?: boolean }) {
  return (
    <ol className={fixe ? 'deroule fixe' : 'deroule'} aria-label="Les quatre étapes">
      {ETAPES.map((e) => (
        <li key={e.id} aria-current={e.id === etape ? 'step' : undefined}>
          <Icone nom={e.icone} />
          <span>{e.nom}</span>
        </li>
      ))}
    </ol>
  )
}
