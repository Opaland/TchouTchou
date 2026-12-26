import { brouillonEnCours, useMagasin } from '../etat/magasin'
import { Icone } from './Icone'

/** L'entrée de l'atelier, la même partout : un crayon, et « Continuer » s'il y a un circuit en cours. */
export function BoutonInventer() {
  const { brouillon, ouvrirAtelier } = useMagasin()
  return (
    <button type="button" className="bouton" onClick={() => ouvrirAtelier()}>
      <Icone nom="crayon" />
      {brouillonEnCours(brouillon) ? 'Continuer mon circuit' : 'Inventer un circuit'}
    </button>
  )
}
