import { BOIS, BORD_BOIS, ENCRE } from './couleurs'
import { Picto } from './Picto'

const ORANGE = '#f5941e'
const BORD_ORANGE = '#a85a08'

/** Un bout de voie dessiné d'un trait : le bord, puis le bois. */
function Voie({ d, pont = false, large = 11 }: { d: string; pont?: boolean; large?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={pont ? BORD_ORANGE : BORD_BOIS} strokeWidth={large + 3} />
      <path d={d} fill="none" stroke={pont ? ORANGE : BOIS} strokeWidth={large} />
    </>
  )
}

/** Pointe de flèche sombre, tournée de `angle` degrés. */
const Fleche = ({ x, y, angle }: { x: number; y: number; angle: number }) => (
  <path d="M-7 -8L8 0L-7 8Z" transform={`translate(${x} ${y}) rotate(${angle})`} fill={ENCRE} stroke="#fff" strokeWidth={1.5} strokeLinejoin="round" />
)

/** Le défi en image, pour qui ne lit pas encore. La même sur la carte et dans l'atelier. */
export function ImageDefi({ cle }: { cle: string }) {
  if (cle.startsWith('rails-'))
    return (
      <>
        <span className="nombre">{cle.slice(6)}</span>
        <Picto id="droite-longue" />
      </>
    )
  if (cle.startsWith('long-')) {
    return (
      <svg viewBox="0 0 112 64">
        <text x="56" y="31" textAnchor="middle" fontSize="30" fontWeight="800" fill="#fff">
          {(Number(cle.slice(5)) / 100).toLocaleString('fr-FR')} m
        </text>
        <Voie d="M16 50H96" large={9} />
        <Fleche x={12} y={50} angle={180} />
        <Fleche x={100} y={50} angle={0} />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 112 64">
      {cle === 'virages' && (
        <>
          <Voie d="M56 9a23 23 0 1 1 -0.01 0Z" />
          {[0, 45, 90, 135].map((a) => (
            <path key={a} d="M56 1.5V16.5M56 47.5V62.5" transform={`rotate(${a} 56 32)`} stroke={BORD_BOIS} strokeWidth={1.5} />
          ))}
        </>
      )}
      {cle === 'deux-cotes' && (
        <>
          <Voie d="M10 14H36C62 14 50 50 76 50H92" />
          <Fleche x={97} y={50} angle={0} />
        </>
      )}
      {cle === 'pont' && <Voie d="M4 52C26 52 34 18 56 18C78 18 86 52 108 52" pont />}
      {cle === 'dessous' && (
        <>
          <Voie d="M4 40H108" />
          {/* Le train entre sous le pont : l'arrière dépasse encore. */}
          <rect x="22" y="33.5" width="19" height="13" rx="3.5" fill="#f2b632" stroke={ENCRE} strokeWidth={2} />
          <rect x="43" y="33.5" width="22" height="13" rx="3.5" fill="#d63a2f" stroke={ENCRE} strokeWidth={2} />
          <Voie d="M62 2V62" pont large={16} />
          <path d="M57 14l5 5 5-5M57 50l5-5 5 5" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {cle.startsWith('tous-') && (
        <>
          <g transform="rotate(-12 40 26)">
            <Voie d="M40 4V44" />
          </g>
          <g transform="rotate(8 58 26)">
            <Voie d="M58 2V44" />
          </g>
          <Voie d="M76 44C76 28 80 20 90 12" />
          <path d="M20 34H92L86 61H26Z" fill="#d63a2f" stroke={ENCRE} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M44 46H68" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}
