import { avancer, ORIGINE, type Catalogue, type Circuit, type Element, type Pose } from './circuit'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, type Cotes, type Inventaire } from './pieces'
import { decoder, redresser, signature } from './solveur'
import { TOLERANCE_DEFAUT, valider } from './validation'

/**
 * Tous les circuits à plat qu'un petit jeu de grandes courbes et de droites longues permet : pas un échantillon,
 * tous. Deux circuits identiques une fois tournés ou retournés n'en font qu'un.
 *
 * Le parcours essaie chaque suite de rails et n'abandonne que celles qui ne peuvent plus revenir :
 * trop loin du départ, ou plus assez de courbes pour finir le tour. Un circuit à plat qui ne se croise pas
 * tourne d'un tour exactement ; on le parcourt donc dans le sens où il tourne à gauche, depuis une courbe à gauche.
 */
export function tousLesCircuits(inv: Inventaire, cat: Catalogue, largeur: number): Circuit[] {
  const angle = cat.get('courbe-grande')?.angle ?? 0
  if (angle <= 0) return []
  const G: Element = { piece: 'courbe-grande', sens: 1 }
  const D: Element = { piece: 'courbe-grande', sens: -1 }
  const L: Element = { piece: 'droite-longue' }
  const pas = (e: Element) => {
    const p = avancer(ORIGINE, e, cat)
    return Math.hypot(p.x, p.y)
  }
  const [corde, droite] = [pas(G), pas(L)]
  const jeu = TOLERANCE_DEFAUT.distance + 1
  const trouves = new Map<string, Circuit>()
  const suite: Element[] = []

  const explorer = (pose: Pose, courbes: number, droites: number) => {
    const loin = Math.hypot(pose.x, pose.y)
    if (loin > courbes * corde + droites * droite + jeu) return
    const manque = 360 - pose.cap
    if (Math.abs(manque) > courbes * angle + TOLERANCE_DEFAUT.angle) return
    if (loin <= jeu && Math.abs(manque) <= TOLERANCE_DEFAUT.angle && suite.length > 0) {
      const cle = signature({ id: '', nom: '', elements: suite })
      if (!trouves.has(cle)) {
        const elements = redresser(decoder(cle).elements)
        const circuit: Circuit = { id: cle, nom: '', elements }
        if (valider(circuit, cat, inv, { tol: TOLERANCE_DEFAUT, largeur }).ok) trouves.set(cle, circuit)
      }
      // Revenu au départ : aller plus loin repasserait sur la voie.
      return
    }
    const essayer = (e: Element, c: number, d: number) => {
      suite.push(e)
      explorer(avancer(pose, e, cat), c, d)
      suite.pop()
    }
    if (courbes > 0) {
      essayer(G, courbes - 1, droites)
      essayer(D, courbes - 1, droites)
    }
    if (droites > 0) essayer(L, courbes, droites - 1)
  }
  const courbes = inv['courbe-grande'] ?? 0
  if (courbes > 0) {
    suite.push(G)
    explorer(avancer(ORIGINE, G, cat), courbes - 1, inv['droite-longue'] ?? 0)
  }
  // Du plus petit au plus grand ; à taille égale, toujours dans le même ordre.
  return [...trouves.values()].sort((a, b) => a.elements.length - b.elements.length || (a.id < b.id ? -1 : 1))
}

export interface Planche {
  /** Les rails qu'il faut pour faire tous les circuits de la planche. */
  rails: Inventaire
  cases: Case[]
}

/** Ce que contiennent les coffrets de départ : le petit, puis celui qui a deux droites de plus. */
const JEUX: Inventaire[] = [
  { 'courbe-grande': 12, 'droite-longue': 2 },
  { 'courbe-grande': 12, 'droite-longue': 4 },
]

/** La largeur de voie de référence, comme les cotes : la planche ne dépend pas des mesures saisies. */
const LARGEUR = COTES_DEFAUT.largeur

/**
 * Le type de rails le plus proche des mesures saisies, Ikea ou Brio : c'est le rapport entre la droite et le
 * rayon qui décide quels circuits se ferment. La planche suit le type, pas la mesure : corriger une cote de 5 mm
 * ne fait disparaître aucune étoile.
 */
export function cotesDeReference(cotes: Cotes): Cotes {
  const rapport = (c: Cotes) => c.droiteLongue / c.rayon
  const ecart = (c: Cotes) => Math.abs(rapport(cotes) - rapport(c))
  return ecart(COTES_BRIO) < ecart(COTES_DEFAUT) ? COTES_BRIO : COTES_DEFAUT
}

/** Le nom sous lequel le circuit est gardé. Son numéro n'y est pas : il ne vaut que sur la planche. */
function nommer(c: Circuit): string {
  const formes = c.id.replaceAll('L', '')
  if (c.id === 'DDDDDDDD' || c.id === 'GGGGGGGG') return 'Le petit tour'
  if (formes.includes('G') && formes.includes('D')) return 'Le serpent'
  return c.elements.length === 10 ? 'Le stade' : 'Le galet'
}

export interface Case {
  numero: number
  circuit: Circuit
}

/** Il n'y a que deux types de rails : chacun ne se calcule qu'une fois, pas à chaque retour sur l'écran (issue 469). */
const calculees = new Map<Cotes, Planche[]>()

/** Les planches de la collection, chacune sans les circuits des précédentes ; numérotés à la suite. */
export function planches(cotes: Cotes): Planche[] {
  const reference = cotesDeReference(cotes)
  const deja = calculees.get(reference)
  if (deja) return deja
  const cat = indexer(catalogue(reference))
  const vus = new Set<string>()
  const pages = JEUX.map((rails) => {
    const cases = tousLesCircuits(rails, cat, LARGEUR)
      .filter((c) => !vus.has(c.id))
      .map((c, i) => ({ numero: vus.size + i + 1, circuit: { ...c, nom: nommer(c) } }))
    for (const c of cases) vus.add(c.circuit.id)
    return { rails, cases }
  })
  calculees.set(reference, pages)
  return pages
}
