/** « 12,6 cm » : ici la longueur se lit au millimètre, une règle à la main. */
export const cmJuste = (mm: number) => `${(Math.round(mm) / 10).toString().replace('.', ',')}\u00a0cm`
