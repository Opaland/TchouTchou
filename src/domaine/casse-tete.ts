/**
 * Casse-tête « rails comptés » (issue 70) : un circuit posé à moitié, et pour le finir exactement les rails qui
 * manquent. Les grilles viennent du solveur, donc chacune a au moins une solution ; toute autre façon de refermer
 * la boucle avec ces rails-là compte aussi. Première version à plat : droites et courbes, sans pont ni pièce spéciale.
 */
import { bilan, PALETTE } from './atelier'
import { compter, longueurElement, tracer, type Catalogue, type Element, type Pose } from './circuit'
import type { Inventaire } from './pieces'
import { proposer } from './solveur'
import { TOLERANCE_DEFAUT } from './validation'

/** Le nombre de rails à trouver, à chaque niveau ; le dernier est le bonus. */
export const NIVEAUX_CASSE_TETE = [4, 8, 12]
/** Il en reste au moins autant sur le dessin. */
const DEBUT_MIN = 4
const PLATES = new Set(['droite-longue', 'droite-courte', 'courbe-grande', 'courbe-petite'])

export interface CasseTete {
  /** Les rails déjà posés. */
  debut: Element[]
  /** Les rails à trouver, dans un ordre qui ferme la boucle. */
  solution: Element[]
}

/** Toujours les mêmes tirages : la même caisse donne les mêmes grilles. */
const TIRAGES = [1, 2, 3]

const lettres = (elements: Element[]) => elements.map((e) => `${e.piece}${e.sens ?? ''}`)

/** Parmi les façons de commencer la boucle, celle dont le trou mêle le plus de rails différents. */
function couper(boucle: Element[], trous: number): CasseTete {
  let mieux = boucle
  let varietes = 0
  for (let k = 0; k < boucle.length; k++) {
    const tournee = [...boucle.slice(k), ...boucle.slice(0, k)]
    const n = new Set(lettres(tournee.slice(-trous))).size
    if (n > varietes) [mieux, varietes] = [tournee, n]
  }
  return { debut: mieux.slice(0, -trous), solution: mieux.slice(-trous) }
}

/** Les grilles de chaque niveau que cette caisse permet. */
export function casseTetes(inventaire: Inventaire, cat: Catalogue, largeur: number): CasseTete[][] {
  const caisse = Object.fromEntries(Object.entries(inventaire).filter(([id]) => PLATES.has(id)))
  const chercher = (graine: number, taille?: number) => proposer(caisse, cat, { essais: 1500, largeur, graine, nombre: 6, taille })
  // Les grands circuits sortent rarement tout seuls : on en demande exprès pour le bonus.
  const circuits = [...TIRAGES.flatMap((graine) => chercher(graine)), ...chercher(1, NIVEAUX_CASSE_TETE.at(-1)! + DEBUT_MIN)]
    .map((p) => p.circuit.elements)
    .filter((e) => bilan(e, cat, largeur).etat === 'ferme')
  return NIVEAUX_CASSE_TETE.map((trous) => {
    // Les plus petits circuits d'abord : moins de rails à poser avant de jouer.
    const grilles = circuits
      .filter((e) => e.length >= trous + DEBUT_MIN)
      .sort((a, b) => a.length - b.length)
      .map((e) => couper(e, trous))
    return [...new Map(grilles.map((t) => [lettres([...t.debut, ...t.solution]).join(), t])).values()]
  })
}

/** Ce que l'enfant a encore en main. */
export function railsRestants(t: CasseTete, posees: Element[]): Inventaire {
  const reste = compter({ id: '', nom: '', elements: t.solution })
  for (const e of posees) reste[e.piece] = (reste[e.piece] ?? 0) - 1
  return Object.fromEntries(Object.entries(reste).filter(([, n]) => n > 0))
}

export type EtatCasseTete = 'encore' | 'gagne' | 'touche' | 'ouvert'

/** `gagne` : tous les rails posés et la boucle fermée ; `touche` : deux voies se gênent ; `ouvert` : plus de rail, pas fermé. */
export function etatDuCasseTete(t: CasseTete, posees: Element[], cat: Catalogue, largeur: number): EtatCasseTete {
  const b = bilan([...t.debut, ...posees], cat, largeur).etat
  if (b !== 'ferme' && b !== 'ouvert') return 'touche'
  if (posees.length < t.solution.length) return 'encore'
  return b === 'ferme' ? 'gagne' : 'ouvert'
}

/** Au-delà, la recherche renonce : l'indice demande de retirer le dernier rail. */
const ESSAIS = 60_000

/** Le rail de la solution prévue, tant que l'enfant la suit : il se lit sans rien chercher. */
export function indicePrevu(t: CasseTete, posees: Element[]): Element | null {
  const prevue = lettres(t.solution)
  return lettres(posees).every((x, i) => x === prevue[i]) ? (t.solution[posees.length] ?? null) : null
}

/**
 * Un seul indice : le rail à poser maintenant, ou `retirer` quand ce qui est posé ne mène plus à rien. Tant que
 * l'enfant suit la solution prévue, c'est elle ; sinon on cherche une autre fin avec exactement les rails qui restent.
 */
export function indice(t: CasseTete, posees: Element[], cat: Catalogue, largeur: number): Element | 'retirer' {
  const suivant = indicePrevu(t, posees)
  if (suivant) return suivant
  const reste = railsRestants(t, posees)
  const deja = [...t.debut, ...posees]
  const gestes = PALETTE.filter((g) => (reste[g.element.piece] ?? 0) > 0).map((g) => g.element)
  const vus = new Set<string>()
  const suite: Element[] = []
  let essais = 0
  /** Une fin complète a été refusée parce que des voies se gênaient : la même pose, atteinte autrement, reste à essayer. */
  let gene = 0
  const chercher = (pose: Pose): boolean => {
    if (suite.length + posees.length === t.solution.length) {
      if (bilan([...deja, ...suite], cat, largeur).etat === 'ferme') return true
      gene++
      return false
    }
    if (++essais > ESSAIS) return false
    // Ce qui reste suffit-il à revenir au départ, et à s'y présenter dans le bon sens ?
    let longueur = TOLERANCE_DEFAUT.distance
    let tour = TOLERANCE_DEFAUT.angle
    for (const [id, n] of Object.entries(reste)) {
      longueur += n * longueurElement({ piece: id }, cat)
      const p = cat.get(id)
      if (p?.genre === 'courbe') tour += n * (p.angle ?? 0)
    }
    const cap = ((pose.cap % 360) + 360) % 360
    if (Math.hypot(pose.x, pose.y) > longueur || Math.min(cap, 360 - cap) > tour) return false
    const cle = `${Math.round(pose.x)},${Math.round(pose.y)},${Math.round(cap)},${Object.values(reste).join()}`
    if (vus.has(cle)) return false
    const avant = gene
    for (const e of gestes) {
      if (!reste[e.piece]) continue
      reste[e.piece]!--
      suite.push(e)
      const bon = chercher(tracer({ id: '', nom: '', elements: [e] }, cat, pose).fin)
      if (bon) return true
      suite.pop()
      reste[e.piece]!++
    }
    if (gene === avant) vus.add(cle)
    return false
  }
  return chercher(tracer({ id: '', nom: '', elements: deja }, cat).fin) && suite[0] ? suite[0] : 'retirer'
}
