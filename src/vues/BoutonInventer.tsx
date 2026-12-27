import { brouillonEnCours, useMagasin } from '../etat/magasin'
import { Icone } from './Icone'

/** L'entrée de l'atelier, la même partout : un crayon, et « Continuer » s'il y a un circuit en cours. */
export function BoutonInventer({ court = false }: { court?: boolean }) {
  const { brouillon, ouvrirAtelier } = useMagasin()
  const nom = brouillonEnCours(brouillon) ? 'Continuer mon circuit' : 'Inventer un circuit'
  return (
    <button type="button" className="bouton" aria-label={nom} onClick={() => ouvrirAtelier()}>
      <Icone nom="crayon" />
      {court ? nom.split(' ')[0] : nom}
    </button>
  )
}
