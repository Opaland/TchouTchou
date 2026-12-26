import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'
import { typo } from './typo'

/**
 * Un montage commencé attend : après une pause, un rechargement ou une relance de l'application,
 * on le reprend à sa pièce, même si le circuit n'avait pas été gardé.
 */
export function Reprise() {
  const { enMontage, reprendreMontage, oublierMontage } = useMagasin()
  if (!enMontage || enMontage.etape === 0 || enMontage.etape >= enMontage.code.length) return null
  return (
    <aside className="avis reprise" aria-label="Montage en cours">
      <p>{typo(`Un montage attend : ${enMontage.nom}, pièce ${enMontage.etape + 1} sur ${enMontage.code.length}.`)}</p>
      <div className="actions">
        <button type="button" className="bouton" onClick={reprendreMontage}>
          <Icone nom="monter" />
          Reprendre le montage
        </button>
        <button type="button" className="bouton discret" onClick={oublierMontage}>
          L’oublier
        </button>
      </div>
    </aside>
  )
}
