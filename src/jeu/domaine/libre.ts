/** Peut-on jouer sur ce circuit ? Il doit se monter tel quel, comme sur sa fiche, et laisser de la place au train. */
import { longueurTotale, type Catalogue, type Circuit } from '../../domaine/circuit'
import { defautsDeMontage, LARGEUR_VOIE, type CodeProbleme } from '../../domaine/validation'
import { niveauLibre } from './niveaux'
import { creerPartie } from './partie'

/** En dessous, le train se mordrait la queue. */
const TOUR_MIN = 700

/** Une phrase par cause, dix mots au plus : un enfant la lit, ou l’écoute, jusqu’au bout. */
const DEFAUTS: Partial<Record<CodeProbleme, string>> = {
  ouvert: 'Le circuit ne se ferme pas.',
  croisement: 'Deux rails se croisent sans pont.',
  'pilier-gene': 'Un pilier du pont barre la voie.',
  hauteur: 'La hauteur d’un rail est impossible.',
}

/** Pourquoi on ne peut pas jouer sur ce circuit, ou `null` si l’on peut. */
export function refusDeJouer(circuit: Circuit, cat: Catalogue, largeur = LARGEUR_VOIE): string | null {
  const longueur = longueurTotale(circuit, cat)
  // Le défaut de montage d’abord : deux rails seuls sont « ouverts » avant d’être « trop petits ».
  const defaut = longueur > 0 ? defautsDeMontage(circuit, cat, largeur)[0] : undefined
  if (defaut) return DEFAUTS[defaut.code]!
  if (longueur < TOUR_MIN) return 'Circuit trop petit pour le train.'
  try {
    creerPartie(niveauLibre(circuit, false, longueur), cat)
    return null
  } catch {
    // La fiche tolère un jeu plus large que le train du jeu.
    return 'Deux rails se raccordent mal.'
  }
}

export const jouable = (circuit: Circuit, cat: Catalogue, largeur = LARGEUR_VOIE) => refusDeJouer(circuit, cat, largeur) === null

/**
 * Le dernier circuit gardé sur lequel on peut jouer : celui du raccourci « Mon circuit ».
 * `monter` rend le circuit tel qu'il sera joué, rails échangés compris : c'est `monte` dans la réponse.
 */
export function dernierJouable(gardes: Circuit[], cat: Catalogue, largeur = LARGEUR_VOIE, monter = (c: Circuit) => c): { garde: Circuit; monte: Circuit } | null {
  for (const garde of [...gardes].reverse()) {
    const monte = monter(garde)
    if (jouable(monte, cat, largeur)) return { garde, monte }
  }
  return null
}
