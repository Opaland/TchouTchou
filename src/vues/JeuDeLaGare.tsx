import type { EtatGare } from '../domaine/service-gare'
import { Icone } from './Icone'
import { typo } from './typo'

interface Props {
  gare: EtatGare
  /** « Va à la gare. » */
  aller: () => void
}

/** Le jeu de la gare : les voyageurs à bord, les tours bouclés, et le bouton qui envoie le train au quai. */
export function JeuDeLaGare({ gare: { voyageurs, montes, tours, route, depasse, tourEntier }, aller }: Props) {
  return (
    <>
      <p className={montes > 0 ? 'voyage monte' : 'voyage'}>
        <span>
          <Icone nom="voyageur" />
          {montes > 0 ? (
            <strong className="montee">
              +{montes}{'\u00a0'}
              <span className="mot">{typo(montes > 1 ? 'montent !' : 'monte !')}</span>
            </strong>
          ) : depasse || tourEntier ? (
            <strong className="mot">{typo(depasse ? 'Trop loin !' : 'Un tour !')}</strong>
          ) : (
            <>
              {voyageurs} <span className="mot">{voyageurs > 1 ? 'voyageurs' : 'voyageur'}</span>
            </>
          )}
        </span>
        {/* Les tours restent affichés à l'arrêt : c'est là qu'on a le temps de les lire. */}
        <span>
          <Icone nom="tour" />
          {tours} <span className="mot">{tours > 1 ? 'tours' : 'tour'}</span>
        </span>
      </p>
      <button type="button" className="va-gare" aria-label="Aller à la gare" data-en-route={route !== 'libre' || undefined} data-frein={route === 'glisse' || undefined} data-appel={(depasse && route === 'libre') || undefined} onClick={aller}>
        <Icone nom="gare" />
        <span>Gare</span>
      </button>
      {/* Le lecteur d'écran entend monter les voyageurs, pas le compte des tours qui change sans cesse. */}
      <span className="cache" role="status">
        {route === 'va' ? (tourEntier ? 'Le train fait un tour, puis revient à la gare.' : 'Le train va à la gare.')
        : route === 'glisse' ? 'Le train s’arrête à la gare.'
        : depasse ? typo('Trop loin ! Les voyageurs attendent. « Gare » y conduit le train.')
        : montes > 0 ? typo(`${montes} ${montes > 1 ? 'voyageurs montent' : 'voyageur monte'} !`)
        : ''}
      </span>
    </>
  )
}
