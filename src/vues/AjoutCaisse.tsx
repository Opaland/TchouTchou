import { useState } from 'react'
import { useMagasin } from '../etat/magasin'
import { typo } from './typo'

/**
 * Des pièces viennent d'entrer dans la caisse hors de « Mes rails » : on le dit, avec de quoi se raviser.
 * Dans une fiche (`fiche`), seulement ce qu'on a ajouté depuis elle ; dans Idées, tout, même après avoir ouvert un circuit.
 */
export function AjoutCaisse({ fiche, apresAnnulation }: { fiche?: string; apresAnnulation: () => void }) {
  const { avant, inventaire, ajoutDit, annuler } = useMagasin()
  const [annule, setAnnule] = useState(false)
  const aDire = avant && ajoutDit?.caisse === inventaire && (!fiche || ajoutDit.fiche === fiche) ? ajoutDit : null
  // La zone reste en place : un lecteur d'écran n'annonce que ce qui change dedans.
  return (
    <div role="status">
      {aDire && (
        <p className="avis annulation">
          {typo(`Dans la caisse : ${aDire.pieces} de plus.`)}
          <button
            type="button"
            className="bouton"
            onClick={() => {
              annuler()
              setAnnule(true)
              apresAnnulation()
            }}
          >
            Annuler ce changement
          </button>
        </p>
      )}
      {annule && !aDire && <p className="cache">Changement annulé.</p>}
    </div>
  )
}
