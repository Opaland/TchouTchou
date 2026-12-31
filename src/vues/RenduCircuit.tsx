import { Fragment, useMemo } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { cadreImage, filDuHaut, formesDe, morceaux, PART_FIL, POINTILLE, TRAIT_SANS_RAINURE, type Morceau } from '../domaine/coloriage'
import { chemin, type Forme } from '../domaine/contours'
import type { DecorPose } from '../domaine/decor-pose'
import { useCaisseDesAppuis } from './caisse'
import { composer } from './composition'
import { BORD_BOIS, ENCRE, HABITS } from './couleurs'
import { useSens } from './pose'
import { Traits } from './Traits'

/** Trois planches de hêtre : deux rails voisins ne sont jamais tout à fait de la même teinte. */
const PLANCHES = ['#e8c994', '#deba80', '#edd3a4']
const VEINE = '#b98a4c'
const FEUILLAGE = '#57b860'

/** La couleur de chaque forme d'un morceau, en bois peint. */
export function teinter(m: Morceau, f: Forme, etage: 'dessous' | 'rail' | 'dessus', i: number): string {
  const bois = PLANCHES[(m.rang ?? 0) % PLANCHES.length]!
  if (m.quoi === 'gare') return ['#f2b632', '#d63a2f', '#8a4a2b', '#ffffff'][i] ?? 'none'
  if (m.quoi === 'arbre') return ['#a97f3f', FEUILLAGE, '#d63a2f', '#d63a2f'][i] ?? 'none'
  if (m.quoi === 'animal') return f.noir ? ENCRE : i === 8 ? '#f4a7b9' : f.fin ? '#3a2a20' : f.ouvert ? 'none' : '#ffffff'
  if (f.ouvert && etage !== 'rail') return 'none'
  if (m.quoi === 'tunnel') return f.noir ? ENCRE : HABITS.tunnel.fond
  if (etage === 'rail') return f.fin ? 'none' : bois
  if (m.quoi === 'passage' || m.habit === 'passage') return etage === 'dessous' ? HABITS.passage.fond : f.noir ? '#d63a2f' : '#ffffff'
  if (m.habit === 'pont-arcs' || m.habit === 'grand-pont') return HABITS[m.habit].fond
  if (m.habit === 'plaque') return f.noir ? ENCRE : i === 0 ? HABITS.plaque.fond : '#9fd8b4'
  if (m.habit === 'clochette') return etage === 'dessous' ? bois : f.noir ? ENCRE : HABITS.clochette.fond
  // La branche d'un aiguillage : du bois, comme le rail.
  return f.fin ? 'none' : bois
}

/** Les veines d'une planche : deux fils du bois, parallèles aux rainures, entre elles et les bords. */
function veines(m: Morceau): Forme[] {
  const [g, d] = m.rail.filter((f) => f.rainure)
  if (!g || !d || g.points.length !== d.points.length) return []
  return [-0.35, 0.3, 0.62, 1.38].map((t) => ({ points: g.points.map(([x, y], i) => [x + (d.points[i]![0] - x) * t, y + (d.points[i]![1] - y) * t] as const), ouvert: true }))
}

function Bois({ tous, trait, voie }: { tous: Morceau[]; trait: number; voie: number }) {
  return tous.map((m, k) => (
    <g key={k} strokeLinejoin="round" strokeLinecap="round">
      {m.niveau !== 'sol' && m.rail.length > 0 && <path d={chemin(m.rail[0]!)} fill="#3a2a10" fillOpacity={0.28} transform="translate(13 13)" />}
      {(['dessous', 'rail', 'dessus'] as const).flatMap((etage) =>
        m[etage].map((f, i) => {
          const creux = Boolean(f.rainure) || (etage === 'dessous' && f.fin && m.habit?.startsWith('aiguillage'))
          const blanc = f.fin && (m.quoi === 'tunnel' || m.quoi === 'passage' || m.habit === 'passage' || m.habit === 'grand-pont')
          const chevron = m.niveau === 'pente' && etage === 'dessus'
          const contour = etage === 'rail' ? BORD_BOIS : creux ? BORD_BOIS : blanc ? '#ffffff' : chevron ? '#8a5a20' : ENCRE
          return <path key={`${etage}${i}`} d={chemin(f)} fill={teinter(m, f, etage, i)} stroke={contour} strokeWidth={creux ? 5 : chevron || blanc ? 4 : trait} strokeOpacity={creux ? 0.65 : 1} />
        }),
      ).concat(veines(m).map((f, i) => <path key={`v${i}`} d={chemin(f)} fill="none" stroke={VEINE} strokeWidth={1} strokeOpacity={0.45} />))}
      <Fil m={m} teinte="#ffffff" voie={voie} />
    </g>
  ))
}

/** Tout en haut du pont : le trait pointillé du plan. Noir sur une feuille à colorier, où le blanc ne se verrait pas. */
function Fil({ m, teinte, voie }: { m: Morceau; teinte: string; voie: number }) {
  return filDuHaut(m).map((f, i) => <path key={i} data-haut d={chemin(f)} fill="none" stroke={teinte} strokeWidth={voie * PART_FIL} strokeDasharray={POINTILLE} strokeLinecap="butt" />)
}

interface Props {
  circuit: Circuit
  origine: Circuit
  cat: Catalogue
  largeur: number
  tunnel: number
  decors: DecorPose[]
  titre: string
  style: 'contours' | 'bois'
}

/** Le circuit en contours noirs à colorier, ou en bois peint. Rien ne vient de la feuille de style : le dessin se suffit, enregistré dans un fichier. */
export function RenduCircuit({ circuit, origine, cat, largeur, tunnel, decors, titre, style }: Props) {
  const caisse = useCaisseDesAppuis(cat)
  const sens = useSens(circuit, cat, largeur, false, origine)
  const { tous, cadre } = useMemo(() => {
    const tous = morceaux(circuit, cat, largeur, composer({ circuit, cat, largeur, tunnel, caisse, decors, origine }), sens)
    return { tous, cadre: cadreImage(tous) }
  }, [circuit, cat, largeur, tunnel, caisse, decors, origine, sens])
  return (
    <svg data-image={style} viewBox={`${cadre.boite.minX.toFixed(1)} ${cadre.boite.minY.toFixed(1)} ${cadre.largeur.toFixed(1)} ${cadre.hauteur.toFixed(1)}`} role="img" aria-label={titre}>
      {style === 'bois' ? <Bois tous={tous} trait={Math.min(cadre.trait, 3)} voie={largeur} /> : tous.map((m, i) => (
        // Morceau par morceau : ce qui passe par-dessus le pont cache aussi son trait.
        <Fragment key={i}>
          <Traits formes={formesDe(m)} trait={cadre.trait} sansDetails={cadre.trait > TRAIT_SANS_RAINURE} />
          <Fil m={m} teinte="#000000" voie={largeur} />
        </Fragment>
      ))}
    </svg>
  )
}
