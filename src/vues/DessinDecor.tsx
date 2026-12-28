import type { GenrePose } from '../domaine/decor-pose'
import { ENCRE } from './couleurs'
import { Picto } from './Picto'

/**
 * La gare, l'arbre et la vache, debout comme dans un livre : les mêmes sur le bouton et sur le plan, pour qui ne
 * lit pas. Repère : un carré de 100, centré. Cernés d'un trait sombre et d'un halo clair : ils se voient sur le
 * feutre vert comme sur le bois.
 */
export function Figure({ genre }: { genre: 'gare' | 'arbre' | 'animal' }) {
  const trait = { stroke: ENCRE, strokeWidth: 5, strokeLinejoin: 'round' as const }
  if (genre === 'gare') {
    return (
      <>
        <path d="M-46 -8L0 -44L46 -8Z" fill="#d63a2f" {...trait} />
        <rect x="-36" y="-8" width="72" height="48" fill="#f2b632" {...trait} />
        <rect x="-9" y="12" width="18" height="28" fill="#8a4a2b" {...trait} />
        <circle cy="-20" r="9" fill="#fff" {...trait} />
        <path d="M0 -25V-20H4" fill="none" stroke={ENCRE} strokeWidth={3} />
      </>
    )
  }
  if (genre === 'arbre') {
    return (
      <>
        <rect x="-8" y="10" width="16" height="34" rx="3" fill="#a97f3f" {...trait} />
        <circle cy="-12" r="32" fill="#57b860" {...trait} />
        <circle cx="-12" cy="-20" r="6" fill="#d63a2f" />
        <circle cx="13" cy="-6" r="6" fill="#d63a2f" />
      </>
    )
  }
  // La tête d'une vache : on la reconnaît à ses cornes et à son museau rose.
  return (
    <>
      <path d="M-24 -26Q-38 -34 -30 -46M24 -26Q38 -34 30 -46" fill="none" stroke={ENCRE} strokeWidth={8} strokeLinecap="round" />
      <ellipse cx="-36" cy="-12" rx="14" ry="9" fill="#fff" {...trait} />
      <ellipse cx="36" cy="-12" rx="14" ry="9" fill="#fff" {...trait} />
      <ellipse cy="0" rx="30" ry="38" fill="#fff" {...trait} />
      <path d="M-27 -14Q-6 -36 -4 -16Q-8 2 -28 0Z" fill="#3a2a20" />
      <circle cx="-12" cy="-6" r="4.5" fill={ENCRE} />
      <circle cx="12" cy="-6" r="4.5" fill={ENCRE} />
      <ellipse cy="24" rx="26" ry="17" fill="#f4a7b9" {...trait} />
      <circle cx="-9" cy="24" r="4" fill={ENCRE} />
      <circle cx="9" cy="24" r="4" fill={ENCRE} />
    </>
  )
}

/** Le dessin d'un bouton : le tunnel et le passage à niveau sont ceux de « Mes rails ». */
export function DessinDecor({ genre }: { genre: GenrePose }) {
  if (genre === 'tunnel') return <Picto id="tunnel" />
  if (genre === 'passage') return <Picto id="passage-a-niveau" />
  return (
    <svg className="figure" viewBox="-52 -52 104 104" aria-hidden="true">
      <Figure genre={genre} />
    </svg>
  )
}
