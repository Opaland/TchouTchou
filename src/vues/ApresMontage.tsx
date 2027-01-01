import '../styles/rangement.css'
import type { Circuit } from '../domaine/circuit'
import { rangementDe } from '../domaine/rangement'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'
import { typo } from './typo'

export type Suite = 'mission' | 'transforme' | 'ranger' | 'depot'

/** Le circuit est monté : ce qu'on peut faire ensuite. Le même bloc sur la fiche et au bout du guide. `eteint` : il vient d'arriver sous le doigt, il n'obéit pas encore. */
export function ApresMontage({ circuit, eteint, sansDepot, choisir }: { circuit: Circuit; eteint?: boolean; sansDepot?: boolean; choisir: (s: Suite, instant: number) => void }) {
  const enCours = useMagasin((s) => (rangementDe(s.rangement, circuit)?.faits.length ?? 0) > 0)
  const range = useMagasin((s) => rangementDe(s.rangement, circuit)?.fini === true)
  return (
    <div className="apres-montage">
      <h2>{typo('Et maintenant ?')}</h2>
      <div className="apres-montage-choix">
        <button type="button" className="bouton" data-suite="mission" aria-disabled={eteint || undefined} onClick={(e) => choisir('mission', e.timeStamp)}>
          <Icone nom="locomotive" />
          Donne-moi une mission
        </button>
        {/* Rangés, les rails ne sont plus sur le tapis : il n'y a rien à transformer. */}
        {!range && !enCours && (
          <button type="button" className="bouton" data-suite="transforme" aria-disabled={eteint || undefined} onClick={(e) => choisir('transforme', e.timeStamp)}>
            <Icone nom="refaire" />
            {typo('Transforme-le')}
          </button>
        )}
        {!range && (
          <button type="button" className="bouton" data-suite="ranger" aria-disabled={eteint || undefined} onClick={(e) => choisir('ranger', e.timeStamp)}>
            <Icone nom="caisse" />
            {enCours ? 'Reprendre le rangement' : 'Ranger les pièces'}
          </button>
        )}
        {/* Sur la fiche, « On arrête » est déjà sous l’image, au plan comme en relief. */}
        {!sansDepot && (
          <button type="button" className="bouton entree-depot" data-suite="depot" aria-disabled={eteint || undefined} onClick={(e) => choisir('depot', e.timeStamp)}>
            <Icone nom="arret" />
            On arrête
          </button>
        )}
      </div>
      {/* À la place du bouton, jusqu'au prochain montage. Le focus y revient du rangement. */}
      {range && (
        <p className="note deja-range" data-suite="ranger" tabIndex={-1}>
          <Icone nom="caisse" />
          {typo('C’est rangé : les pièces sont dans la caisse.')}
        </p>
      )}
    </div>
  )
}
