import { avancer, ORIGINE, type Catalogue, type Circuit, type Element, type Pose } from './circuit'
import type { Inventaire } from './pieces'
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
  circuits: Circuit[]
}

/** Ce que contiennent les coffrets de départ : le petit, puis celui qui a deux droites de plus. */
const JEUX: Inventaire[] = [
  { 'courbe-grande': 12, 'droite-longue': 2 },
  { 'courbe-grande': 12, 'droite-longue': 4 },
]

/** Les planches de la collection, chacune sans les circuits des précédentes ; numérotés à la suite. */
export function planches(cat: Catalogue, largeur: number): Planche[] {
  const vus = new Set<string>()
  return JEUX.map((rails) => {
    const circuits = tousLesCircuits(rails, cat, largeur)
      .filter((c) => !vus.has(c.id))
      .map((c, i) => ({ ...c, nom: `Circuit n° ${vus.size + i + 1}` }))
    for (const c of circuits) vus.add(c.id)
    return { rails, circuits }
  })
}
