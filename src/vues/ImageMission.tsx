import { ENCRE, HABITS } from './couleurs'
import { Icone, type NomIcone } from './Icone'
import { Picto } from './Picto'

/** Les gestes et le train ne sont pas des pièces de la caisse : ils ont l'image des boutons, sur fond jaune. */
const ICONES: Record<string, NomIcone> = { train: 'locomotive', tour: 'tour', lentement: 'escargot', arrivee: 'drapeau', vers: 'suivant' }

/** Ce qui passe du quai au wagon, ou l'inverse : une caisse de bois, ou un voyageur. */
const Charge = ({ x, y, voyageur }: { x: number; y: number; voyageur: boolean }) =>
  voyageur ? (
    <g transform={`translate(${x} ${y})`} fill={ENCRE}>
      <circle cy="-15" r="4.6" />
      <path d="M-6 0v-3a6 6 0 0 1 12 0v3z" />
    </g>
  ) : (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-6.5 -13h13v13h-13z" fill="#fff" stroke={ENCRE} strokeWidth={2.4} />
      <path d="M-6.5 -13 6.5 0" stroke={ENCRE} strokeWidth={2} />
    </g>
  )

/**
 * Charger, décharger, faire monter, faire descendre : ce qui attend à gauche, le véhicule à droite, et la flèche de l'un à
 * l'autre. On voit l'état d'avant le geste ; les deux sens diffèrent par la place de la charge et par la flèche.
 */
function Transfert({ entre, voyageur }: { entre: boolean; voyageur: boolean }) {
  return (
    <svg className="picto mission-geste" viewBox="0 0 64 48" aria-hidden="true">
      <path d="M2 43.5H20" stroke={ENCRE} strokeWidth={3} />
      {entre ? <Charge x={11} y={42} voyageur={voyageur} /> : <Charge x={43} y={29} voyageur={voyageur} />}
      <path d="M26 26h34v12H26z" fill={voyageur ? '#e86aa6' : '#8a5a2b'} stroke={ENCRE} strokeWidth={2} />
      <circle cx="34" cy="40" r="4.4" fill={ENCRE} />
      <circle cx="52" cy="40" r="4.4" fill={ENCRE} />
      <g fill="none" stroke={ENCRE} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
        {entre ? <path d="M12 16C14 3 38 2 43 17M36.5 12.5 43.5 18.5 48.5 11" /> : <path d="M30 14C26 4 13 6 11 21M4.5 16 10.5 23 17.5 17.5" />}
      </g>
    </svg>
  )
}

/** Le pont entier : une rampe, le dessus, l'autre rampe, et ses piliers. La rampe seule ne disait pas « pont » à qui ne lit pas. */
function Pont() {
  const voie = 'M3 38C15 38 14 17 25 17H39C50 17 49 38 61 38'
  return (
    <svg className="picto" viewBox="0 0 64 48" aria-hidden="true">
      <path d="M24 20h5v23h-5zM35 20h5v23h-5z" fill="#2a5fb0" stroke="#fff" strokeWidth={1.2} />
      <path d={voie} fill="none" stroke={HABITS['grand-pont'].lisere} strokeWidth={11} />
      <path d={voie} fill="none" stroke="#f39a2b" strokeWidth={7.5} />
    </svg>
  )
}

/** Une image d'étape : une pièce de la caisse, un véhicule, ou un geste. */
export function ImageMission({ nom }: { nom: string }) {
  if (nom === 'pont') return <Pont />
  if (nom === 'charger' || nom === 'decharger') return <Transfert entre={nom === 'charger'} voyageur={false} />
  if (nom === 'monter' || nom === 'descendre') return <Transfert entre={nom === 'monter'} voyageur />
  const icone = ICONES[nom]
  if (!icone) return <Picto id={nom} />
  return (
    <span className={nom === 'vers' ? 'mission-signe mission-vers' : 'mission-signe'}>
      <Icone nom={icone} />
    </span>
  )
}
