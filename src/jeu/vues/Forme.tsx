import type { Forme as F } from '../domaine/partie'

/** Sur 24 × 24 : reprises dans les vignettes du menu. */
export const DESSINS: Record<F, React.ReactNode> = {
  rond: <circle cx="12" cy="12" r="9" />,
  carre: <rect x="4" y="4" width="16" height="16" rx="1.5" />,
  triangle: <path d="M12 3 22 20H2Z" />,
  losange: <path d="M12 2 20 12 12 22 4 12Z" />,
  etoile: <path d="m12 2 2.9 6.6 7.1.7-5.3 4.8 1.5 7-6.2-3.6-6.2 3.6 1.5-7L2 9.3l7.1-.7Z" />,
}

/** La forme d'une gare, dans sa couleur. */
export function Forme({ forme, couleur }: { forme: F; couleur: string }) {
  return (
    <svg className="jeu-forme" viewBox="0 0 24 24" aria-hidden="true" fill={couleur} stroke="#17251f" strokeWidth="1.6" strokeLinejoin="round">
      {DESSINS[forme]}
    </svg>
  )
}
