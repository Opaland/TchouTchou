import { sansPlateau, useSansPlateau } from '../etat/sansPlateau'
import { typo } from './typo'

/** La case des parents (issue 1095), dans Réglages : cochée au départ, « Prépare ton plateau » précède la première pièce. */
export function PlateauAuChoix() {
  const coupe = useSansPlateau()
  return (
    <div className="calme plateau-au-choix">
      <label>
        <input type="checkbox" checked={!coupe} aria-describedby="aide-plateau" onChange={(e) => sansPlateau.garder(!e.target.checked)} />
        Préparer le plateau avant de monter
      </label>
      <p className="note" id="aide-plateau">
        {typo(
          'Avant la première pièce, l’enfant sort les rails du circuit, puis vérifie à la fin qu’il n’en reste pas. Décochez pour commencer tout de suite : c’est un appui de moins à chaque montage. Ce réglage vaut pour tout l’appareil et part avec la copie de secours.',
        )}
      </p>
    </div>
  )
}
