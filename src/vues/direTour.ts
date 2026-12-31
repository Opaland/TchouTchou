import { direHuitiemes, ecrireHuitiemes, type Fermeture } from '../domaine/tour'
import { TOLERANCE_DEFAUT } from '../domaine/validation'
import { cmJuste } from './cmJuste'

/** Où en est le train, en phrases de dix mots au plus. Un compte qui n'est pas entier ne se dit pas : le dessin le montre. */
export function direTour(f: Fermeture): string[] {
  const cote = f.net > 0 ? 'à gauche' : 'à droite'
  const tourne = Math.abs(f.net)
  const [tours, reste] = [tourne - (tourne % 8), tourne % 8]
  const entier = Number.isInteger(f.net)
  const dit = [
    f.net !== 0 ? (entier ? `Le train a tourné ${cote} : ${direHuitiemes(tours || reste)}.` : `Le train a tourné ${cote}.`)
    : f.gauche > 0 ? 'Le train a tourné autant à gauche qu’à droite.'
    : 'Le train n’a pas encore tourné.',
  ]
  if (entier && tours > 0 && reste > 0) dit.push(`Et encore ${direHuitiemes(reste)}.`)
  if (f.net !== 0 && f.gauche > 0 && f.droite > 0) {
    dit.push(Number.isInteger(f.gauche) && Number.isInteger(f.droite) ? `Il a pris ${ecrireHuitiemes(f.gauche)} à gauche et ${ecrireHuitiemes(f.droite)} à droite.` : 'Il a pris des courbes des deux côtés.')
    dit.push('L’un se retire de l’autre.')
  }
  if (f.ferme) dit.push('L’aiguille est revenue en haut.', 'Le train est revenu au même endroit : ça ferme !')
  // Des courbes mesurées à la maison : le compte tombe rond, mais le train n'est pas tout à fait droit.
  else if (!f.face) dit.push(entier && reste > 0 ? `Encore ${direHuitiemes(8 - reste)}, et l’aiguille reviendra en haut.` : 'L’aiguille n’est pas encore revenue en haut.')
  else if (f.gauche + f.droite > 0) dit.push('L’aiguille est en haut.', f.ecart > TOLERANCE_DEFAUT.distance ? `Mais le train est à ${cmJuste(f.ecart)} du départ.` : 'Mais la voie n’est pas redescendue du pont.')
  return dit
}

/** Quand une boucle se ferme : la règle de l'aiguille, puis celle de l'endroit. */
export const REGLES = [
  'Pour fermer, le train regarde comme au départ. L’aiguille est en haut.',
  'Il est aussi revenu au même endroit. Autant de chemin à l’aller qu’au retour.',
]
