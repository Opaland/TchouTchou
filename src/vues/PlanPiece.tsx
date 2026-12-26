import { useMemo } from 'react'
import { echantillonner, type Catalogue, type Circuit } from '../domaine/circuit'
import { NOMS_MEUBLE, phrasePose, placer, type Meuble, type Piece, type PoseCircuit } from '../domaine/piece'
import { TRAITS_MEUBLE } from './PictoMeuble'

export function cmEntier(mm: number): number {
  return Math.round(mm / 10)
}

/** « 120 × 150 cm » */
export function taille(largeur: number, profondeur: number): string {
  return `${cmEntier(largeur)} × ${cmEntier(profondeur)} cm`
}

export function resumePiece(piece: Piece): string {
  const n = piece.meubles.length
  return `${taille(piece.largeur, piece.profondeur)}, ${n === 0 ? 'sans meuble' : n === 1 ? '1 meuble' : `${n} meubles`}`
}

/** Le sol, ses murs et une grille discrète tous les 50 cm. */
export function Sol({ piece, grille }: { piece: Piece; grille: boolean }) {
  const { largeur: W, profondeur: H } = piece
  const trait = Math.max(W, H) / 400
  const lignes: string[] = []
  if (grille) {
    for (let x = 500; x < W; x += 500) lignes.push(`M${x} 0V${H}`)
    for (let y = 500; y < H; y += 500) lignes.push(`M0 ${y}H${W}`)
  }
  return (
    <>
      <rect width={W} height={H} fill="#fbf7ee" />
      {grille && <path d={lignes.join('')} stroke="#d9cfb8" strokeWidth={trait} fill="none" data-grille />}
      {/* Le mur est tracé à l'extérieur du sol : ce qui touche le trait touche vraiment le mur. */}
      <rect x={-trait * 2.5} y={-trait * 2.5} width={W + trait * 5} height={H + trait * 5} fill="none" stroke="#17251f" strokeWidth={trait * 5} />
    </>
  )
}

export function DessinMeuble({ meuble, choisi }: { meuble: Meuble; choisi?: boolean }) {
  const { x, y, largeur, profondeur } = meuble
  const cote = Math.min(largeur, profondeur) * 0.6
  const e = cote / 24
  return (
    <>
      <rect
        className="contour"
        x={x}
        y={y}
        width={largeur}
        height={profondeur}
        rx={Math.min(largeur, profondeur) * 0.08}
        fill={choisi ? '#f2b632' : '#c3d3ca'}
        stroke={choisi ? '#17251f' : '#4a5f56'}
        strokeWidth={choisi ? 5 : 3}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={TRAITS_MEUBLE[meuble.genre]}
        transform={`translate(${x + largeur / 2 - cote / 2} ${y + profondeur / 2 - cote / 2}) scale(${e})`}
        fill="none"
        stroke="#17251f"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  )
}

/** Le plan garde les proportions de la pièce, sans dépasser la moitié de l'écran. */
export function cadrage(piece: Piece): React.CSSProperties {
  return { aspectRatio: `${piece.largeur} / ${piece.profondeur}`, maxHeight: 'min(55dvh, 30rem)' }
}

interface Props {
  piece: Piece
  titre: string
  circuit?: Circuit
  cat?: Catalogue
  largeur?: number
  pose?: PoseCircuit | null
  grille?: boolean
  /** Vrai : le plan prend la largeur offerte et en déduit sa hauteur. */
  ajuste?: boolean
}

/** La pièce vue de dessus, à l'échelle, avec le circuit posé à l'endroit trouvé. */
export function PlanPiece({ piece, titre, circuit, cat, largeur = 40, pose, grille = false, ajuste = false }: Props) {
  const { largeur: W, profondeur: H } = piece
  const marge = Math.max(W, H) / 60
  const voie = useMemo(() => {
    if (!circuit || !cat) return ''
    return `M${echantillonner(circuit, cat, 20).map((p) => `${p.x.toFixed(0)},${(-p.y).toFixed(0)}`).join('L')}Z`
  }, [circuit, cat])
  // Dans une grande pièce, une voie de 4 cm ne ferait pas un pixel : on lui garde une épaisseur lisible.
  const epaisseur = Math.max(largeur, Math.max(W, H) / 45)
  return (
    <svg className="plan-piece" style={ajuste ? cadrage(piece) : undefined} viewBox={`${-marge} ${-marge} ${W + 2 * marge} ${H + 2 * marge}`} role="img" aria-label={titre} data-rotation={pose ? pose.rotation : undefined}>
      <Sol piece={piece} grille={grille} />
      {piece.meubles.map((m) => (
        <g key={m.id} data-meuble={m.genre}>
          <title>{NOMS_MEUBLE[m.genre]}</title>
          <DessinMeuble meuble={m} />
        </g>
      ))}
      {pose && voie && (
        <g transform={`translate(${pose.x.toFixed(1)} ${pose.y.toFixed(1)}) rotate(${pose.rotation})`} fill="none" strokeLinejoin="round" data-voie>
          <path d={voie} stroke="#7a5722" strokeWidth={epaisseur} />
          <path d={voie} stroke="#e6c88f" strokeWidth={epaisseur * 0.66} />
        </g>
      )}
    </svg>
  )
}

/**
 * Le circuit posé dans la pièce, et ce qu'il a fallu faire pour qu'il tienne.
 * `compact` : sur la carte d'une idée ; sinon sur la fiche du circuit.
 */
export function DansLaPiece({ circuit, cat, piece, largeur, compact }: { circuit: Circuit; cat: Catalogue; piece: Piece; largeur: number; compact?: boolean }) {
  const pose = useMemo(() => placer(circuit, cat, piece, largeur), [circuit, cat, piece, largeur])
  const phrase = pose ? phrasePose(pose.rotation) : null
  const plan = (
    <PlanPiece
      piece={piece}
      circuit={circuit}
      cat={cat}
      largeur={largeur}
      pose={pose}
      grille={!compact}
      ajuste={!compact}
      titre={pose ? `Le circuit ${circuit.nom} posé dans la pièce` : 'Plan de la pièce'}
    />
  )
  if (compact) {
    return (
      <div className="pose compact">
        {plan}
        {phrase && <p className="tourne">{phrase}</p>}
      </div>
    )
  }
  return (
    <div className="pose">
      <h2>Dans votre pièce</h2>
      {pose ? (
        <p>
          {phrase ?? 'Il tient tel quel.'} Pièce de {taille(piece.largeur, piece.profondeur)}.
        </p>
      ) : (
        <p className="avis alerte" role="status">
          Ce circuit ne tient pas dans votre pièce de {taille(piece.largeur, piece.profondeur)}
          {piece.meubles.length > 0 ? ' sans toucher un meuble' : ''}.
        </p>
      )}
      <div className="cadre-piece">{plan}</div>
    </div>
  )
}
