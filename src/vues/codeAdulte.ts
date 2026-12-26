/**
 * Les nombres que l'adulte lit en lettres et tape en chiffres avant un envoi
 * payant. Un enfant qui ne sait pas lire ne passe pas, même en tapant partout.
 */
export const CODES: ReadonlyArray<readonly [lettres: string, chiffres: number]> = [
  ['douze', 12],
  ['dix-sept', 17],
  ['vingt-trois', 23],
  ['vingt-huit', 28],
  ['trente-quatre', 34],
  ['trente-neuf', 39],
  ['quarante-cinq', 45],
  ['cinquante-six', 56],
  ['soixante-sept', 67],
  ['soixante-douze', 72],
  ['quatre-vingt-un', 81],
  ['quatre-vingt-treize', 93],
]

export function tirerCode(hasard: () => number = Math.random): readonly [string, number] {
  return CODES[Math.min(CODES.length - 1, Math.floor(hasard() * CODES.length))]!
}
