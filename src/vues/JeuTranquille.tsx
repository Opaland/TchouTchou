import { jeuTranquille, useJeuTranquille } from '../etat/jeuTranquille'
import { useSansJeu } from '../etat/pause'
import { typo } from './typo'

/** L'interrupteur « Jeu tranquille », dans Réglages. */
export function JeuTranquille() {
  const actif = useJeuTranquille()
  // « Chef de gare » en pause : on n'en parle plus (issue 1087).
  const jeu = !useSansJeu()
  return (
    <div className="calme">
      <label>
        <input type="checkbox" checked={actif} aria-describedby="aide-jeu-tranquille" onChange={(e) => jeuTranquille.garder(e.target.checked)} />
        Jeu tranquille
      </label>
      <p className="note" id="aide-jeu-tranquille">
        {typo(
          `Pour construire et regarder le train, sans rien à gagner. Cette case cache les défis, « Ma collection », les drapeaux « Monté », « On l’a monté ! »${
            jeu ? ', les comptes de « Mes circuits », et les étoiles, les scores et le record de « Chef de gare »' : ' et les comptes de « Mes circuits »'
          }. Rien n’est effacé : tout revient quand vous la décochez.${jeu ? ' Les niveaux du jeu s’ouvrent comme avant.' : ''} Ce réglage vaut pour tout l’appareil et part avec la copie de secours.`,
        )}
      </p>
    </div>
  )
}
