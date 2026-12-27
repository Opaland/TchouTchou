import { catalogue, type Cotes } from '../../src/domaine/pieces'

/**
 * Les longueurs relevées à vue le 26/12/2026, avant le mètre du 27. Elles
 * tombent pile (deux fois 108 font 216, deux fois 72 font 144) : les tests qui
 * éprouvent la façon de remplacer une droite les gardent. Les vraies longueurs
 * sont éprouvées dans `mesures-metre.test.ts`.
 */
const ANCIENNES: Record<string, number> = {
  'droite-108': 108,
  'droite-72': 72,
  'droite-54-trous': 54,
  'droite-54-tenons': 54,
  'passage-a-niveau': 144,
  'clochette-brio': 72,
}

export function catalogueAncien(c: Cotes) {
  return catalogue(c).map((p) => (ANCIENNES[p.id] ? { ...p, longueur: ANCIENNES[p.id]! } : p))
}
