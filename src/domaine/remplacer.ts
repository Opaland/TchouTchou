import { bilan, blocDe } from './atelier'
import { longueurElement, tracer, type Catalogue, type Circuit, type Element } from './circuit'
import { blocs, degagement, PAIRES, recettes } from './equivalences'
import { DESCEND, MONTE } from './formes'
import type { Inventaire } from './pieces'
import { appuisRequis, aSortir, defautsDeMontage } from './validation'

/**
 * « Remplace ce rail par… » (issue 67) : on part d'une boucle fermée et on la fait grandir. Sur une droite, les façons
 * de faire la même longueur avec d'autres rails, et le pont, qui monte puis redescend sur deux ou trois droites. Rien
 * n'est proposé si la boucle ne reste pas fermée ou si la caisse n'y suffit pas.
 */
export interface Remplacement {
  /** Ce qui distingue une proposition d'une autre. */
  cle: string
  /** Le premier rail enlevé, et combien le sont. */
  debut: number
  combien: number
  /** Ce qu'on pose à leur place. */
  pieces: Element[]
  /** Le circuit entier, une fois l'échange fait. */
  elements: Element[]
  pont: boolean
}

/** Les rails qui partent, dits depuis celui que le plan surligne (`bloc` : son début et sa fin, exclue). */
export function aLaPlaceDe({ debut, combien }: Pick<Remplacement, 'debut' | 'combien'>, [de, a]: readonly [number, number]): string {
  const choisi = a - de > 1 ? `ces ${a - de} rails` : 'ce rail'
  const voisins = (n: number, nom: string) => (n > 1 ? `des ${n} ${nom}s` : n === 1 ? `du ${nom}` : '')
  const autres = [voisins(de - debut, 'précédent'), voisins(debut + combien - a, 'suivant')].filter(Boolean)
  return `à la place de ${choisi}${autres.length > 1 ? `, ${autres.join(' et ')}` : autres.map((v) => ` et ${v}`).join('')}`
}

/** Au-delà, un enfant ne choisit plus. */
export const PROPOSITIONS_MAX = 4
/** Écart de longueur entre une rampe et la droite qu'elle remplace, que les joints absorbent. */
const JEU_RAMPE = 4

export function remplacements(elements: Element[], rang: number, cat: Catalogue, caisse: Inventaire, largeur: number): Remplacement[] {
  const circuit: Circuit = { id: 'atelier', nom: 'atelier', elements }
  const droite = (i: number) => cat.get(elements[i]?.piece ?? '')?.genre === 'droite'
  const tunnels = caisse['tunnel'] ?? 0
  if (!droite(rang) || bilan(elements, cat, largeur, undefined, tunnels).etat !== 'ferme') return []

  const [bloc, finBloc] = blocDe(elements, rang)
  const { poses, fin } = tracer(circuit, cat)
  const auSol = (i: number) => (poses[i]?.z ?? 0) <= 1 && (poses[i + 1]?.z ?? fin.z) <= 1
  const rampe = (i: number) => elements[(i + elements.length) % elements.length]?.piece === 'rampe'
  const place = degagement(elements, cat, largeur)
  const avant = aSortir(circuit, cat, caisse, 0)

  /** La proposition, si la caisse a de quoi et si la boucle reste fermée. */
  const essayer = (debut: number, combien: number, pieces: Element[], pont: boolean): Remplacement | null => {
    const suite: Circuit = { ...circuit, elements: [...elements.slice(0, debut), ...pieces, ...elements.slice(debut + combien)] }
    const besoin = aSortir(suite, cat, caisse, 0)
    // Ce que le circuit prenait déjà ne se reproche pas : on ne compte que ce que l'échange prend en plus.
    if (Object.entries(besoin).some(([id, n]) => n > Math.max(caisse[id] ?? 0, avant[id] ?? 0))) return null
    if ((appuisRequis(suite, cat, caisse, largeur)['tunnel'] ?? 0) > tunnels) return null
    if (bilan(suite.elements, cat, largeur, undefined, tunnels).etat !== 'ferme' || defautsDeMontage(suite, cat, largeur).length > 0) return null
    const cle = `${pont ? 'pont ' : ''}${debut} ${combien} ${pieces.map((e) => e.piece).join('+')}`
    return { cle, debut, combien, pieces, elements: suite.elements, pont }
  }

  const ponts: Remplacement[] = []
  const longueur = cat.get('rampe')?.longueur ?? 0
  const commeRampe = (i: number) => Math.abs(longueurElement(elements[i]!, cat) - longueur) <= JEU_RAMPE
  for (const n of [2, 3]) {
    // La droite touchée est dans le pont, au début si possible.
    for (let debut = rang; debut > rang - n && ponts.length === 0; debut--) {
      const rangs = Array.from({ length: n }, (_, k) => debut + k)
      if (debut < 0 || debut + n > elements.length) continue
      if (!rangs.every((i) => droite(i) && auSol(i) && !cat.get(elements[i]!.piece)?.habit)) continue
      if (!commeRampe(debut) || !commeRampe(debut + n - 1) || rampe(debut - 1) || rampe(debut + n)) continue
      const essai = essayer(debut, n, [MONTE, ...elements.slice(debut + 1, debut + n - 1), DESCEND], true)
      if (essai) ponts.push(essai)
    }
  }

  const sortes = (ids: string[]) => [...ids].sort().join('+')
  const vus = new Set<string>()
  const longueurs: Remplacement[] = []
  // Ce rail seul d'abord (avec son jumeau s'il en a un), puis avec un voisin.
  for (const [debut, apres] of [[bloc, finBloc], [bloc, finBloc + 1], [bloc - 1, finBloc]] as const) {
    if (debut < 0 || apres > elements.length) continue
    const retirees = elements.slice(debut, apres)
    if (!retirees.every((e, i) => cat.get(e.piece)?.genre === 'droite' && auSol(debut + i))) continue
    if (PAIRES.some((p) => retirees.filter((e) => p.includes(e.piece)).length % 2 !== 0)) continue
    const cible = retirees.reduce((s, e) => s + longueurElement(e, cat), 0)
    const deja = sortes(retirees.map((e) => e.piece))
    for (const recette of recettes(blocs(cat), cible, '')) {
      const cle = sortes(recette)
      // Remettre les mêmes rails, ou garder celui qu'on a touché au milieu d'autres, n'est pas un échange.
      if (cle === deja || vus.has(cle) || (apres - debut > finBloc - bloc && recette.some((id) => retirees.some((e) => e.piece === id)))) continue
      // La route d'un passage à niveau ou la branche d'un aiguillage dépasse du rail : il leur faut de la place.
      if (recette.some((id) => cat.get(id)?.habit) && (rampe(debut - 1) || rampe(apres) || !place(rang))) continue
      const essai = essayer(debut, apres - debut, recette.map((piece) => ({ piece })), false)
      if (!essai) continue
      vus.add(cle)
      longueurs.push(essai)
    }
  }
  return [...ponts, ...longueurs].slice(0, PROPOSITIONS_MAX)
}
