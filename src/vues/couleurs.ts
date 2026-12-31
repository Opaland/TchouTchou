/**
 * Les couleurs des pièces particulières, les mêmes dans « Mes rails » et sur le plan :
 * une pièce se reconnaît d'un écran à l'autre.
 */

/** Le feutre vert du tapis, fond du plan et des petits dessins. */
export const FEUTRE = '#3f9a6f'
/** Le bois des rails au sol, et son bord. */
export const BOIS = '#e6c88f'
export const BORD_BOIS = '#a97f3f'
/** Le bord des petits dessins, bien plus sombre : à cette taille, le contour doit se détacher du feutre (3 pour 1 au moins, issue 428). */
export const BORD_DESSIN = '#4f3410'
/** Le trait sombre qui cerne ce qui dépasse du rail : il se voit sur le feutre comme sur le bois. */
export const ENCRE = '#17251f'
/** Le bitume de la route du passage à niveau : assez clair pour que le liseré sombre s'en détache. */
export const BITUME = '#6b7078'
/** Le tunnel : un violet que rien d'autre ne porte, pour ne pas le prendre pour la route grise. */
export const TUNNEL = '#a37fd6'

/** Une couleur par clochette, du do au si. Ce n'est pas elle qui les distingue : la grave est grosse, l'aiguë petite et haut perchée. */
export const TEINTES_NOTES = ['#d6453d', '#ef8a2b', '#f2cf3b', '#58a94a', '#2f9fb3', '#3f63b8', '#8a55b5']

export type Teinte = { fond: string; lisere: string }

/** Ce qui se dessine en plus du rail : sa couleur, et le liseré qui la détache du feutre et du bois. */
export const HABITS: Record<'passage' | 'clochette' | 'pont-arcs' | 'grand-pont' | 'plaque' | 'tunnel', Teinte> = {
  passage: { fond: BITUME, lisere: ENCRE },
  clochette: { fond: '#f2b632', lisere: ENCRE },
  'pont-arcs': { fond: '#d63a2f', lisere: ENCRE },
  plaque: { fond: '#2f9e5b', lisere: ENCRE },
  'grand-pont': { fond: '#f07a1c', lisere: ENCRE },
  tunnel: { fond: TUNNEL, lisere: ENCRE },
}

/** Luminance relative d'une couleur « #rrggbb » (WCAG 2). */
function luminance(couleur: string): number {
  const [r, v, b] = [1, 3, 5].map((i) => {
    const c = parseInt(couleur.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * v + 0.0722 * b
}

/** Rapport de contraste entre deux couleurs, de 1 (les mêmes) à 21 (noir sur blanc). */
export function contraste(a: string, b: string): number {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (clair + 0.05) / (sombre + 0.05)
}
