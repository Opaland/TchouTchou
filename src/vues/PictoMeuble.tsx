import type { GenreMeuble } from '../domaine/piece'

/** Dessin de chaque meuble, pour le choisir sans lire. Tracé sur une grille de 24. */
export const TRAITS_MEUBLE: Record<GenreMeuble, string> = {
  canape: 'M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 18v-5a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5zM6 18v2M18 18v2',
  table: 'M3 8h18v3H3zM6 11v9M18 11v9',
  lit: 'M3 5v15M3 16h18v4M3 12h13a5 4 0 0 1 5 4M7 9.5a1.5 1.5 0 1 0 .01 0',
  meuble: 'M5 3h14v17H5zM12 3v17M10 11v2M14 11v2M7 20v1.5M17 20v1.5',
  autre: 'M5 5h14v14H5zM12 9v6M9 12h6',
}

export function PictoMeuble({ genre }: { genre: GenreMeuble }) {
  return (
    <svg className="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRAITS_MEUBLE[genre]} />
    </svg>
  )
}
