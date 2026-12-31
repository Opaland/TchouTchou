import { useId, useMemo, useRef } from 'react'
import { echantillonner, type Catalogue, type Circuit } from '../domaine/circuit'
import { phraseTour } from '../domaine/autour'
import { encombrement, NOMS_MEUBLE, phrasePose, recouvrements, type Meuble, type Piece, type PoseCircuit } from '../domaine/piece'
import { poserEnMiroir, retourner } from '../domaine/miroir'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'
import { DessinMiroir } from './Miroir'
import { poseDe } from './pose'
import { useTrainPlan } from './TrainPlan'
import { TRAITS_MEUBLE } from './PictoMeuble'

export function cmEntier(mm: number): number {
  return Math.round(mm / 10)
}

/** « 120 × 150 cm », en espaces insécables : l'unité ne part jamais seule à la ligne. */
export function taille(largeur: number, profondeur: number): string {
  return `${cmEntier(largeur)}\u00a0×\u00a0${cmEntier(profondeur)}\u00a0cm`
}

export function resumePiece(piece: Piece): string {
  const n = piece.meubles.length
  return `${taille(piece.largeur, piece.profondeur)}, ${n === 0 ? 'sans meuble' : n === 1 ? '1\u00a0meuble' : `${n}\u00a0meubles`}`
}

/** Un parquet en damier : un carreau fait 50 cm, et chaque teinte laisse les meubles et le feutre à 3 pour 1 au moins. */
const PARQUET = { clair: '#f8e9cd', fonce: '#f1ddb8' }
/** Feutre vert un ton plus soutenu que celui des cartes : la voie en bois s'y détache à 3 pour 1. */
const FEUTRE = '#236848'

/** Le sol en parquet et ses murs. Le damier se tait sur la petite carte d'une idée : il y ferait du bruit. */
export function Sol({ piece, grille }: { piece: Piece; grille: boolean }) {
  const motif = useId()
  const { largeur: W, profondeur: H } = piece
  const trait = Math.max(W, H) / 400
  return (
    <>
      <rect data-sol width={W} height={H} fill={grille ? PARQUET.clair : PARQUET.fonce} />
      {grille && (
        <>
          <pattern id={motif} width={1000} height={1000} patternUnits="userSpaceOnUse">
            <path d="M0 0H500V500H0zM500 500H1000V1000H500z" fill={PARQUET.fonce} />
          </pattern>
          <rect width={W} height={H} fill={`url(#${motif})`} data-grille />
        </>
      )}
      {/* Le mur est tracé à l'extérieur du sol : ce qui touche le trait touche vraiment le mur. */}
      <rect x={-trait * 2.5} y={-trait * 2.5} width={W + trait * 5} height={H + trait * 5} fill="none" stroke="#17251f" strokeWidth={trait * 5} />
    </>
  )
}

/** Une couleur de jouet par meuble : on le reconnaît sans lire, et il se détache du parquet. */
const TEINTES: Record<Meuble['genre'], string> = { canape: '#3f6fb5', table: '#a85a22', lit: '#7a5cb5', meuble: '#1f7a6d', autre: '#5f6f68' }

/** Là où deux meubles se recouvrent : des hachures rouges sur blanc, qui se voient sans la couleur. */
export function Recouvrements({ piece }: { piece: Piece }) {
  const motif = useId()
  const pas = Math.max(piece.largeur, piece.profondeur) / 45
  return (
    <>
      <pattern id={motif} width={pas} height={pas} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width={pas} height={pas} fill="#ffffff" fillOpacity={0.45} />
        <rect width={pas * 0.35} height={pas} fill="#b3261e" />
      </pattern>
      {recouvrements(piece).map((r) => (
        <rect key={`${r.a.id} ${r.b.id}`} data-recouvrement x={r.x} y={r.y} width={r.largeur} height={r.profondeur} fill={`url(#${motif})`} stroke="#b3261e" strokeWidth={2} vectorEffect="non-scaling-stroke" pointerEvents="none" />
      ))}
    </>
  )
}

export function DessinMeuble({ meuble, choisi, fin, numero }: { meuble: Meuble; choisi?: boolean; fin?: boolean; numero?: { n: number; rayon: number } }) {
  const { x, y, largeur, profondeur } = meuble
  const cote = Math.min(largeur, profondeur) * 0.6
  const e = cote / 24
  return (
    <>
      {choisi && <rect x={x} y={y} width={largeur} height={profondeur} rx={Math.min(largeur, profondeur) * 0.08} fill="none" stroke="#f2b632" strokeWidth={13} vectorEffect="non-scaling-stroke" />}
      <rect
        className="contour"
        x={x}
        y={y}
        width={largeur}
        height={profondeur}
        rx={Math.min(largeur, profondeur) * 0.08}
        fill={TEINTES[meuble.genre]}
        stroke="#17251f"
        strokeWidth={choisi ? 5 : fin ? 1 : 2.5}
        // Le meuble choisi se reconnaît aussi sans la couleur : son contour est en tirets, sur un liseré jaune.
        strokeDasharray={choisi ? '10 6' : undefined}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={TRAITS_MEUBLE[meuble.genre]}
        transform={`translate(${x + largeur / 2 - cote / 2} ${y + profondeur / 2 - cote / 2}) scale(${e})`}
        fill="none"
        stroke="#ffffff"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Deux « Autre » se ressemblent : leur numéro, celui de la liste, dans le coin. */}
      {numero && (
        <g data-numero={numero.n} transform={`translate(${x + largeur - numero.rayon * 0.9} ${y + numero.rayon * 0.9}) scale(${numero.rayon})`}>
          <circle r={1} fill="#ffffff" stroke="#17251f" strokeWidth={0.14} />
          <text textAnchor="middle" dominantBaseline="central" y={0.08} fontSize={1.45} fontWeight={700} fill="#17251f">
            {numero.n}
          </text>
        </g>
      )}
    </>
  )
}

/**
 * Le plan garde les proportions de la pièce, sans dépasser la moitié de l'écran. Sur « Ma pièce », au
 * téléphone, `--plan-max` le tient un peu plus bas : le plan, le message et les boutons du meuble sur un seul écran.
 */
export function cadrage(piece: Piece): React.CSSProperties {
  return { aspectRatio: `${piece.largeur} / ${piece.profondeur}`, maxHeight: 'var(--plan-max, min(55dvh, 30rem))' }
}

/** Le petit train, à l'arrêt : celui qui roule est sur le grand plan, un seul bouge à la fois. */
function TrainQuiAttend({ circuit, cat, largeur }: { circuit: Circuit; cat: Catalogue; largeur: number }) {
  const { bas, haut } = useTrainPlan(circuit, cat, largeur, false)
  return (
    <>
      {bas}
      {haut}
    </>
  )
}

/** Avant les deux mesures : une pièce en pointillés, avec ce qui viendra dedans. */
export function PieceFantome() {
  return (
    <svg className="piece-fantome" viewBox="0 0 240 150" role="img" aria-label="Une pièce vue de dessus : un canapé, une table, et un circuit autour.">
      <rect x={4} y={4} width={232} height={142} rx={4} fill={PARQUET.clair} stroke="#4a5f56" strokeWidth={4} strokeDasharray="12 8" />
      <rect x={76} y={40} width={136} height={86} rx={36} fill="none" stroke={FEUTRE} strokeWidth={18} />
      <rect x={76} y={40} width={136} height={86} rx={36} fill="none" stroke="#e6c88f" strokeWidth={6} />
      {([['canape', 12, 12, 56, 30], ['table', 120, 66, 48, 34]] as const).map(([genre, x, y, largeur, profondeur]) => (
        <DessinMeuble key={genre} meuble={{ id: genre, genre, x, y, largeur, profondeur }} fin />
      ))}
    </svg>
  )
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
  // La voie est tracée à sa vraie largeur : ce qui semble toucher un meuble le touche. Dans une très
  // grande pièce, ou sur le petit plan d'une carte, elle ne ferait pas un pixel : on lui garde un trait visible.
  const epaisseur = Math.max(largeur, Math.max(W, H) / (ajuste ? 250 : 60))
  const sol = useId()
  const place = pose ? `translate(${pose.x.toFixed(1)} ${pose.y.toFixed(1)}) rotate(${pose.rotation})` : undefined
  // Autour de la voie, assez de feutre pour qu'un petit tour se repère même dans une très grande pièce.
  const tapis = ajuste ? 170 : Math.max(W, H) / 16
  return (
    <svg className="plan-piece" style={ajuste ? cadrage(piece) : undefined} viewBox={`${-marge} ${-marge} ${W + 2 * marge} ${H + 2 * marge}`} preserveAspectRatio={ajuste ? undefined : 'xMinYMid'} role="img" aria-label={titre} data-rotation={pose ? pose.rotation : undefined}>
      <Sol piece={piece} grille={grille} />
      <clipPath id={sol}>
        <rect width={W} height={H} />
      </clipPath>
      {/* Le tapis de feutre sous la voie, comme sur les cartes. Sous les meubles : il ne les couvre pas. */}
      {pose && voie && (
        // Taillé au ras des murs.
        <g clipPath={`url(#${sol})`}>
          <g transform={place} fill="none" strokeLinejoin="round">
            <path data-feutre d={voie} stroke={FEUTRE} strokeWidth={Math.max(tapis, epaisseur * 3.2)} />
          </g>
        </g>
      )}
      {piece.meubles.map((m) => (
        <g key={m.id} data-meuble={m.genre}>
          <title>{NOMS_MEUBLE[m.genre]}</title>
          <DessinMeuble meuble={m} fin={!ajuste} />
        </g>
      ))}
      <Recouvrements piece={piece} />
      {pose && voie && (
        <g transform={place} fill="none" strokeLinejoin="round">
          {/* La voie à part du train : c'est elle qu'on mesure. */}
          <g data-voie>
            <path d={voie} stroke="#4a3414" strokeWidth={epaisseur} />
            <path d={voie} stroke="#e6c88f" strokeWidth={epaisseur * 0.72} />
          </g>
          {ajuste && circuit && cat && <TrainQuiAttend circuit={circuit} cat={cat} largeur={Math.max(largeur, epaisseur)} />}
        </g>
      )}
    </svg>
  )
}

/** « 104 × 146 cm » : la place au sol, dans le sens où le plan montre le circuit. */
export function PlaceAuSol({ circuit, cat, largeur, origine }: { circuit: Circuit; cat: Catalogue; largeur: number; origine?: Circuit }) {
  const piece = useMagasin((s) => s.piece)
  const { pose } = usePose(circuit, cat, piece, largeur, origine)
  const { largeur: l, profondeur: p } = encombrement(circuit, cat, pose?.rotation ?? 0, largeur)
  return <>{taille(l, p)}</>
}

/** Où le circuit se pose dans la pièce, et la place qu'il y prend une fois tourné. */
export function usePose(circuit: Circuit, cat: Catalogue, piece: Piece | null, largeur: number, origine?: Circuit) {
  return useMemo(() => {
    const { pose, autour } = poseDe(circuit, cat, piece, largeur, origine)
    return { pose, autour, place: pose ? encombrement(circuit, cat, pose.rotation, largeur) : null }
  }, [circuit, cat, piece, largeur, origine])
}

/**
 * Le circuit posé dans la pièce, et ce qu'il a fallu faire pour qu'il tienne.
 * `auMiroir` : retourne le circuit ; quand il ne tient pas tel quel, on l'essaie d'office dans l'autre sens.
 * `compact` : sur la carte d'une idée ; sinon sur la fiche du circuit. `origine` : le circuit avant l'échange de ses rails.
 */
export function DansLaPiece({ circuit, cat, piece, largeur, compact, origine, auMiroir }: { circuit: Circuit; cat: Catalogue; piece: Piece; largeur: number; compact?: boolean; origine?: Circuit; auMiroir?: () => void }) {
  const { pose, place, autour } = usePose(circuit, cat, piece, largeur, origine)
  const montrerPiece = useMagasin((s) => s.montrerPiece)
  const titre = useRef<HTMLHeadingElement>(null)
  const enMiroir = useMemo(() => (pose || !auMiroir ? null : poserEnMiroir(circuit, cat, piece, largeur)), [pose, auMiroir, circuit, cat, piece, largeur])
  // Autour d'un meuble, c'est le tour qui décide du sens : « pour tenir » serait faux.
  const tourne = pose ? phrasePose(pose.rotation) : null
  const phrase = autour ? `${phraseTour(autour)}${tourne ? ` ${tourne.replace(' pour tenir', '')}` : ''}` : tourne
  const plan = (
    <PlanPiece
      piece={piece}
      circuit={enMiroir ? retourner(circuit) : circuit}
      cat={cat}
      largeur={largeur}
      pose={pose ?? enMiroir}
      grille={!compact}
      ajuste={!compact}
      titre={pose ? `Le circuit ${circuit.nom} posé dans la pièce` : enMiroir ? `Le circuit ${circuit.nom}, retourné, posé dans la pièce` : 'Plan de la pièce'}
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
      <h2 ref={titre} tabIndex={-1}>
        Dans ma pièce
      </h2>
      {pose && place ? (
        <p>
          {phrase ? `${phrase} Ainsi posé, il prend ${taille(place.largeur, place.profondeur)}.` : 'Il tient tel quel.'} Pièce de {taille(piece.largeur, piece.profondeur)}.
        </p>
      ) : enMiroir && auMiroir ? (
        <div className="avis miroir-propose" role="status">
          <p>Tel quel, ce circuit ne tient pas dans la pièce sans toucher un meuble. Retourné comme dans un miroir, il tient : le voici.</p>
          <button
            type="button"
            className="bouton principal"
            onClick={() => {
              auMiroir()
              // Le bouton s'en va avec la question : le clavier reste sur ce bloc.
              titre.current?.focus({ preventScroll: true })
            }}
          >
            <DessinMiroir />
            Le retourner
          </button>
        </div>
      ) : (
        <p className="avis alerte" role="status">
          Ce circuit ne tient pas dans la pièce de {taille(piece.largeur, piece.profondeur)}
          {piece.meubles.length > 0 ? ' sans toucher un meuble' : ''}.
        </p>
      )}
      <div className="cadre-piece">{plan}</div>
      <div className="actions">
        <button type="button" className="bouton" data-vers-piece onClick={() => montrerPiece(true)}>
          <Icone nom="plan" />
          Modifier ma pièce
        </button>
      </div>
    </div>
  )
}
