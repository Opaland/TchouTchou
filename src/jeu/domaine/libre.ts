/** Peut-on jouer sur ce circuit ? Il doit se refermer et laisser de la place au train. */
import { longueurTotale, type Catalogue, type Circuit } from '../../domaine/circuit'
import { niveauLibre } from './niveaux'
import { creerPartie } from './partie'

/** En dessous, le train se mordrait la queue. */
const TOUR_MIN = 700

export function jouable(circuit: Circuit, cat: Catalogue): boolean {
  const longueur = longueurTotale(circuit, cat)
  if (longueur < TOUR_MIN) return false
  try {
    creerPartie(niveauLibre(circuit, false, longueur), cat)
    return true
  } catch {
    return false
  }
}
