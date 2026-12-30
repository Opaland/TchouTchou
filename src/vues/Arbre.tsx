import { ENCRE } from './couleurs'

/** Le même arbre sur le plan, sur les boutons et dans les listes de pièces. Repère : un carré de 100, centré. */
export function Arbre() {
  const trait = { stroke: ENCRE, strokeWidth: 5, strokeLinejoin: 'round' as const }
  return (
    <>
      <rect x="-8" y="10" width="16" height="34" rx="3" fill="#a97f3f" {...trait} />
      <circle cy="-12" r="32" fill="#57b860" {...trait} />
      <circle cx="-12" cy="-20" r="6" fill="#d63a2f" />
      <circle cx="13" cy="-6" r="6" fill="#d63a2f" />
    </>
  )
}
