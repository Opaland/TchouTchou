import { commencerPrefere, useCommencerPrefere } from '../etat/commencerPrefere'
import { typo } from './typo'
import '../styles/deroule.css'

/** La case des parents (issue 86) : chaque visite s'ouvre sur le même circuit. */
export function CommencerPrefere() {
  const actif = useCommencerPrefere()
  return (
    <div className="calme commencer-prefere">
      <label>
        <input type="checkbox" checked={actif} aria-describedby="aide-prefere" onChange={(e) => commencerPrefere.garder(e.target.checked)} />
        Commencer par mon circuit préféré
      </label>
      <p className="note" id="aide-prefere">
        {typo('L’application s’ouvre alors sur le circuit monté le plus souvent, au moins deux fois. Sans lui, elle s’ouvre comme d’habitude. Après une mise à jour, les nouveautés passent d’abord, jusqu’à « J’ai vu ».')}
      </p>
    </div>
  )
}
