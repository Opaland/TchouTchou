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

export type Code = (typeof CODES)[number]

/** Un nombre de la liste ; après un refus, jamais celui qu'on vient de montrer (`sauf`). */
export function tirerCode(hasard: () => number = Math.random, sauf?: Code): Code {
  const choix = sauf ? CODES.filter((c) => c !== sauf) : CODES
  return choix[Math.min(choix.length - 1, Math.floor(hasard() * choix.length))]!
}

const CHIFFRE = /\p{Nd}/u
/** Ce qui est tapé, sans espaces, les chiffres des autres écritures (arabes-indiens, pleine chasse…) ramenés à 0-9. */
export function enChiffresLatins(tape: string): string {
  return [...tape.replace(/\s/g, '')]
    .map((c) => {
      if (!CHIFFRE.test(c)) return c
      // Dans Unicode, les dix chiffres d'une écriture se suivent : on redescend jusqu'à son zéro.
      let valeur = 0
      let point = c.codePointAt(0)!
      while (valeur < 9 && CHIFFRE.test(String.fromCodePoint(point - 1))) {
        point--
        valeur++
      }
      return String(valeur)
    })
    .join('')
}

/** Vrai si ce qui est tapé est bien le nombre demandé. */
export function bonCode(tape: string, code: Code): boolean {
  const chiffres = enChiffresLatins(tape)
  return /^[0-9]{1,6}$/.test(chiffres) && Number(chiffres) === code[1]
}
