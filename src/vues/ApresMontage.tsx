import '../styles/rangement.css'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { rangementDe } from '../domaine/rangement'
import { useMagasin } from '../etat/magasin'
import { transformationGardee } from '../etat/transformationGardee'
import { Icone } from './Icone'
import { useTapis } from './sorties'
import { typo } from './typo'

export type Suite = 'mission' | 'transforme' | 'ranger' | 'depot'

/** Le circuit est monté : ce qu'on peut faire ensuite. Le même bloc sur la fiche et au bout du guide. `eteint` : il vient d'arriver sous le doigt, il n'obéit pas encore. */
export function ApresMontage({ circuit, suivi, cat, eteint, sansDepot, annoncer, choisir }: { circuit: Circuit; suivi: Circuit; cat: Catalogue; eteint?: boolean; sansDepot?: boolean; annoncer?: boolean; choisir: (s: Suite, instant: number) => void }) {
  const enCours = useMagasin((s) => (rangementDe(s.rangement, circuit)?.faits.length ?? 0) > 0)
  const range = useMagasin((s) => rangementDe(s.rangement, circuit)?.fini === true)
  // Un geste attend : le bouton le dit, comme celui du montage et du rangement (issue 1098).
  const { rangement, monte } = useTapis(circuit, suivi, cat)
  const aTransformer = transformationGardee(monte, rangement?.trous ?? []) !== null
  return (
    <div className="apres-montage">
      <div className="apres-montage-titre">
        <h2>{typo('Et maintenant ?')}</h2>
        {/* Au bout du guide, les choix sont sous le pli : à côté du titre, leurs dessins et une flèche le disent sans rien pousser (issue 1039). */}
        {annoncer && (
          <span className="indice-suite" aria-hidden="true">
            <Icone nom="locomotive" />
            {!range && <Icone nom="caisse" />}
            ↓
          </span>
        )}
      </div>
      <div className="apres-montage-choix">
        <button type="button" className="bouton" data-suite="mission" aria-disabled={eteint || undefined} onClick={(e) => choisir('mission', e.timeStamp)}>
          <Icone nom="locomotive" />
          Donne-moi une mission
        </button>
        {/* Rangés, les rails ne sont plus sur le tapis : il n'y a rien à transformer. */}
        {!range && !enCours && (
          <button type="button" className="bouton" data-suite="transforme" aria-disabled={eteint || undefined} onClick={(e) => choisir('transforme', e.timeStamp)}>
            <Icone nom="refaire" />
            {typo(aTransformer ? 'Reprendre « Transforme-le »' : 'Transforme-le')}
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
