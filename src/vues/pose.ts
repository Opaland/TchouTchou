import { meubleEntoure, poserDansLaPiece } from '../domaine/autour'
import { echantillonner, tracer, type Catalogue, type Circuit } from '../domaine/circuit'
import { poser, type Meuble, type Piece, type PoseCircuit } from '../domaine/piece'
import { useMagasin } from '../etat/magasin'
import { sensDuTapis } from '../etat/sensTapis'

interface Pose {
  pose: PoseCircuit | null
  /** Le meuble dont il fait le tour. */
  autour: Meuble | null
}
interface Retenue extends Pose {
  cat: Catalogue
  piece: Piece
  largeur: number
  /** Le sens à garder, celui du circuit d'avant l'échange de ses rails. */
  sens: number | undefined
}

// La carte, la fiche et le guide posent le même circuit dans la même pièce : une seule recherche pour tous.
const retenues = new WeakMap<Circuit, Retenue>()

/** `origine` : le même circuit avant l'échange de ses rails. Il en garde le sens tant qu'il tient encore ainsi. */
export function poseDe(circuit: Circuit, cat: Catalogue, piece: Piece | null, largeur: number, origine: Circuit = circuit): Pose {
  if (!piece) return { pose: null, autour: null }
  const sens = origine === circuit ? sensDuTapis(circuit) : poseDe(origine, cat, piece, largeur).pose?.rotation
  const la = retenues.get(circuit)
  if (la && la.cat === cat && la.piece === piece && la.largeur === largeur && la.sens === sens) return la
  const pose = poserDansLaPiece(circuit, cat, piece, largeur, sens)
  const neuve = { cat, piece, largeur, sens, pose, autour: pose && meubleEntoure(circuit, cat, piece, pose) }
  retenues.set(circuit, neuve)
  return neuve
}

/**
 * De combien tourner le plan d'un circuit, en degrés, pour qu'il soit dans le sens où il se pose dans la pièce
 * (issue 190) : la carte, la fiche, le guide et la feuille imprimée le montrent alors tous pareil. Dans l'atelier
 * et dans « Décorer », on construit dans le sens des rails : rien ne tourne.
 */
export function useSens(circuit: Circuit, cat: Catalogue, largeur: number, droit: boolean, origine?: Circuit): number {
  const piece = useMagasin((s) => (s.atelier ? null : s.piece))
  if (droit) return 0
  // Sans pièce dessinée, seul un circuit issu de « Transforme-le » est tourné : comme sur le tapis.
  if (!piece) return sensDuTapis(origine ?? circuit) ?? 0
  return poseDe(circuit, cat, piece, largeur, origine).pose?.rotation ?? 0
}

/**
 * De combien tourner la vignette d'un Y, en degrés dans le sens des aiguilles, pour qu'il soit comme sur le plan, lui-même
 * tourné de `sens` ; rien pour une autre pièce. La vignette a le bout étroit à gauche ; le Y à un bouton finit par lui.
 */
export function tourDuY(circuit: Circuit, cat: Catalogue, rang: number, sens: number): number | undefined {
  const habit = cat.get(circuit.elements[rang]?.piece ?? '')?.habit
  if (habit !== 'y-un' && habit !== 'y-deux') return undefined
  return sens - (tracer(circuit, cat).poses[rang]?.cap ?? 0) + (habit === 'y-un' ? 180 : 0)
}

/** Le cadre de la voie une fois tournée, dans le repère du dessin (y vers le bas). */
export function cadreTourne(circuit: Circuit, cat: Catalogue, largeur: number, rotation: number) {
  const pts = echantillonner(circuit, cat, 30).map((p) => poser(p, { x: 0, y: 0, rotation }))
  const r = largeur / 2
  return {
    minX: Math.min(...pts.map((p) => p.x)) - r,
    maxX: Math.max(...pts.map((p) => p.x)) + r,
    haut: Math.min(...pts.map((p) => p.y)) - r,
    bas: Math.max(...pts.map((p) => p.y)) + r,
  }
}
