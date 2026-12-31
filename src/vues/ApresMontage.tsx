import '../styles/rangement.css'
import type { Circuit } from '../domaine/circuit'
import { rangementDe } from '../domaine/rangement'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'
import { typo } from './typo'

export type Suite = 'mission' | 'ranger'

/** Le circuit est monté : ce qu'on peut faire ensuite. Le même bloc sur la fiche et au bout du guide. `eteint` : il vient d'arriver sous le doigt, il n'obéit pas encore. */
export function ApresMontage({ circuit, eteint, choisir }: { circuit: Circuit; eteint?: boolean; choisir: (s: Suite, instant: number) => void }) {
  const enCours = useMagasin((s) => (rangementDe(s.rangement, circuit)?.faits.length ?? 0) > 0)
  return (
    <div className="apres-montage">
      <h2>{typo('Et maintenant ?')}</h2>
      <div className="apres-montage-choix">
        <button type="button" className="bouton" data-suite="mission" aria-disabled={eteint || undefined} onClick={(e) => choisir('mission', e.timeStamp)}>
          <Icone nom="locomotive" />
          Donne-moi une mission
        </button>
        <button type="button" className="bouton" data-suite="ranger" aria-disabled={eteint || undefined} onClick={(e) => choisir('ranger', e.timeStamp)}>
          <Icone nom="caisse" />
          {enCours ? 'Reprendre le rangement' : 'Ranger les pièces'}
        </button>
      </div>
    </div>
  )
}
