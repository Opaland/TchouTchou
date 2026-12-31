import { jeuTranquille, useJeuTranquille } from '../etat/jeuTranquille'
import { typo } from './typo'

/** L'interrupteur « Jeu tranquille », dans Réglages. */
export function JeuTranquille() {
  const actif = useJeuTranquille()
  return (
    <div className="calme">
      <label>
        <input type="checkbox" checked={actif} aria-describedby="aide-jeu-tranquille" onChange={(e) => jeuTranquille.garder(e.target.checked)} />
        Jeu tranquille
      </label>
      <p className="note" id="aide-jeu-tranquille">
        {typo(
          'Pour construire et regarder le train, sans rien à gagner. Cette case cache les défis, « Ma collection », les drapeaux « Monté », « On l’a monté ! » et les comptes de « Mes circuits ». Rien n’est effacé : tout revient quand vous la décochez. « Chef de gare » garde ses étoiles. Ce réglage vaut pour tout l’appareil et part avec la copie de secours.',
        )}
      </p>
    </div>
  )
}
