import { entier, melanger, type Alea } from './alea'
import { avancer, ORIGINE, type Catalogue, type Element, type Pose } from './circuit'
import type { Inventaire } from './pieces'
import { TOLERANCE_DEFAUT } from './validation'

/**
 * Fabrique de formes : chaque famille dessine un circuit qu'un enfant peut
 * nommer. Rien ici n'est jugé : `valider` tranche ensuite, pièce par pièce.
 */

export interface Candidat {
  elements: Element[]
  famille: string
}

export interface Contexte {
  inv: Inventaire
  cat: Catalogue
  /** Longueurs réelles, en millimètres. */
  l: number
  c: number
  r: number
  rampe: number
}

export const G: Element = { piece: 'courbe-grande', sens: 1 }
export const D: Element = { piece: 'courbe-grande', sens: -1 }
export const g: Element = { piece: 'courbe-petite', sens: 1 }
export const d: Element = { piece: 'courbe-petite', sens: -1 }
export const L: Element = { piece: 'droite-longue' }
export const C: Element = { piece: 'droite-courte' }
export const MONTE: Element = { piece: 'rampe', sens: 1 }
export const DESCEND: Element = { piece: 'rampe', sens: -1 }

export function contexte(inv: Inventaire, cat: Catalogue): Contexte {
  return {
    inv,
    cat,
    l: cat.get('droite-longue')?.longueur ?? 0,
    c: cat.get('droite-courte')?.longueur ?? 0,
    r: cat.get('courbe-grande')?.rayon ?? 0,
    rampe: cat.get('rampe')?.longueur ?? 0,
  }
}

const qte = (ctx: Contexte, id: string) => ctx.inv[id] ?? 0
const fois = (e: Element, n: number): Element[] => Array<Element>(Math.max(0, n)).fill(e)

/**
 * Un virage de `pas` × 22,5°. `riche` préfère les petites courbes (plus de
 * pièces posées), sinon les grandes. Le stock est entamé au passage.
 */
function arc(pas: number, sens: 1 | -1, stock: { G: number; g: number }, riche: boolean): Element[] | null {
  const max = Math.min(stock.G, Math.floor(pas / 2))
  const min = Math.max(0, Math.ceil((pas - stock.g) / 2))
  if (min > max) return null
  const grandes = riche ? min : max
  const petites = pas - 2 * grandes
  stock.G -= grandes
  stock.g -= petites
  const avant = Math.floor(petites / 2)
  const [grande, petite] = sens === 1 ? [G, g] : [D, d]
  return [...fois(petite, avant), ...fois(grande, grandes), ...fois(petite, petites - avant)]
}

function longueur(ctx: Contexte, els: Element[]): number {
  let s = 0
  for (const e of els) s += e.piece === 'droite-longue' ? ctx.l : e.piece === 'droite-courte' ? ctx.c : e.piece === 'rampe' ? ctx.rampe : 0
  return s
}

/** Assemble des droites pour approcher une longueur ; `null` si l'écart dépasse 6 mm. */
export function droitesPour(ctx: Contexte, cible: number, maxL = 12, maxC = 12): Element[] | null {
  if (cible < -6) return null
  let meilleur: { nl: number; nc: number; ecart: number } | null = null
  for (let nl = 0; nl <= maxL; nl++) {
    for (let nc = 0; nc <= maxC; nc++) {
      const ecart = Math.abs(nl * ctx.l + nc * ctx.c - cible)
      if (ecart <= 6 && (!meilleur || ecart < meilleur.ecart - 0.01)) meilleur = { nl, nc, ecart }
    }
  }
  if (!meilleur) return null
  return [...fois(L, meilleur.nl), ...fois(C, meilleur.nc)]
}

/** Motif répété : si sa rotation nette vaut 360°/k, le circuit se referme exactement. */
function repeter(motif: Element[], k: number): Element[] {
  const tour: Element[] = []
  for (let i = 0; i < k; i++) tour.push(...motif)
  return tour
}

// ───────────────────────── Polygones à angles droits ─────────────────────────

type Pt = [number, number]

/**
 * Unité de dessin : un tiers de droite longue (72 mm d'origine). Une droite
 * courte en vaut 2, une longue 3, et un quart de tour mange 2,5 unités à
 * chacun de ses deux côtés. Les longueurs réelles sont rééquilibrées ensuite.
 */
const COIN = 5

/** Marge d'arrondi : un écart de 8 mm tout rond ne doit pas dépendre du dernier chiffre d'un calcul. */
const JEU_DE_CALCUL = 1e-6

interface Arete {
  dir: number
  nl: number
  nc: number
  fixe: Element[] | null
}

interface Style {
  /** Coins en petites courbes quand il y en a : davantage de rails employés. */
  riche: boolean
  /** Côtés en droites longues d'abord. */
  longues: boolean
}

/**
 * Transforme un polygone à angles droits en rails : chaque sommet devient un
 * quart de tour, chaque côté une suite de droites. Les côtés opposés sont
 * rééquilibrés avec les longueurs réelles pour que le circuit se referme.
 */
function realiser(sommets: Pt[], ctx: Contexte, style: Style, special?: Map<number, Element[]>): Element[] | null {
  const n = sommets.length
  if (n < 4) return null
  const aretes: Arete[] = []
  for (let i = 0; i < n; i++) {
    const p = sommets[i]!
    const q = sommets[(i + 1) % n]!
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    if ((dx !== 0) === (dy !== 0)) return null
    const s = Math.abs(dx) + Math.abs(dy) - COIN
    if (s < 0 || s === 1) return null
    const dir = dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3
    const fixe = special?.get(i) ?? null
    let nl = s % 2
    if (style.longues) {
      nl = Math.floor(s / 3)
      if ((s - 3 * nl) % 2 !== 0) nl--
    }
    aretes.push({ dir, nl: fixe ? 0 : nl, nc: fixe ? 0 : (s - 3 * nl) / 2, fixe })
  }
  const fixes = [...(special?.values() ?? [])].flat()
  const dispoL = qte(ctx, 'droite-longue') - fixes.filter((e) => e.piece === 'droite-longue').length
  const dispoC = qte(ctx, 'droite-courte') - fixes.filter((e) => e.piece === 'droite-courte').length
  let totalL = aretes.reduce((s, a) => s + a.nl, 0)
  let totalC = aretes.reduce((s, a) => s + a.nc, 0)
  // Deux longues contre trois courtes : on échange jusqu'à tenir dans la caisse. Avec les cotes Brio c'est la
  // même longueur ; avec d'autres (Lillabo : 410 mm contre 438), l'échange se fait sur deux côtés opposés à la
  // fois, pour que le circuit se referme toujours.
  const pareil = Math.abs(2 * ctx.l - 3 * ctx.c) <= 1
  for (let tour = 0; tour < 400 && (totalL > dispoL || totalC > dispoC); tour++) {
    const trop = totalL > dispoL
    const peut = (x: Arete) => !x.fixe && (trop ? x.nl >= 2 : x.nc >= 3)
    const a = aretes.find(peut)
    const b = pareil ? null : aretes.find((x) => a && peut(x) && x.dir === (a.dir + 2) % 4)
    if (!a || (!pareil && !b)) {
      // Pas de paire : un seul côté change, la fermeture plus bas rattrapera l'écart si elle le peut.
      if (!a) return null
    }
    for (const x of b ? [a, b] : [a]) {
      if (trop) { x.nl -= 2; x.nc += 3; totalL -= 2; totalC += 3 } else { x.nc -= 3; x.nl += 2; totalC -= 3; totalL += 2 }
    }
    if (totalL > dispoL && totalC > dispoC) return null
  }
  if (totalL > dispoL || totalC > dispoC) return null

  // Fermeture avec les longueurs réelles, axe par axe.
  const reel = (a: Arete) => (a.fixe ? longueur(ctx, a.fixe) : a.nl * ctx.l + a.nc * ctx.c) + 2 * ctx.r
  const residus: number[] = []
  for (const axe of [0, 1]) {
    let ecart = 0
    for (const a of aretes) if (a.dir % 2 === axe) ecart += (a.dir < 2 ? 1 : -1) * reel(a)
    if (Math.abs(ecart) > 0.5) {
      let mieux: { a: Arete; dl: number; dc: number; reste: number; cout: number } | null = null
      for (const a of aretes) {
        if (a.fixe || a.dir % 2 !== axe) continue
        const signe = a.dir < 2 ? 1 : -1
        for (let dl = -3; dl <= 3; dl++) {
          for (let dc = -3; dc <= 3; dc++) {
            if (a.nl + dl < 0 || a.nc + dc < 0 || totalL + dl > dispoL || totalC + dc > dispoC) continue
            const reste = Math.abs(ecart + signe * (dl * ctx.l + dc * ctx.c))
            const cout = Math.abs(dl) + Math.abs(dc)
            if (!mieux || reste < mieux.reste - 0.01 || (Math.abs(reste - mieux.reste) <= 0.01 && cout < mieux.cout)) mieux = { a, dl, dc, reste, cout }
          }
        }
      }
      if (mieux) {
        mieux.a.nl += mieux.dl
        mieux.a.nc += mieux.dc
        totalL += mieux.dl
        totalC += mieux.dc
        ecart = mieux.reste
      }
    }
    residus.push(ecart)
  }
  // Jusqu'au jeu que `valider` accepte : avec les mesures de départ, un U ou un T
  // se referme à 8 mm près (quatre rayons de 182 mm contre dix tiers de droite longue).
  if (Math.hypot(residus[0] ?? 0, residus[1] ?? 0) > TOLERANCE_DEFAUT.distance + JEU_DE_CALCUL) return null

  // Les coins : petites courbes d'abord si l'on veut employer la caisse.
  let nG = qte(ctx, 'courbe-grande')
  let ng = qte(ctx, 'courbe-petite')
  const coins: number[] = []
  if (style.riche) {
    const quatre = Math.min(n, Math.floor(ng / 4))
    const trois = Math.min(n - quatre, Math.floor((ng - 4 * quatre) / 2))
    coins.push(...Array<number>(quatre).fill(4), ...Array<number>(trois).fill(2), ...Array<number>(n - quatre - trois).fill(0))
  } else {
    const deux = Math.min(n, Math.floor(nG / 2))
    const trois = Math.min(n - deux, nG - 2 * deux, Math.floor(ng / 2))
    coins.push(...Array<number>(deux).fill(0), ...Array<number>(trois).fill(2), ...Array<number>(n - deux - trois).fill(4))
  }
  const elements: Element[] = []
  for (let i = 0; i < n; i++) {
    const a = aretes[i]!
    if (a.fixe) elements.push(...a.fixe)
    else elements.push(...fois(L, a.nl), ...fois(C, a.nc))
    const tourne = ((aretes[(i + 1) % n]!.dir - a.dir + 4) % 4) as number
    if (tourne !== 1 && tourne !== 3) return null
    const petites = coins[i] ?? 0
    const grandes = (4 - petites) / 2
    nG -= grandes
    ng -= petites
    if (nG < 0 || ng < 0) return null
    const [grande, petite] = tourne === 1 ? [G, g] : [D, d]
    elements.push(...fois(petite, petites / 2), ...fois(grande, grandes), ...fois(petite, petites / 2))
  }
  return elements
}

/** Contour d'un assemblage de cases, parcouru en gardant l'intérieur à gauche. */
function contour(cases: string[], lw: number[], lh: number[]): Pt[] | null {
  const plein = (r: number, c: number) => cases[r]?.[c] === '#'
  const suite = new Map<string, Pt>()
  let total = 0
  let pince = false
  let depart: Pt | null = null
  const ajouter = (x1: number, y1: number, x2: number, y2: number) => {
    const cle = `${x1},${y1}`
    if (suite.has(cle)) pince = true
    suite.set(cle, [x2, y2])
    depart ??= [x1, y1]
    total++
  }
  for (let r = 0; r < cases.length; r++) {
    for (let c = 0; c < (cases[r]?.length ?? 0); c++) {
      if (!plein(r, c)) continue
      if (!plein(r - 1, c)) ajouter(c, r, c + 1, r)
      if (!plein(r, c + 1)) ajouter(c + 1, r, c + 1, r + 1)
      if (!plein(r + 1, c)) ajouter(c + 1, r + 1, c, r + 1)
      if (!plein(r, c - 1)) ajouter(c, r + 1, c, r)
    }
  }
  if (pince || !depart) return null
  const X = [0]
  for (const w of lw) X.push(X[X.length - 1]! + w)
  const Y = [0]
  for (const h of lh) Y.push(Y[Y.length - 1]! + h)
  const points: Pt[] = []
  let p: Pt = depart
  for (let i = 0; i < total; i++) {
    points.push(p)
    const q = suite.get(`${p[0]},${p[1]}`)
    if (!q) return null
    p = q
  }
  // Un trou ou deux morceaux laissent des arêtes hors de la boucle.
  if (p[0] !== depart[0] || p[1] !== depart[1]) return null
  if (new Set(points.map((q) => `${q[0]},${q[1]}`)).size !== total) return null
  const m = points.length
  const sommets: Pt[] = []
  for (let i = 0; i < m; i++) {
    const a = points[(i + m - 1) % m]!
    const b = points[i]!
    const c = points[(i + 1) % m]!
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0) sommets.push([X[b[0]] ?? 0, Y[b[1]] ?? 0])
  }
  return sommets
}

/** Une largeur de case : jamais 6, qui laisserait un trou d'une demi-droite. */
function case_(alea: Alea, min: number, max: number): number {
  const v = entier(alea, Math.max(COIN, min), Math.max(COIN, max))
  return v === 6 ? 7 : v
}

interface Grille {
  cases: string[]
  lw: number[]
  lh: number[]
}

type Dessin = (alea: Alea, t: number) => Grille | null

const colonnes = (alea: Alea, n: number, min: number, max: number) => Array.from({ length: n }, () => case_(alea, min, max))

/** Formes qui s'étalent : on ne les agrandit pas autant que celles qui se replient. */
const ETENDUES = new Set(['stade', 'rectangle', 'l', 'u', 't', 'croix', 'h', 'escalier'])
const tailleMax = (famille: string) => (ETENDUES.has(famille) ? 8 : 19)

/** Les formes faites de cases : `t` grossit la forme. */
export const GRILLES: Record<string, Dessin> = {
  stade: (alea, t) => ({ cases: ['#'], lw: [COIN + 2 + t + entier(alea, 0, 1 + Math.floor(t / 2))], lh: [COIN] }),
  rectangle: (alea, t) => ({ cases: ['#'], lw: [case_(alea, 7 + t, 9 + 2 * t)], lh: [case_(alea, 7 + Math.floor(t / 2), 8 + t)] }),
  l: (alea, t) => ({ cases: ['##', '#.'], lw: colonnes(alea, 2, 5, 7 + 2 * t), lh: colonnes(alea, 2, 5, 7 + 2 * t) }),
  u: (alea, t) => ({ cases: ['###', '#.#'], lw: [case_(alea, 5, 5 + t), case_(alea, 5, 7 + t), case_(alea, 5, 5 + t)], lh: colonnes(alea, 2, 5, 7 + 2 * t) }),
  t: (alea, t) => ({ cases: ['.#.', '###'], lw: colonnes(alea, 3, 5, 7 + t), lh: colonnes(alea, 2, 5, 7 + 2 * t) }),
  croix: (alea, t) => ({ cases: ['.#.', '###', '.#.'], lw: colonnes(alea, 3, 5, 6 + 2 * t), lh: colonnes(alea, 3, 5, 6 + 2 * t) }),
  h: (alea, t) => ({ cases: ['#.#', '###', '#.#'], lw: colonnes(alea, 3, 5, 6 + t), lh: colonnes(alea, 3, 5, 6 + 2 * t) }),
  escalier: (alea, t) => {
    const marches = 2 + Math.min(4, Math.floor(t / 2))
    const cases = Array.from({ length: marches }, (_, i) => '.'.repeat(i) + '##' + '.'.repeat(marches - 1 - i))
    return { cases, lw: colonnes(alea, marches + 1, 5, 6 + t), lh: colonnes(alea, marches, 5, 6 + t) }
  },
  zigzag: (alea, t) => {
    // Des barres reliées tantôt à droite, tantôt à gauche : le train fait des allers-retours.
    const barres = 3 + 2 * Math.min(4, Math.floor(t / 4))
    const cases: string[] = []
    for (let i = 0; i < barres; i++) {
      cases.push('###')
      if (i < barres - 1) cases.push(i % 2 === 0 ? '..#' : '#..')
    }
    const ecart = alea() < 0.5 ? 5 : 7
    const hauteur = barres * 5 + (barres - 1) * ecart
    // À peu près aussi large que haut : un zigzag de sept mètres de long ne tient nulle part.
    const milieu = case_(alea, Math.round(hauteur * (0.35 + 0.15 * (t % 4))) - 10, Math.round(hauteur * (0.5 + 0.15 * (t % 4))) - 10)
    return { cases, lw: [5, milieu, 5], lh: cases.map((_, i) => (i % 2 === 0 ? 5 : ecart)) }
  },
  millepattes: (alea, t) => {
    const pattes = 2 + Math.min(6, Math.floor(t / 2))
    const dents = Array.from({ length: 2 * pattes - 1 }, (_, i) => (i % 2 === 0 ? '#' : '.')).join('')
    const patte = case_(alea, 5, 5 + 2 * t)
    const ecart = alea() < 0.5 ? 5 : 7
    return { cases: [dents, '#'.repeat(2 * pattes - 1), dents], lw: dents.split('').map((x) => (x === '#' ? 5 : ecart)), lh: [patte, alea() < 0.5 ? 5 : 7, patte] }
  },
  colimacon: (alea, t) => {
    // Un couloir qui s'enroule : deux voies côte à côte jusqu'au cœur.
    const n = 5 + 2 * Math.min(4, Math.floor(t / 3))
    const grille = Array.from({ length: n }, () => Array<string>(n).fill('.'))
    let [r, c, dr, dc] = [0, 0, 0, 1]
    grille[0]![0] = '#'
    for (let pas = 0; pas < n * n; pas++) {
      const libre = (rr: number, cc: number) => rr >= 0 && rr < n && cc >= 0 && cc < n && grille[rr]![cc] === '.'
      const devant = libre(r + dr, c + dc) && !(grille[r + 2 * dr]?.[c + 2 * dc] === '#')
      if (!devant) {
        ;[dr, dc] = [dc, -dr]
        if (!libre(r + dr, c + dc) || grille[r + 2 * dr]?.[c + 2 * dc] === '#') break
      }
      r += dr
      c += dc
      grille[r]![c] = '#'
    }
    const cote = [5, 7, 8][t % 3]!
    return { cases: grille.map((ligne) => ligne.join('')), lw: Array<number>(n).fill(cote), lh: Array<number>(n).fill(alea() < 0.6 ? 5 : 7) }
  },
  surprise: (alea, t) => {
    // Des cases posées au hasard, toujours deux par deux autour du centre.
    const demi = 1 + Math.min(4, Math.floor(t / 2))
    const n = 2 * demi + 1
    const grille = Array.from({ length: n }, () => Array<string>(n).fill('.'))
    grille[demi]![demi] = '#'
    const voulu = 2 + 2 * t
    for (let essai = 0, poses = 0; essai < 400 && poses < voulu; essai++) {
      const r = entier(alea, 0, n - 1)
      const c = entier(alea, 0, n - 1)
      if (grille[r]![c] === '#') continue
      const voisin = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => grille[r + a!]?.[c + b!] === '#')
      if (!voisin) continue
      grille[r]![c] = '#'
      grille[n - 1 - r]![n - 1 - c] = '#'
      poses++
    }
    return { cases: grille.map((ligne) => ligne.join('')), lw: colonnes(alea, n, 5, 5 + Math.floor(t / 3)), lh: colonnes(alea, n, 5, 5 + Math.floor(t / 3)) }
  },
}

// ───────────────────────── Formes à ponts ─────────────────────────

/** Un pont dont la pièce du milieu enjambe la voie : aucun pilier ne tombe dessus. */
function pontCentre(ctx: Contexte, cible: number, tunnel = false): Element[] | null {
  let mieux: { nl: number; nc: number; ecart: number } | null = null
  for (let nl = 0; nl <= 8; nl++) {
    for (let nc = 0; nc <= 8; nc++) {
      // Sans tunnel, un nombre impair de pièces : celle du milieu enjambe la voie. Avec un tunnel, la jonction
      // du milieu repose sur lui, pile au-dessus de la voie : il faut alors deux moitiés pareilles.
      if (tunnel ? nl % 2 !== 0 || nc % 2 !== 0 : (nl + nc) % 2 === 0) continue
      const ecart = Math.abs(nl * ctx.l + nc * ctx.c - cible)
      if (ecart <= 6 && (!mieux || ecart < mieux.ecart - 0.01 || (Math.abs(ecart - mieux.ecart) <= 0.01 && nl + nc < mieux.nl + mieux.nc))) mieux = { nl, nc, ecart }
    }
  }
  if (!mieux) return null
  const cote = [...fois(C, Math.floor(mieux.nc / 2)), ...fois(L, Math.floor(mieux.nl / 2))]
  if (tunnel) return [MONTE, ...cote, ...[...cote].reverse(), DESCEND]
  const centre = mieux.nl % 2 === 1 ? L : C
  return [MONTE, ...cote, centre, ...[...cote].reverse(), DESCEND]
}

/**
 * Une chaîne de boucles : à chaque nœud, une voie passe sur l'autre par un
 * pont. Deux boucles font un huit, trois un double huit.
 */
function chaine(ctx: Contexte, boucles: number, cote: Element[], riche: boolean, alea: Alea): Element[] | null {
  const a = longueur(ctx, cote)
  const traversee = 2 * ctx.r + 2 * a
  const stock = { G: qte(ctx, 'courbe-grande'), g: qte(ctx, 'courbe-petite') }
  const quart = (sens: 1 | -1) => arc(4, sens, stock, riche)
  // Un pilier plein d'abord ; s'il n'y a pas de pont qui tombe juste, un tunnel par croisement.
  const dessus = pontCentre(ctx, traversee - 2 * ctx.rampe) ?? (qte(ctx, 'tunnel') >= boucles - 1 ? pontCentre(ctx, traversee - 2 * ctx.rampe, true) : null)
  const dessous = droitesPour(ctx, traversee)
  if (!dessus || !dessous) return null
  const sens = (j: number): 1 | -1 => (j % 2 === 1 ? -1 : 1)
  const tour = (s: 1 | -1) => [quart(s), cote, quart(s), cote, quart(s)]
  const morceaux: Array<Element[] | null> = []
  // À l'aller, le train prend tous les ponts ; au retour, il passe dessous.
  const enHaut = alea() < 0.5
  for (let j = 1; j < boucles; j++) {
    morceaux.push(enHaut || j % 2 === 1 ? dessus : dessous)
    if (j < boucles - 1) morceaux.push(quart(sens(j)))
  }
  morceaux.push(...tour((boucles - 1) % 2 === 0 ? 1 : -1))
  for (let j = boucles - 1; j >= 1; j--) {
    morceaux.push(enHaut || j % 2 === 1 ? dessous : dessus)
    if (j > 1) morceaux.push(quart(sens(j - 1)))
  }
  morceaux.push(...tour(1))
  if (morceaux.some((m) => m === null)) return null
  return morceaux.flatMap((m) => m ?? [])
}

/**
 * Le huit des boîtes Ikea : deux boucles de trois quarts de tour, et deux
 * diagonales qui se croisent au milieu. L'une monte et redescend, posée sur le
 * tunnel ; l'autre passe dedans. Les `bras` allongent une boucle sans rien
 * changer au croisement : ils vont par deux, l'un défait l'autre.
 */
function huitCroise(ctx: Contexte, brasA: Element[], brasB: Element[], riche: boolean): Element[] | null {
  if (qte(ctx, 'tunnel') < 1) return null
  const stock = { G: qte(ctx, 'courbe-grande'), g: qte(ctx, 'courbe-petite') }
  const boucle = (sens: 1 | -1, bras: Element[]) => {
    const [x, y, z] = [arc(2, sens, stock, riche), arc(8, sens, stock, riche), arc(2, sens, stock, riche)]
    return x && y && z ? [...x, ...bras, ...y, ...bras, ...z] : null
  }
  const dessous = droitesPour(ctx, 2 * ctx.r)
  // Le sommet du pont tombe au croisement, sur le tunnel : une jonction juste là, autant de voie de chaque côté.
  const demi = droitesPour(ctx, ctx.r - ctx.rampe)
  const gauche = boucle(1, brasA)
  const droite = boucle(-1, brasB)
  if (!dessous || !demi || !gauche || !droite) return null
  return [...dessous, ...gauche, MONTE, ...demi, ...[...demi].reverse(), DESCEND, ...droite]
}

/** Un rectangle dont un coin fait une boucle : la voie repasse sur elle-même par un pont. */
function boucle(ctx: Contexte, avant: Element[], apres: Element[], hauteur: Element[], riche: boolean): Element[] | null {
  const stock = { G: qte(ctx, 'courbe-grande'), g: qte(ctx, 'courbe-petite') }
  const quart = (sens: 1 | -1) => arc(4, sens, stock, riche)
  const petit = [C, ...apres]
  const montee = droitesPour(ctx, longueur(ctx, petit) + longueur(ctx, hauteur) + 2 * ctx.r)
  const haut = droitesPour(ctx, longueur(ctx, avant) + 2 * ctx.rampe + ctx.l - ctx.c - 2 * ctx.r)
  const morceaux = [avant, [MONTE, L, DESCEND], apres, quart(-1), petit, quart(-1), petit, quart(-1), montee, quart(1), haut, quart(1), hauteur, quart(1)]
  if (morceaux.some((m) => m === null)) return null
  return morceaux.flatMap((m) => m ?? [])
}

/** Pas entre deux tours de l'escargot : une longue et deux courtes, pour que les piliers tombent entre les voies. */
const PAS_ESCARGOT = 7

/**
 * L'escargot : la voie s'enroule vers le cœur, puis ressort tout droit par un
 * long pont qui enjambe chaque tour.
 */
function escargot(ctx: Contexte, tours: number, q: number, avant: number, marge: number, style: Style): Element[] | null {
  const p = PAS_ESCARGOT
  const k = tours
  if (qte(ctx, 'rampe') < 2 || qte(ctx, 'pilier') < 3 * k - 1) return null
  const w = 2 * k * p + 7 + avant
  const h = 2 * k * q + marge
  const sommets: Pt[] = [[k * p, k * q]]
  for (let j = 0; j <= k; j++) {
    sommets.push([w - j * p, j === 0 ? k * q : (j - 1) * q], [w - j * p, h - j * q], [j * p, h - j * q])
    if (j < k) sommets.push([j * p, j * q])
  }
  if (avant === 1) return null
  const pont: Element[] = [...fois(C, avant % 2 === 0 ? avant / 2 : (avant - 3) / 2), ...fois(L, avant % 2 === 0 ? 0 : 1), MONTE, L]
  for (let j = 1; j < k; j++) pont.push(C, C, L)
  pont.push(DESCEND)
  return realiser(sommets, ctx, style, new Map([[0, pont]]))
}

/** Remplace une suite de droites par un pont quand les rampes s'y prêtent. */
function ponter(elements: Element[], ctx: Contexte, alea: Alea): Element[] | null {
  const n = elements.length
  const debuts: number[] = []
  const commeRampe = (e: Element) => {
    const piece = ctx.cat.get(e.piece)
    return piece?.genre === 'droite' && Math.abs((piece.longueur ?? 0) - ctx.rampe) <= 4
  }
  for (let i = 0; i < n; i++) if (commeRampe(elements[i]!)) debuts.push(i)
  for (const i of melanger(alea, debuts)) {
    for (let fin = i + 1; fin < Math.min(n, i + 4); fin++) {
      const milieu = elements.slice(i + 1, fin)
      if (!milieu.every((e) => ctx.cat.get(e.piece)?.genre === 'droite')) break
      if (commeRampe(elements[fin]!)) return [...elements.slice(0, i), MONTE, ...milieu, DESCEND, ...elements.slice(fin + 1)]
    }
  }
  return null
}

// ───────────────────────── Formes rondes ─────────────────────────

/** Décompose un nombre de pas de 22,5° en courbes disponibles. */
function courbes(pas: number, sens: 1 | -1, grandes: number, petites: number, alea: Alea): Element[] | null {
  const maxGrandes = Math.min(grandes, Math.floor(pas / 2))
  const minGrandes = Math.max(0, Math.ceil((pas - petites) / 2))
  if (minGrandes > maxGrandes) return null
  const n = entier(alea, minGrandes, maxGrandes)
  return [...fois(sens === 1 ? G : D, n), ...fois(sens === 1 ? g : d, pas - 2 * n)]
}

/** Un motif tiré au hasard et répété 2 ou 4 fois : des galets et des serpents. */
function auHasard(ctx: Contexte, alea: Alea): Element[] | null {
  const k = alea() < 0.3 ? 4 : 2
  const cible = 16 / k
  const grandes = Math.floor(qte(ctx, 'courbe-grande') / k)
  const petites = Math.floor(qte(ctx, 'courbe-petite') / k)
  const longues = Math.floor(qte(ctx, 'droite-longue') / k)
  const courtes = Math.floor(qte(ctx, 'droite-courte') / k)
  const contre = alea() < 0.45 ? 2 * entier(alea, 1, 2) : 0
  const aDroite = contre > 0 ? courbes(contre, -1, grandes, petites, alea) : []
  if (!aDroite) return null
  const gUtil = aDroite.filter((e) => e.piece === 'courbe-grande').length
  const aGauche = courbes(cible + contre, 1, grandes - gUtil, petites - (aDroite.length - gUtil), alea)
  if (!aGauche) return null
  const droites = [...fois(L, entier(alea, 0, Math.min(longues, 4))), ...fois(C, entier(alea, 0, Math.min(courtes, 4)))]
  return repeter(melanger(alea, [...aGauche, ...aDroite, ...droites]), k)
}

/** Le haricot : un ovale dont un côté rentre vers l'intérieur. */
function haricot(ctx: Contexte, bout: Element[], creux: Element[], riche: boolean): Element[] | null {
  const stock = { G: qte(ctx, 'courbe-grande'), g: qte(ctx, 'courbe-petite') }
  const morceaux = [arc(8, 1, stock, riche), bout, arc(2, 1, stock, riche), creux, arc(4, -1, stock, riche), creux, arc(2, 1, stock, riche), bout, arc(8, 1, stock, riche)]
  if (morceaux.some((m) => m === null)) return null
  const debut = morceaux.flatMap((m) => m ?? [])
  let pose: Pose = ORIGINE
  for (const e of debut) pose = avancer(pose, e, ctx.cat)
  if (Math.abs(pose.y) > 3 || pose.x > 0) return null
  const fin = droitesPour(ctx, -pose.x)
  return fin ? [...debut, ...fin] : null
}

const DROITES: Element[][] = [[], [C], [L], [C, C], [L, C], [L, L], [L, C, C], [L, L, C], [L, L, L], [L, L, C, C], [L, L, L, L]]

/** Toutes les formes que la caisse peut tenter, dans un ordre tiré par la graine. */
export function engendrer(ctx: Contexte, alea: Alea, essais: number, maxRails: number, place?: { largeur: number; profondeur: number; voie: number }): Candidat[] {
  const sortie: Candidat[] = []
  const ajouter = (famille: string, elements: Element[] | null) => {
    if (elements && elements.length >= 4 && elements.length <= maxRails) sortie.push({ famille, elements })
  }
  const rampes = qte(ctx, 'rampe')
  const pasParTour = qte(ctx, 'courbe-grande') * 2 + qte(ctx, 'courbe-petite')
  if (pasParTour < 16) return sortie
  const style = (): Style => ({ riche: alea() < 0.5, longues: alea() < 0.5 })
  const droites = (max: number) => DROITES[entier(alea, 0, Math.min(max, DROITES.length - 1))]!

  // Les ronds.
  for (const riche of [false, true]) {
    const stock = { G: qte(ctx, 'courbe-grande'), g: qte(ctx, 'courbe-petite') }
    ajouter('cercle', arc(16, 1, stock, riche))
  }
  for (let i = 0; i < 8; i++) {
    const s1 = droites(5)
    const s2 = droites(5)
    const stock = { G: qte(ctx, 'courbe-grande'), g: qte(ctx, 'courbe-petite') }
    const deux = arc(2, 1, stock, false)
    if (deux && s1.length + s2.length > 0) {
      ajouter('diamant', repeter(i % 2 === 0 ? [...deux, ...s1] : [...deux, ...s1, ...deux, ...s2], i % 2 === 0 ? 8 : 4))
    }
  }
  for (const [famille, k, gauche, droite] of [['trefle', 4, 12, 8], ['trefle', 4, 10, 6], ['fleur', 8, 6, 4], ['fleur', 8, 5, 3], ['fleur', 8, 4, 2], ['etoile', 4, 8, 4], ['etoile', 4, 6, 2]] as const) {
    for (let i = 0; i < 4; i++) {
      const riche = i % 2 === 1
      const stock = { G: Math.floor(qte(ctx, 'courbe-grande') / k), g: Math.floor(qte(ctx, 'courbe-petite') / k) }
      const a = arc(gauche, 1, stock, riche)
      const b = arc(droite, -1, stock, riche)
      if (a && b) ajouter(famille, repeter([...a, ...(i < 2 ? [] : droites(3)), ...b, ...(i < 2 ? [] : droites(3))], k))
    }
  }
  for (let i = 0; i < 10; i++) ajouter('haricot', haricot(ctx, droites(i), DROITES[1 + (i % 5)]!, alea() < 0.3))

  // Les formes à angles droits, de la plus petite à la plus grande.
  for (const [famille, dessin] of Object.entries(GRILLES)) {
    for (let t = 0; t <= tailleMax(famille); t++) {
      const grille = dessin(alea, t)
      const sommets = grille ? contour(grille.cases, grille.lw, grille.lh) : null
      if (!sommets) continue
      ajouter(famille, realiser(sommets, ctx, style()))
      if (t >= 4) ajouter(famille, realiser(sommets, ctx, { riche: true, longues: false }))
    }
  }

  // Une place est indiquée : on la remplit d'allers-retours, dans un sens puis dans l'autre.
  if (place && ctx.l > 0) {
    const unite = ctx.l / 3
    const cotes = [Math.floor((place.largeur - place.voie) / unite), Math.floor((place.profondeur - place.voie) / unite)]
    for (const [large, haut] of [cotes, [...cotes].reverse()] as number[][]) {
      for (const ecart of [5, 7]) {
        for (let barres = 3; barres * 5 + (barres - 1) * ecart <= haut! && large! >= 15; barres += 2) {
          const cases: string[] = []
          for (let i = 0; i < barres; i++) {
            cases.push('###')
            if (i < barres - 1) cases.push(i % 2 === 0 ? '..#' : '#..')
          }
          const milieu = large! - 10 === 6 ? 5 : large! - 10
          const sommets = contour(cases, [5, milieu, 5], cases.map((_, i) => (i % 2 === 0 ? 5 : ecart)))
          if (sommets) for (const riche of [true, false]) ajouter('zigzag', realiser(sommets, ctx, { riche, longues: false }))
        }
        for (let pattes = 2; (2 * pattes - 1) * 5 + (pattes - 1) * (ecart - 5) <= large! && haut! >= 15; pattes++) {
          const dents = Array.from({ length: 2 * pattes - 1 }, (_, i) => (i % 2 === 0 ? '#' : '.')).join('')
          const reste = haut! - 5
          const patte = Math.floor(reste / 2) === 6 ? 5 : Math.floor(reste / 2)
          const sommets = contour([dents, '#'.repeat(2 * pattes - 1), dents], dents.split('').map((x) => (x === '#' ? 5 : ecart)), [patte, 5, patte])
          if (sommets) for (const riche of [true, false]) ajouter('millepattes', realiser(sommets, ctx, { riche, longues: false }))
        }
      }
    }
  }

  // Les ponts.
  if (rampes >= 2) {
    for (const cote of [[C], [C, C], [L, C], [L, L], [C, C, C, C], [L, L, C]]) {
      for (let boucles = 2; boucles <= Math.min(7, 1 + Math.floor(rampes / 2)); boucles++) {
        ajouter(['huit', 'huit', 'doublehuit', 'triplehuit', 'chenille'][Math.min(boucles - 1, 4)]!, chaine(ctx, boucles, cote, alea() < 0.3, alea))
      }
    }
    // Peu de variantes : elles se ressemblent toutes, et le lot n'en garde qu'une.
    for (const [brasA, brasB] of [[[], []], [[L], [L]], [[L], []], [[L, L], [L, L]]] as Element[][][]) {
      ajouter('papillon', huitCroise(ctx, brasA!, brasB!, false) ?? huitCroise(ctx, brasA!, brasB!, true))
    }
    for (let i = 0; i < 12; i++) ajouter('boucle', boucle(ctx, droites(3 + i), droites(i % 4), droites(1 + (i % 9)), alea() < 0.3))
    for (let tours = 1; tours <= 7; tours++) {
      for (let i = 0; i < 4; i++) {
        ajouter('escargot', escargot(ctx, tours, alea() < 0.5 ? 5 : 7, [0, 2, 3, 4, 5, 7, 9][entier(alea, 0, 2 + i)]!, case_(alea, 5, 7 + 4 * i), i < 2 ? style() : { riche: true, longues: false }))
      }
    }
    const plats = sortie.filter((c) => c.famille === 'stade' || c.famille === 'rectangle' || c.famille === 'l')
    for (const c of melanger(alea, plats).slice(0, 12)) ajouter('pont', ponter(c.elements, ctx, alea))
    // Une petite caisse n'a pas quatre droites longues pour en changer deux en pont : on dessine
    // le stade directement, un côté à plat, l'autre en bosse. Les deux côtés ont la même longueur
    // quand la rampe vaut une droite longue.
    if (Math.abs(ctx.rampe - ctx.l) <= 4) {
      for (const milieu of [[], [C], [L], [C, C]]) {
        const stock = { G: qte(ctx, 'courbe-grande'), g: qte(ctx, 'courbe-petite') }
        const [aller, retour] = [arc(8, 1, stock, false), arc(8, 1, stock, false)]
        if (aller && retour) ajouter('pont', [...aller, L, ...milieu, L, ...retour, MONTE, ...milieu, DESCEND])
      }
    }
  }

  // Les trouvailles du hasard : c'est d'elles que vivent les petites caisses.
  for (let i = 0; i < essais; i++) {
    const tour = auHasard(ctx, alea)
    ajouter('hasard', tour)
    if (tour && rampes >= 2 && i % 3 === 0) ajouter('pont', ponter(tour, ctx, alea))
  }
  return sortie
}

/** Un contour un peu plus grand que la place y tient parfois : les vraies longueurs l'arrondissent, et il peut se poser en biais. */
const JEU_DU_CADRE = 80

/**
 * Les formes à angles droits, dessinées `tours` fois au lieu d'une, sans celles qui débordent à l'évidence de la place.
 * C'est elles qui remplissent une pièce : `engendrer` n'en tire qu'une par taille, et tout un tirage peut la manquer.
 */
export function* fouiller(ctx: Contexte, alea: Alea, tours: number, place: { largeur: number; profondeur: number; voie: number }): Generator<Candidat> {
  const unite = ctx.l / 3
  const petit = Math.min(place.largeur, place.profondeur) + JEU_DU_CADRE - place.voie
  const grand = Math.max(place.largeur, place.profondeur) + JEU_DU_CADRE - place.voie
  const vus = new Set<string>()
  for (let tour = 0; tour < tours; tour++) {
    for (const [famille, dessin] of Object.entries(GRILLES)) {
      for (let t = 0; t <= tailleMax(famille); t++) {
        const grille = dessin(alea, t)
        const style = { riche: alea() < 0.5, longues: alea() < 0.5 }
        if (!grille) continue
        const [a, b] = [grille.lw, grille.lh].map((cotes) => cotes.reduce((s, x) => s + x, 0) * unite) as [number, number]
        if (Math.min(a, b) > petit || Math.max(a, b) > grand) continue
        const cle = JSON.stringify([grille, style])
        if (vus.has(cle)) continue
        vus.add(cle)
        const sommets = contour(grille.cases, grille.lw, grille.lh)
        const elements = sommets && realiser(sommets, ctx, style)
        if (elements) yield { famille, elements }
      }
    }
  }
}
