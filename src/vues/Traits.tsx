import { chemin, type Forme } from '../domaine/contours'

/** Des formes en noir et blanc : `trait` est l'épaisseur du contour, dans l'unité du dessin ; un détail est moitié moins épais. */
export function Traits({ formes, trait, sansDetails = false }: { formes: readonly Forme[]; trait: number; sansDetails?: boolean }) {
  return formes
    .filter((f) => !(sansDetails && (f.rainure || f.menu)))
    .map((f, i) => (
      <path key={i} d={chemin(f)} fill={f.noir ? '#000000' : f.fin ? 'none' : '#ffffff'} stroke="#000000" strokeWidth={f.fin ? trait * 0.6 : trait} strokeLinejoin="round" strokeLinecap="round" />
    ))
}
