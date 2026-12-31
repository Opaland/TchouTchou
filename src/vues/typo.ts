/**
 * Espaces insécables du français : un « cm », un « % », un « ! » ou un guillemet ne se
 * retrouvent jamais seuls en début ou en fin de ligne.
 */
const INSECABLE = '\u00a0'
const FINE = '\u202f'

export function typo(texte: string): string {
  return texte
    .replace(/« /g, `«${INSECABLE}`)
    .replace(/ »/g, `${INSECABLE}»`)
    .replace(/ ([!?;])/g, `${FINE}$1`)
    .replace(/ :/g, `${INSECABLE}:`)
    .replace(/(\d) (cm|m|rails?|fois|pièces?|piliers?)(?![\p{L}\d])/gu, `$1${INSECABLE}$2`)
    .replace(/(\d) %/g, `$1${INSECABLE}%`)
    .replace(/\benviron (\d)/g, `environ${INSECABLE}$1`)
    .replace(/n° (\d)/g, `n°${INSECABLE}$1`)
}
