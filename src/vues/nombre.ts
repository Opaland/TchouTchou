/** La valeur d'un chiffre de n'importe quelle écriture : chaque écriture range les siens de 0 à 9, à la suite. */
function chiffre(c: string): string {
  const code = c.codePointAt(0)!
  let debut = code
  while (/\p{Nd}/u.test(String.fromCodePoint(debut - 1))) debut--
  return String((code - debut) % 10)
}

/**
 * Le nombre entier qu'un champ contient : ce qui précède la virgule, le point ou la première lettre
 * (« 2,5 » en fait 2, pas 25). Les chiffres d'autres écritures (« ３４ », « ٣٤ ») sont lus.
 * Un champ vide vaut 0. `null` : quelque chose est écrit, qui ne commence par aucun chiffre, ou qui est une
 * fraction d'un (« 0,5 » ne veut pas dire « aucune ») — on ne change rien.
 */
export function lireNombre(saisie: string): number | null {
  const texte = saisie.replace(/\p{Nd}/gu, chiffre).replace(/\s/g, '')
  if (texte === '') return 0
  if (/^0+[.,]\d*[1-9]/.test(texte)) return null
  const debut = /^\d+/.exec(texte)
  return debut ? Number(debut[0].slice(0, 6)) : null
}
