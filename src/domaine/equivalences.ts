import { echantillonner, longueurElement, tracer, type Catalogue, type Element } from './circuit'
import type { Inventaire } from './pieces'

/**
 * Les pièces de la maison dans les idées de circuits. La fabrique de formes ne
 * dessine qu'avec la droite longue et la droite courte ; ici, on remplace après
 * coup une de ces droites par des pièces qui font la même longueur à elles
 * toutes : deux très petites droites pour une courte, un passage à niveau pour
 * une courte… Rien n'est jugé ici : `valider` vérifie ensuite que la boucle se
 * referme toujours.
 */

/**
 * Écart toléré entre une droite et ce qui la remplace, en millimètres : la droite courte
 * Ikea fait 146 mm, une petite droite et une très petite 150. Les joints des rails en
 * bois en absorbent autant ; la fermeture du circuit, 8 mm au plus, se vérifie après.
 */
export const JEU_LONGUEUR = 5
/** Une droite n'est jamais remplacée par plus de quatre morceaux. */
const MORCEAUX_MAX = 4

const LONGUE = 'droite-longue'
const COURTE = 'droite-courte'
const TROUS = 'droite-54-trous'
const TENONS = 'droite-54-tenons'

/**
 * Les pièces qui ne se posent qu'à deux, dans cet ordre, boutons vers l'avant : les mini-droites (deux creux puis
 * deux boutons), et les Y, bouts larges l'un contre l'autre (les deux boutons de l'un dans les deux creux de l'autre).
 */
export const PAIRES: Array<[string, string]> = [
  [TROUS, TENONS],
  ['aiguillage-y-boutons', 'aiguillage-y'],
]

/** Des pièces qui se posent toujours ensemble, dans cet ordre. */
interface Bloc {
  pieces: string[]
  longueur: number
}

/**
 * Les morceaux dont on peut faire une droite. Les deux mini-droites (deux trous,
 * deux tenons) ne forment qu'un seul bloc : le moteur ne sait pas ce qu'est un
 * tenon, et l'une sans l'autre empêcherait la boucle de s'emboîter.
 */
export function blocs(cat: Catalogue): Bloc[] {
  const liste: Bloc[] = []
  for (const p of cat.values()) {
    if (p.genre !== 'droite' || !p.voie || PAIRES.flat().includes(p.id)) continue
    liste.push({ pieces: [p.id], longueur: p.longueur ?? 0 })
  }
  for (const paire of PAIRES) {
    const [a, b] = paire.map((id) => cat.get(id))
    if (a?.voie && b?.voie) liste.push({ pieces: [...paire], longueur: (a.longueur ?? 0) + (b.longueur ?? 0) })
  }
  return liste.filter((b) => b.longueur > 0)
}

/** Toutes les façons de faire `cible` millimètres avec des blocs, les plus simples d'abord. */
export function recettes(liste: Bloc[], cible: number, propre: string, jeu = JEU_LONGUEUR): string[][] {
  const trouvees: Bloc[][] = []
  const chercher = (depuis: number, reste: number, pris: Bloc[]) => {
    if (Math.abs(reste) <= jeu && pris.length > 0) trouvees.push([...pris])
    if (pris.length >= MORCEAUX_MAX || reste < -jeu) return
    for (let i = depuis; i < liste.length; i++) {
      const b = liste[i]!
      if (b.longueur > reste + jeu) continue
      pris.push(b)
      chercher(i, reste - b.longueur, pris)
      pris.pop()
    }
  }
  chercher(0, cible, [])
  const morceaux = (r: Bloc[]) => r.reduce((s, b) => s + b.pieces.length, 0)
  return trouvees
    .sort((a, b) => morceaux(a) - morceaux(b))
    .map((r) => r.flatMap((b) => b.pieces))
    .filter((r) => !(r.length === 1 && r[0] === propre))
}

/**
 * Les droites qui servent avec ces cotes : les deux ordinaires, et celles qui entrent dans une façon de les remplacer.
 * Avec une caisse, seulement les façons qu'elle peut monter : un passage à niveau sans de quoi le compléter ne sert pas.
 */
export function employables(cat: Catalogue, inv?: Inventaire): Set<string> {
  const liste = blocs(cat)
  const montable = (r: string[]) => !inv || [...compte(r)].every(([id, n]) => (inv[id] ?? 0) >= n)
  return new Set([LONGUE, COURTE, ...[LONGUE, COURTE].flatMap((id) => recettes(liste, cat.get(id)?.longueur ?? 0, id).filter(montable).flat())])
}

function compte(ids: string[]): Map<string, number> {
  const n = new Map<string, number>()
  for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1)
  return n
}

/**
 * La caisse telle que la fabrique de formes la voit : aux droites longues et
 * courtes s'ajoutent celles qu'on peut composer avec les autres pièces. C'est
 * une estimation ; `habilleur` fait ensuite le compte exact, circuit par circuit.
 */
export function virtuelle(inv: Inventaire, cat: Catalogue): Inventaire {
  const l = cat.get(LONGUE)?.longueur ?? 0
  const c = cat.get(COURTE)?.longueur ?? 0
  const pareil = (a: number, b: number) => Math.abs(a - b) <= JEU_LONGUEUR
  let entieres = 0
  let moitiesDeCourte = 0
  let moitiesDeLongue = 0
  for (const b of blocs(cat)) {
    if (b.pieces[0] === LONGUE || b.pieces[0] === COURTE) continue
    const n = Math.min(...b.pieces.map((id) => inv[id] ?? 0))
    if (n <= 0) continue
    if (pareil(b.longueur, c)) entieres += n
    else if (pareil(2 * b.longueur, c)) moitiesDeCourte += n
    else if (pareil(2 * b.longueur, l)) moitiesDeLongue += n
  }
  if (entieres + moitiesDeCourte + moitiesDeLongue === 0) return inv
  return {
    ...inv,
    [COURTE]: (inv[COURTE] ?? 0) + entieres + Math.floor(moitiesDeCourte / 2),
    [LONGUE]: (inv[LONGUE] ?? 0) + Math.floor(moitiesDeLongue / 2),
  }
}

/**
 * Prépare l'habillage pour une caisse : la fonction rendue reçoit un circuit fait
 * de droites longues et courtes, et rend le même circuit avec les pièces que la
 * caisse contient vraiment, ou `null` si elle n'y suffit pas.
 *
 * - Une droite qui manque est remplacée par des pièces de même longueur.
 * - Chaque pièce qui amuse (passage à niveau, rail à clochette, petit pont à
 *   arcs, aiguillage pris tout droit) est posée une fois, si elle tombe juste.
 * - Une pièce demandée (« Je veux… ») prend la place d'autant de droites qu'il faut.
 * - En haut d'un pont et contre une rampe, rien ne change : pas de joint en
 *   l'air sans pilier, pas de passage à niveau perché.
 */
export function habilleur(inv: Inventaire, cat: Catalogue, voulu: Record<string, number> = {}): (elements: Element[], degage?: (i: number) => boolean) => Element[] | null {
  const liste = blocs(cat)
  const autres = new Set(liste.flatMap((b) => b.pieces).filter((id) => id !== LONGUE && id !== COURTE))
  // Sans pièce nouvelle dans la caisse, il n'y a rien à faire : les circuits restent ceux d'avant.
  if (![...autres].some((id) => (inv[id] ?? 0) > 0)) return (elements) => elements
  const facons: Record<string, string[][]> = {
    [LONGUE]: recettes(liste, cat.get(LONGUE)?.longueur ?? 0, LONGUE),
    [COURTE]: recettes(liste, cat.get(COURTE)?.longueur ?? 0, COURTE),
  }
  const amusantes = [...cat.values()].filter((p) => p.habit && p.voie && (inv[p.id] ?? 0) > 0).map((p) => p.id)
  const depasse = (recette: string[]) => recette.some((id) => cat.get(id)?.habit !== undefined)

  return (elements, degage = () => true) => {
    const n = elements.length
    const stock = new Map<string, number>()
    const dispo = (id: string) => stock.get(id) ?? inv[id] ?? 0
    const prendre = (id: string, q = 1) => stock.set(id, dispo(id) - q)
    const suffit = (recette: string[]) => [...compte(recette)].every(([id, q]) => dispo(id) >= q)

    // Ce qui est en hauteur : entre la rampe qui monte et celle qui descend.
    const enHaut: boolean[] = Array<boolean>(n).fill(false)
    const depart = elements.findIndex((e) => e.piece === 'rampe' && (e.sens ?? 1) === 1)
    if (depart >= 0) {
      let haut = false
      for (let k = 0; k < n; k++) {
        const i = (depart + k) % n
        const e = elements[i]!
        if (e.piece === 'rampe') haut = (e.sens ?? 1) === 1
        else enHaut[i] = haut
      }
    }
    const contreUneRampe = (i: number) => elements[(i + 1) % n]?.piece === 'rampe' || elements[(i + n - 1) % n]?.piece === 'rampe'

    const sortie: Element[][] = elements.map((e) => [e])
    const droites = elements.map((e, i) => (e.piece === LONGUE || e.piece === COURTE ? i : -1)).filter((i) => i >= 0)
    // 1. Les vraies droites d'abord là où rien d'autre ne va : en haut du pont.
    const enAttente: number[] = []
    for (const i of droites.filter((j) => enHaut[j])) {
      if (dispo(elements[i]!.piece) < 1) return null
      prendre(elements[i]!.piece)
    }
    // 2. Puis au sol, tant qu'il en reste.
    for (const i of droites.filter((j) => !enHaut[j])) {
      const id = elements[i]!.piece
      if (dispo(id) >= 1) prendre(id)
      else enAttente.push(i)
    }
    const posees = (id: string) => sortie.reduce((s, groupe) => s + groupe.filter((e) => e.piece === id).length, 0)
    // 3. Les droites qui manquent sont composées avec ce qui reste.
    const habilles = new Set<number>()
    for (const i of enAttente) {
      // Une pièce qui dépasse du rail (route du passage à niveau, branche d'aiguillage) ne va que là où il y a de la place.
      // Mesurer cette place coûte cher : on ne la demande que pour une façon qui dépasse et que la caisse permet.
      const large = () => !enHaut[i] && !contreUneRampe(i) && degage(i)
      // Avec une demande, la façon qui en pose le plus passe d'abord ; sans demande, l'ordre ne change pas.
      const utiles = (r: string[]) => Object.entries(voulu).reduce((s, [id, q]) => s + Math.max(0, Math.min(r.filter((x) => x === id).length, q - posees(id))), 0)
      const recette = (facons[elements[i]!.piece] ?? []).filter((r) => suffit(r) && (!depasse(r) || large())).sort((a, b) => utiles(b) - utiles(a))[0]
      if (!recette) return null
      for (const id of recette) prendre(id)
      sortie[i] = recette.map((piece) => ({ piece }))
      habilles.add(i)
    }
    // 4. Les pièces demandées, autant de fois qu'il faut, tant qu'une droite peut leur céder la place.
    // Une droite demandée elle aussi ne cède pas sa place sous le nombre voulu.
    const indispensable = (id: string) => (voulu[id] ?? 0) > 0 && posees(id) <= voulu[id]!
    for (const [id, combien] of Object.entries(voulu)) {
      for (const i of droites) {
        if (posees(id) >= combien) break
        const propre = elements[i]!.piece
        if (enHaut[i] || habilles.has(i) || propre === id || indispensable(propre)) continue
        const large = () => !contreUneRampe(i) && degage(i)
        prendre(propre, -1)
        const fois = (r: string[]) => r.filter((x) => x === id).length
        // La façon qui en pose le plus à la fois.
        const recette = (facons[propre] ?? []).filter((r) => r.includes(id) && suffit(r) && (!depasse(r) || large())).sort((a, b) => fois(b) - fois(a))[0]
        if (!recette) {
          prendre(propre)
          continue
        }
        for (const piece of recette) prendre(piece)
        sortie[i] = recette.map((piece) => ({ piece }))
        habilles.add(i)
      }
    }
    // 5. Une fois chacune, les pièces qui amusent, à bonne distance les unes des autres.
    // La place autour de la droite coûte cher à mesurer : on ne la demande qu'au moment d'essayer.
    const libres = droites.filter((i) => !enHaut[i] && !contreUneRampe(i))
    amusantes.forEach((amusante, rang) => {
      if (dispo(amusante) < 1 || sortie.some((groupe) => groupe.some((e) => e.piece === amusante))) return
      const debut = Math.floor((libres.length * rang) / amusantes.length)
      const tour = [...libres.slice(debut), ...libres.slice(0, debut)].filter((i) => !habilles.has(i))
      const voisine = (i: number) => habilles.has((i + 1) % n) || habilles.has((i + n - 1) % n)
      for (const i of [...tour.filter((j) => !voisine(j)), ...tour.filter(voisine)]) {
        const propre = elements[i]!.piece
        if (indispensable(propre)) continue
        // La droite qu'on enlève retourne dans la caisse : la recette peut s'en resservir.
        prendre(propre, -1)
        const recette = (facons[propre] ?? []).find((r) => r.includes(amusante) && suffit(r))
        if (!recette || !degage(i)) {
          prendre(propre)
          continue
        }
        for (const id of recette) prendre(id)
        sortie[i] = recette.map((piece) => ({ piece }))
        habilles.add(i)
        return
      }
    })
    return habilles.size === 0 ? elements : sortie.flat()
  }
}

/** Place à garder de chaque côté d'une pièce qui dépasse du rail : la demi-route d'un passage à niveau (la moitié de la pièce, et son débord), et un doigt. */
const DEBORD = 90
/** Longueur de voie, avant et après la pièce, qu'on ne lui reproche pas d'avoir pour voisine. */
const SUITE = 300

/**
 * Dit, pour une droite du circuit, si rien d'autre ne passe près d'elle : ni une
 * voie voisine, ni un pont au-dessus. C'est là seulement qu'on pose un passage à
 * niveau ou un aiguillage, dont la route ou la branche dépasse du rail.
 */
export function degagement(elements: Element[], cat: Catalogue, largeur: number, boucle = true): (i: number) => boolean {
  let points: Array<{ x: number; y: number; element: number; t: number; chemin: number }> | null = null
  let debuts: number[] = []
  let tour = 0
  const seuil = (DEBORD + largeur / 2) ** 2
  const preparer = () => {
    debuts = []
    tour = 0
    for (const e of elements) {
      debuts.push(tour)
      tour += longueurElement(e, cat)
    }
    return echantillonner({ id: '', nom: '', elements }, cat, 24).map((p) => ({ x: p.x, y: p.y, element: p.element, t: p.t, chemin: debuts[p.element]! + p.t * longueurElement(elements[p.element]!, cat) }))
  }
  return (i) => {
    points ??= preparer()
    const debut = debuts[i] ?? 0
    const fin = debut + longueurElement(elements[i]!, cat)
    // Ce qui suit ou précède de près le long de la voie n'est pas un voisin gênant : c'est la même voie qui continue.
    const loin = (chemin: number) => {
      // Une voie encore ouverte ne se suit pas d'un bout à l'autre : ses deux bouts peuvent être voisins sur le tapis.
      const avant = boucle ? (((debut - chemin) % tour) + tour) % tour : Math.abs(debut - chemin)
      const apres = boucle ? (((chemin - fin) % tour) + tour) % tour : Math.abs(chemin - fin)
      return Math.min(avant, apres) > SUITE && (chemin < debut || chemin > fin)
    }
    // La pièce d'un bout à l'autre : ses points, et le début de la suivante, qui est sa fin.
    const suivante = (i + 1) % elements.length
    const siens: Array<{ x: number; y: number }> = points.filter((p) => p.element === i || (p.element === suivante && p.t === 0 && (boucle || suivante !== 0)))
    if (!boucle && suivante === 0) siens.push(tracer({ id: '', nom: '', elements }, cat).fin)
    // La distance d'abord : presque tous les points sont hors de portée, et suivre la voie jusqu'à eux coûte plus cher.
    return points.every((q) => siens.every((p) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 >= seuil) || !loin(q.chemin))
  }
}
