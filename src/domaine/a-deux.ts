/**
 * Monter à deux ou à trois (issue 87) : à chaque pièce, chacun son rôle, et les rôles tournent toutes les trois pièces.
 * À deux, le Navigateur et le Conducteur ; à trois, le Chasseur d'erreurs en plus.
 */
export const ROLES = [
  { id: 'navigateur', nom: 'Navigateur', fait: 'lit le plan et dit la pièce' },
  { id: 'conducteur', nom: 'Conducteur', fait: 'pose la pièce' },
  { id: 'chasseur', nom: 'Chasseur d’erreurs', fait: 'vérifie' },
] as const

export type Role = (typeof ROLES)[number]

export const PRENOMS_MIN = 2
export const PRENOM_MAX = 12
const PIECES_PAR_TOUR = 3

/** Les prénoms saisis, sans les cases vides : trois au plus, et aucun trop long. */
export function prenomsSaisis(saisie: readonly unknown[]): string[] {
  return saisie
    .filter((p): p is string => typeof p === 'string')
    .map((p) => Array.from(p.trim().replace(/\s+/g, ' ')).slice(0, PRENOM_MAX).join('').trim())
    .filter(Boolean)
    .slice(0, ROLES.length)
}

/**
 * Qui fait quoi à la pièce `numero` (la première est la 1), dans l'ordre des rôles. Au tour suivant, chacun prend le rôle
 * d'après. Moins de deux prénoms : personne.
 */
export function quiFaitQuoi(prenoms: readonly string[], numero: number): { role: Role; prenom: string }[] {
  const n = Math.min(prenoms.length, ROLES.length)
  if (n < PRENOMS_MIN) return []
  const tour = Math.floor((Math.max(1, numero) - 1) / PIECES_PAR_TOUR)
  return ROLES.slice(0, n).map((role, i) => ({ role, prenom: prenoms[(((i - tour) % n) + n) % n]! }))
}
