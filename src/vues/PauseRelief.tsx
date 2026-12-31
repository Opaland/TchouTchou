import { sansJeu, sansRelief, useSansJeu, useSansRelief } from '../etat/pause'
import { typo } from './typo'

/** Les deux cases des parents (issue 1078), dans Réglages : cochée, c'est là ; décochée, c'est en pause. */
export function PauseRelief() {
  const relief = !useSansRelief()
  const jeu = !useSansJeu()
  return (
    <div className="calme pause-relief">
      <label>
        <input type="checkbox" checked={relief} aria-describedby="aide-pause" onChange={(e) => sansRelief.garder(!e.target.checked)} />
        Vues en relief (3D)
      </label>
      <label>
        <input type="checkbox" checked={jeu} aria-describedby="aide-pause" onChange={(e) => sansJeu.garder(!e.target.checked)} />
        {typo('Chef de gare')}
      </label>
      <p className="note" id="aide-pause">
        {typo(
          'Décochez pour revenir au circuit en bois. Sans le relief, les circuits s’ouvrent en plan : le guide de montage et l’image restent. Sans « Chef de gare », le jeu disparaît. Rien n’est effacé : tout revient quand vous recochez.',
        )}
      </p>
    </div>
  )
}
