import type { Geste } from '../domaine/atelier'
import { BORD_DESSIN } from './couleurs'
import { Picto } from './Picto'

/**
 * Dessin d'un geste. Les courbes sont vues comme depuis le train : la voie
 * part du bas et tourne du côté annoncé, une pointe montre le sens de marche.
 */
export function DessinGeste({ geste }: { geste: Geste }) {
  const { piece, sens } = geste.element
  if (!piece.startsWith('courbe')) return <Picto id={piece} sens={sens} />
  const angle = ((piece === 'courbe-grande' ? 72 : 36) * Math.PI) / 180
  const rayon = 36
  const cx = piece === 'courbe-grande' ? 12 : 4
  const bas = 46
  const fin = { x: cx + rayon * Math.cos(angle), y: bas - rayon * Math.sin(angle) }
  const arc = `M${cx + rayon} ${bas}A${rayon} ${rayon} 0 0 0 ${fin.x.toFixed(1)} ${fin.y.toFixed(1)}`
  return (
    <svg className="picto" viewBox="0 0 64 48" aria-hidden="true">
      <g transform={sens === -1 ? 'translate(64 0) scale(-1 1)' : undefined} fill="none">
        <path d={arc} stroke={BORD_DESSIN} strokeWidth={15} />
        <path d={arc} stroke="#e6c88f" strokeWidth={12} />
        <path
          d="M-6 5L0 -5L6 5Z"
          fill="#17251f"
          stroke="#17251f"
          strokeWidth={2}
          strokeLinejoin="round"
          transform={`translate(${fin.x.toFixed(1)} ${fin.y.toFixed(1)}) rotate(${-(angle * 180) / Math.PI})`}
        />
      </g>
    </svg>
  )
}
