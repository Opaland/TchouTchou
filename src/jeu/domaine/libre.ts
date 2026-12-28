/** Peut-on jouer sur ce circuit ? Il doit se monter tel quel, comme sur sa fiche, et laisser de la place au train. */
import { longueurTotale, type Catalogue, type Circuit } from '../../domaine/circuit'
import { defautsDeMontage, LARGEUR_VOIE } from '../../domaine/validation'
import { niveauLibre } from './niveaux'
import { creerPartie } from './partie'

/** En dessous, le train se mordrait la queue. */
const TOUR_MIN = 700

export function jouable(circuit: Circuit, cat: Catalogue, largeur = LARGEUR_VOIE): boolean {
  const longueur = longueurTotale(circuit, cat)
  if (longueur < TOUR_MIN || defautsDeMontage(circuit, cat, largeur).length > 0) return false
  try {
    creerPartie(niveauLibre(circuit, false, longueur), cat)
    return true
  } catch {
    return false
  }
}
