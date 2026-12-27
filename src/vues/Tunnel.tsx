import { ENCRE, HABITS } from './couleurs'

/**
 * Le tunnel vu de dessus : un toit violet posé en travers de la voie, et une bouche
 * sombre en arche à chaque bout, par où le train entre et sort. Le même dessin sert sur
 * le plan et dans les listes de pièces. Repère : x le long de la voie, origine au milieu.
 */
export function Tunnel({ longueur, largeur }: { longueur: number; largeur: number }) {
  const demi = longueur / 2
  const cote = largeur / 2 + largeur * 0.4
  const trait = largeur * 0.13
  const bouche = (s: number) => `M${s * demi} ${-largeur / 2}A${largeur * 0.5} ${largeur / 2} 0 0 ${s === 1 ? 0 : 1} ${s * demi} ${largeur / 2}Z`
  return (
    <>
      <rect data-toit x={-demi} y={-cote} width={longueur} height={2 * cote} rx={largeur * 0.3} fill={HABITS.tunnel.fond} stroke={HABITS.tunnel.lisere} strokeWidth={trait} />
      <path data-bouche d={bouche(-1)} fill={ENCRE} />
      <path data-bouche d={bouche(1)} fill={ENCRE} />
      {/* Le faîte du toit : un trait clair, d'une bouche à l'autre. */}
      <path d={`M${-demi + largeur * 0.75} 0H${demi - largeur * 0.75}`} stroke="#fff" strokeOpacity={0.7} strokeWidth={largeur * 0.15} strokeLinecap="round" fill="none" />
    </>
  )
}
