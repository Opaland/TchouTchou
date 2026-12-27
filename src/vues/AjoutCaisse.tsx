import { useMagasin } from '../etat/magasin'
import { typo } from './typo'

/** Des pièces viennent d'entrer dans la caisse hors de « Mes rails » : on le dit, avec de quoi se raviser. */
export function AjoutCaisse({ pieces, apresAnnulation }: { pieces: string | null; apresAnnulation: () => void }) {
  const { avant, annuler } = useMagasin()
  // La zone reste en place : un lecteur d'écran n'annonce que ce qui change dedans.
  return (
    <div role="status">
      {pieces && avant && (
        <p className="avis annulation">
          {typo(`Dans la caisse : ${pieces} de plus.`)}
          <button
            type="button"
            className="bouton"
            onClick={() => {
              annuler()
              apresAnnulation()
            }}
          >
            Annuler ce changement
          </button>
        </p>
      )}
      {pieces && !avant && <p className="cache">Changement annulé.</p>}
    </div>
  )
}
