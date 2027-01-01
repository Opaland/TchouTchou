/**
 * La voie de garage (issue 84) : des rails posés à la sortie libre d'un aiguillage, qui ne reviennent pas. Faute de
 * butoir dans « Mes rails », elle finit par une rampe qui monte, portée par un pilier ou un tunnel libre : on gare les
 * wagons sur la droite d'avant. Elle ne part que d'un aiguillage au sol, et tient dans la pièce avec le circuit. Rien n'est gardé sur l'appareil, elle se déduit du circuit et de ce qui reste.
 */
import { avancer, avancerPartiel, echantillonner, longueurElement, etage, tracer, type Catalogue, type Circuit, type Element, type Point, type Pose } from './circuit'
import { branches } from './decor'
import { placer, type Piece } from './piece'
import type { Inventaire } from './pieces'

export const AIGUILLAGES = ['aiguillage-gauche', 'aiguillage-droit'] as const
const DROITES = ['droite-longue', 'droite-courte'] as const

export interface VoieDeGarage {
  /** Le rang, dans le circuit, de l'aiguillage d'où elle part. */
  aiguillage: number
  cote: 'gauche' | 'droite'
  /** Les rails à poser, dans l'ordre, depuis l'aiguillage. */
  elements: Element[]
  /** Ce qui tient le bout haut de la rampe. */
  appui: 'pilier' | 'tunnel'
  /** Tout ce qu'elle demande à la caisse, appui compris. */
  besoin: Inventaire
  depart: Pose
  fin: Pose
  /** La voie peinte, de la sortie de l'aiguillage au bout de la rampe. */
  points: Point[]
}

const a = (inv: Inventaire, id: string) => (inv[id] ?? 0) > 0

/** La caisse a-t-elle de quoi faire une voie de garage, circuit mis à part ? */
export function garagePossible(inv: Inventaire): boolean {
  return AIGUILLAGES.some((id) => a(inv, id)) && a(inv, 'rampe') && DROITES.some((id) => a(inv, id)) && (a(inv, 'pilier') || a(inv, 'tunnel'))
}

function peindre(depart: Pose, elements: readonly Element[], cat: Catalogue, pas: number): { points: Point[]; fin: Pose } {
  const points: Point[] = []
  let pose = depart
  elements.forEach((e, i) => {
    const n = Math.max(1, Math.ceil(longueurElement(e, cat) / pas))
    for (let k = 0; k < n; k++) points.push({ ...avancerPartiel(pose, e, cat, k / n), element: i, t: k / n })
    pose = avancer(pose, e, cat)
  })
  points.push({ ...pose, element: elements.length - 1, t: 1 })
  return { points, fin: pose }
}

/** Deux voies dont les axes sont à moins d'un rail l'un de l'autre se touchent, quelle que soit leur hauteur. */
const touche = (p: Point, autres: readonly Point[], largeur: number) => autres.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < largeur)

/**
 * La plus longue voie de garage que ce circuit accepte avec les rails qui restent, ou `null`. Calcul borné : deux
 * longueurs de droite, avec ou sans courbe, par aiguillage. Avec `piece`, le circuit et sa voie y tiennent ensemble,
 * entre les murs et autour des meubles.
 */
export function voieDeGarage(c: Circuit, cat: Catalogue, reste: Inventaire, largeur = 40, piece?: Piece): VoieDeGarage | null {
  const appui = a(reste, 'pilier') ? 'pilier' : a(reste, 'tunnel') ? 'tunnel' : null
  if (!appui || !a(reste, 'rampe') || !DROITES.some((id) => a(reste, id))) return null
  const { poses } = tracer(c, cat)
  const pas = largeur * 0.6
  const voie = echantillonner(c, cat, pas)
  const fourches = branches(c, cat)
  const n = c.elements.length
  for (const [i, el] of c.elements.entries()) {
    const habit = cat.get(el.piece)?.habit
    if (habit !== 'aiguillage-gauche' && habit !== 'aiguillage-droit') continue
    // Plus haut, la voie partirait en l'air, sur des piliers qu'on ne compte pas.
    if (etage(poses[i]!.z, cat) !== 0) continue
    const vers = habit === 'aiguillage-gauche' ? (1 as const) : (-1 as const)
    const depart = avancer(poses[i]!, { piece: 'courbe-grande', sens: vers }, cat)
    const autres = [...voie, ...fourches.filter((p) => p.element !== i)]
    // La sortie libre elle-même doit l'être : une autre voie qui la traverse empêche d'y rien accrocher.
    const loin = voie.filter((p) => ![i, (i + 1) % n, (i + n - 1) % n].includes(p.element))
    if (fourches.some((p) => p.element === i && p.t > 0.5 && touche(p, loin, largeur))) continue
    // Redressée d'abord : le long de la voie, la place se trouve mieux. La plus longue droite d'abord.
    for (const redresse of a(reste, 'courbe-grande') ? [true, false] : [false]) {
      for (const droite of DROITES) {
        if (!a(reste, droite)) continue
        const elements: Element[] = [...(redresse ? [{ piece: 'courbe-grande', sens: -vers as 1 | -1 }] : []), { piece: droite }, { piece: 'rampe', sens: 1 }]
        const { points, fin } = peindre(depart, elements, cat, pas)
        if (points.some((p) => touche(p, autres, largeur))) continue
        if (piece && !placer(c, cat, piece, largeur, undefined, [...fourches.filter((p) => p.element === i), ...points])) continue
        const besoin: Inventaire = { [appui]: 1 }
        for (const e of elements) besoin[e.piece] = (besoin[e.piece] ?? 0) + 1
        return { aiguillage: i, cote: vers === 1 ? 'gauche' : 'droite', elements, appui, besoin, depart, fin, points }
      }
    }
  }
  return null
}
