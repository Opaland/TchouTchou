/**
 * Le plan imprimé et ses numéros (lot 79) : chaque pièce porte le numéro de son étape dans le guide de montage, assez
 * gros pour se lire, sans que deux numéros se recouvrent ni qu'un numéro désigne un autre rail que le sien.
 */
import { avancerPartiel, dejaPoses, longueurElement, milieu, tracer, type Catalogue, type Circuit } from './circuit'
import { cadreImage, morceaux, type Morceau, type Poses } from './coloriage'
import type { Boite } from './contours'
import { branches } from './decor'
import type { Inventaire } from './pieces'
import { appuisPoses, type Appui } from './validation'

export interface Etape {
  n: number
  rang: number
  /** Un appui du pont : il se pose avant le rail de ce rang. */
  appui: boolean
}

/** Les étapes du guide, dans l'ordre, avec les mêmes numéros : les appuis du pont comptent, un Y où l'on repasse non. */
export function etapesDeMontage(c: Circuit, cat: Catalogue, inv: Inventaire): Etape[] {
  const deja = dejaPoses(c.elements)
  const avecAppui = new Set(appuisPoses(c, cat, inv).map((s) => s.rang - 1))
  const etapes: Etape[] = []
  // Le compte de `compterPas`, tenu d'un rail au suivant : le redemander à chaque rail relisait tout le circuit à chaque fois.
  let n = 1
  c.elements.forEach((_, rang) => {
    const appui = avecAppui.has(rang)
    if (deja.has(rang)) {
      if (appui) n++
      return
    }
    if (appui) etapes.push({ n: n++, rang, appui: true })
    etapes.push({ n: n++, rang, appui: false })
  })
  return etapes
}

/** Un numéro à sa place sur la feuille, dans l'unité du plan (le millimètre au sol) ; `l` et `h` : son cadre. */
export interface Numero extends Etape {
  x: number
  y: number
  l: number
  h: number
  /** Le numéro n'est pas sur sa pièce : un trait le relie à ce point, qui est sur elle. */
  rappel?: { x: number; y: number }
}

export interface PlanNumerote {
  morceaux: Morceau[]
  numeros: Numero[]
  piliers: Array<{ x: number; y: number; etages?: number }>
  /** Le cadre du dessin, au plus près du circuit et de ses numéros : la feuille l'agrandit autant que sa place le permet, tout ensemble. */
  boite: Boite
  /** Combien de millimètres au sol fait un millimètre sur la feuille. */
  echelle: number
  /** L'épaisseur des traits et la hauteur des chiffres, dans l'unité du plan. */
  trait: number
  corps: number
  /** La largeur dessinée de la voie, dans l'unité du plan. */
  voie: number
  /** Les numéros se lisent et aucun n'en recouvre un autre. */
  lisible: boolean
}

/** Sur la feuille, en millimètres : la voie la plus fine, les chiffres voulus (près de 9 points) et les plus petits (5 points). */
export const VOIE_MIN = 2.4
export const CORPS = 3.1
const CORPS_MIN = 1.75
/** Le blanc autour du circuit, pour les numéros posés à côté, et la bande du bas où va l'échelle. */
const BORD = 5
export const BANDE = 7
/** Le blanc laissé autour du dessin une fois ses numéros placés, et la largeur qu'il faut à l'échelle et à ses mots. */
const MARGE = 1.5
const LARGEUR_MIN = 60
/** Une voie grossie davantage toucherait sa voisine. */
const GROSSI_MAX = 1.6

const RAD = Math.PI / 180
/** Un point du plan, là où la feuille le montre : y vers le bas, le plan tourné de `sens`. */
export function surFeuille(x: number, y: number, sens: number) {
  const [c, s] = [Math.cos(sens * RAD), Math.sin(sens * RAD)]
  return { x: x * c + y * s, y: x * s - y * c }
}
interface Point {
  x: number
  y: number
}
type Cadre = Pick<Numero, 'x' | 'y' | 'l' | 'h'>
const touche = (a: Cadre, b: Cadre) => Math.abs(a.x - b.x) < (a.l + b.l) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2

/** Le trait de `a` à `b` passe-t-il dans ce cadre ? */
function traverse(a: Point, b: Point, c: Cadre): boolean {
  let [de, vers] = [0, 1]
  for (const [p, d, milieu, demi] of [[a.x, b.x - a.x, c.x, c.l / 2], [a.y, b.y - a.y, c.y, c.h / 2]] as const) {
    if (d === 0) {
      if (Math.abs(p - milieu) >= demi) return false
      continue
    }
    const [t1, t2] = [(milieu - demi - p) / d, (milieu + demi - p) / d]
    de = Math.max(de, Math.min(t1, t2))
    vers = Math.min(vers, Math.max(t1, t2))
  }
  return de < vers
}

interface Axe extends Point {
  rang: number
}
/** La maille qui range les points des axes : on n'en relit que ceux d'à côté. */
const MAILLE = 100
const maille = (i: number, j: number) => i * 10_000 + j

/** Des numéros ou des traits déjà posés, rangés par carreaux : on ne compare une place qu'à ceux d'à côté. */
class Casier<T> {
  private readonly carreaux = new Map<number, T[]>()
  constructor(private readonly cote: number) {}
  private parcourir({ x, y, l, h }: Cadre, voir: (cle: number) => boolean): boolean {
    for (let i = Math.floor((x - l / 2) / this.cote); i <= Math.floor((x + l / 2) / this.cote); i++)
      for (let j = Math.floor((y - h / 2) / this.cote); j <= Math.floor((y + h / 2) / this.cote); j++) if (voir(maille(i, j))) return true
    return false
  }
  ranger(cadre: Cadre, chose: T) {
    this.parcourir(cadre, (cle) => {
      const la = this.carreaux.get(cle)
      if (la) la.push(chose)
      else this.carreaux.set(cle, [chose])
      return false
    })
  }
  /** L'un de ceux qui sont dans ces carreaux répond-il oui ? */
  un(cadre: Cadre, test: (chose: T) => boolean): boolean {
    return this.parcourir(cadre, (cle) => this.carreaux.get(cle)?.some(test) ?? false)
  }
}
const autour = (a: Point, b: Point): Cadre => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, l: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) })

interface Axes {
  /** Y a-t-il dans ce cadre l'axe d'un rail pour lequel `oui` ? */
  un(cadre: Cadre, oui?: (rang: number) => boolean): boolean
  /** Combien de points d'axes pour lesquels `oui` dans ce cadre, et de combien de rails. */
  compte(cadre: Cadre, oui?: (rang: number) => boolean): { points: number; rails: number }
}
const tous = () => true

/** L'axe de chaque rail sur la feuille, un point tous les `pas`. Un Y repris par un croisement garde ses deux voies ; la voie qui s'écarte d'un aiguillage compte aussi. */
function axesDesRails(c: Circuit, cat: Catalogue, sens: number, pas: number): Axes {
  const { poses } = tracer(c, cat)
  const deja = dejaPoses(c.elements)
  const milieux = c.elements.map((el, i) => milieu(poses[i]!, el, cat))
  /** Au second passage sur un Y, le rail est celui du premier : la même pièce, au même endroit. */
  const premier = (rang: number) => {
    if (!deja.has(rang)) return rang
    const loin = (i: number) => Math.hypot(milieux[i]!.x - milieux[rang]!.x, milieux[i]!.y - milieux[rang]!.y)
    return c.elements.reduce((m, el, i) => (deja.has(i) || el.piece !== c.elements[rang]!.piece || (m !== rang && loin(i) >= loin(m)) ? m : i), rang)
  }
  const mailles = new Map<number, Axe[]>()
  const ranger = (rang: number, x: number, y: number) => {
    const p = { rang, ...surFeuille(x, y, sens) }
    const cle = maille(Math.floor(p.x / MAILLE), Math.floor(p.y / MAILLE))
    const la = mailles.get(cle)
    if (la) la.push(p)
    else mailles.set(cle, [p])
  }
  c.elements.forEach((el, i) => {
    const rang = premier(i)
    const n = Math.max(1, Math.ceil(longueurElement(el, cat) / pas))
    for (let k = 0; k <= n; k++) {
      const p = avancerPartiel(poses[i]!, el, cat, k / n)
      ranger(rang, p.x, p.y)
    }
  })
  for (const p of branches(c, cat)) ranger(p.element, p.x, p.y)
  // Un rail déjà compté dans ce cadre porte le numéro du tour : pas de liste à refaire des centaines de milliers de fois.
  const vus = new Int32Array(c.elements.length)
  let tour = 0
  /** Passe chaque point du cadre à `voir`, qui dit s'il faut s'arrêter. */
  const parcourir = ({ x, y, l, h }: Cadre, voir: (rang: number) => boolean): boolean => {
    for (let i = Math.floor((x - l / 2) / MAILLE); i <= Math.floor((x + l / 2) / MAILLE); i++)
      for (let j = Math.floor((y - h / 2) / MAILLE); j <= Math.floor((y + h / 2) / MAILLE); j++) {
        const la = mailles.get(maille(i, j))
        if (la) for (const p of la) if (Math.abs(p.x - x) < l / 2 && Math.abs(p.y - y) < h / 2 && voir(p.rang)) return true
      }
    return false
  }
  return {
    un: (cadre, oui = tous) => parcourir(cadre, oui),
    compte: (cadre, oui = tous) => {
      let [points, rails] = [0, 0]
      tour++
      parcourir(cadre, (rang) => {
        if (!oui(rang)) return false
        points++
        if (vus[rang] !== tour) {
          vus[rang] = tour
          rails++
        }
        return false
      })
      return { points, rails }
    },
  }
}

/** Un numéro mal placé à ce point ne se lit pas : il désignerait un autre rail, ou en cacherait un autre. */
const INTERDIT = 1000
/** Ce que coûte de sortir un numéro de sa pièce : il n'en sort que s'il y serait vraiment mal. */
const SORTIR = 8
const TOURS = 16

function placer(etapes: Etape[], axes: Axes, c: Circuit, cat: Catalogue, appuis: Appui[], voie: number, corps: number, sens: number, cadre: Boite, pas: number): { numeros: Numero[]; serres: number; sortis: number } {
  const { poses } = tracer(c, cat)
  const places: Numero[] = []
  let [serres, sortis] = [0, 0]
  const n = c.elements.length
  const h = corps * 1.3
  const fin = voie / 4
  const dejaMis = new Casier<Numero>(h * 2)
  const traits = new Casier<[Point, Point]>(h * 2)
  const longTunnel = cat.get('tunnel')?.longueur ?? 100
  const tunnels = appuis.filter((s) => s.par === 'tunnel').map((s) => ({ ...surFeuille(s.x, s.y, sens), l: longTunnel, h: longTunnel }))
  const poserUn = (e: Etape, dessus: Point[], ancres: Point[]) => {
    const l = Math.max(h, corps * (0.62 * String(e.n).length + 0.45))
    const autre = (rang: number) => e.appui || rang !== e.rang
    /** Ni le sien, ni celui d'avant ou d'après. */
    const etranger = (rang: number) => {
      const d = Math.abs(rang - e.rang)
      return e.appui ? true : d > 1 && d !== n - 1
    }
    /** Hors du cadre, sur un autre numéro ou sur son trait de rappel. */
    const pris = (ici: Cadre) =>
      ici.x - l / 2 < cadre.minX || ici.x + l / 2 > cadre.maxX || ici.y - h / 2 < cadre.minY || ici.y + h / 2 > cadre.maxY || dejaMis.un(ici, (o) => touche(o, ici)) || traits.un(ici, ([a, b]) => traverse(a, b, ici))
    let mieux: Numero | null = null
    let prixMieux = Infinity
    const essayer = (ici: Numero, prix: number) => {
      if (prix >= prixMieux) return
      prixMieux = prix
      mieux = ici
    }
    dessus.forEach((p, i) => {
      const ici = { ...e, ...p, l, h }
      let prix = i * 0.25 + (pris(ici) ? INTERDIT : 0)
      // Déborder un peu sur le rail d'avant ou d'après ne trompe pas ; couvrir l'axe d'un autre, si.
      if (axes.un({ ...p, l: l + pas, h: h + pas }, etranger)) prix += INTERDIT
      prix += (axes.compte(ici, autre).points * pas * 12) / l
      prix += 2 * axes.compte({ ...p, l: l + voie * 0.7, h: h + voie * 0.7 }, etranger).rails
      // Un tunnel dépasse de sous le pont : un peu plus loin, le numéro du rail le laisse voir.
      if (tunnels.some((s) => touche(s, ici))) prix += 3
      essayer(ici, prix)
    })
    if (prixMieux > SORTIR)
      for (const but of ancres)
        for (let r = (l + h) / 4 + voie / 2, k = 0; k < 9; k++, r += h * 0.7)
          for (let t = 0; t < TOURS; t++) {
            const [dx, dy] = [Math.cos((t / TOURS) * 2 * Math.PI), Math.sin((t / TOURS) * 2 * Math.PI)]
            let prix = SORTIR + k + (t % (TOURS / 4) === 0 ? 0 : 0.2)
            if (prix >= prixMieux) continue
            const ici: Numero = { ...e, x: but.x + dx * r, y: but.y + dy * r, l, h, rappel: but }
            if (pris(ici) || axes.un({ ...ici, l: l + pas, h: h + pas })) prix += INTERDIT
            if (prix >= prixMieux) continue
            prix += 2.5 * axes.compte({ ...ici, l: l + voie, h: h + voie }).rails
            // Le trait ne passe ni sur un numéro ni, s'il le peut, sur un autre rail.
            for (let d = voie * 0.6; d < r && prix < prixMieux; d += fin) prix += 1.5 * axes.compte({ x: but.x + dx * d, y: but.y + dy * d, l: fin, h: fin }, autre).rails
            if (prix >= prixMieux) continue
            if (dejaMis.un(autour(but, ici), (o) => traverse(but, ici, o))) prix += INTERDIT
            essayer(ici, prix)
          }
    if (prixMieux >= INTERDIT) serres++
    const pose = mieux as Numero | null
    if (!pose) return
    places.push(pose)
    dejaMis.ranger(pose, pose)
    if (!pose.rappel) return
    if (!e.appui) sortis++
    traits.ranger(autour(pose.rappel, pose), [pose.rappel, pose])
  }
  // Les rails d'abord, chacun sur sa pièce ; les appuis ensuite, dans le blanc qui reste.
  for (const e of etapes) {
    if (e.appui) continue
    const dessus = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82].map((t) => {
      const p = t === 0.5 ? milieu(poses[e.rang]!, c.elements[e.rang]!, cat) : avancerPartiel(poses[e.rang]!, c.elements[e.rang]!, cat, t)
      return surFeuille(p.x, p.y, sens)
    })
    poserUn(e, dessus, [dessus[0]!, dessus[3]!, dessus[4]!])
  }
  for (const e of etapes) {
    if (!e.appui) continue
    const s = appuis.find((a) => a.rang === e.rang + 1)!
    // Un tunnel se voit de part et d'autre du pont : le trait y mène, et non sur le rail qu'il porte.
    const ecart = s.par === 'tunnel' ? (voie / 2 + longTunnel / 2) / 2 : 0
    const [ax, ay] = [Math.cos(s.axe * RAD) * ecart, Math.sin(s.axe * RAD) * ecart]
    poserUn(e, [], (ecart ? [1, -1] : [0]).map((cote) => surFeuille(s.x + ax * cote, s.y + ay * cote, sens)))
  }
  return { numeros: places.sort((a, b) => a.n - b.n), serres, sortis }
}

/** Le cadre ramené au plus près de ce qui est dessiné : le blanc de trop rapetissait le plan sur la feuille. Il ne sort jamais de `place`, et garde la bande du bas. */
function serrer(place: Boite, dessin: Boite, numeros: readonly Numero[], k: number): Boite {
  const cotes = (cote: (n: Numero, sens: 1 | -1) => number, sens: 1 | -1) => numeros.map((n) => cote(n, sens))
  const [enX, enY] = [(n: Numero, s: 1 | -1) => n.x + (s * n.l) / 2, (n: Numero, s: 1 | -1) => n.y + (s * n.h) / 2]
  const marge = MARGE * k
  let minX = Math.min(dessin.minX, ...cotes(enX, -1)) - marge
  let maxX = Math.max(dessin.maxX, ...cotes(enX, 1)) + marge
  const manque = (LARGEUR_MIN * k - (maxX - minX)) / 2
  if (manque > 0) [minX, maxX] = [minX - manque, maxX + manque]
  return {
    minX: Math.max(place.minX, minX),
    maxX: Math.min(place.maxX, maxX),
    minY: Math.max(place.minY, Math.min(dessin.minY, ...cotes(enY, -1)) - marge),
    maxY: Math.min(place.maxY, Math.max(dessin.maxY, ...cotes(enY, 1)) + marge + BANDE * k),
  }
}

/** Le plan et ses numéros pour une place de `place` millimètres sur la feuille. `numeros` faux : le plan seul. */
export function planNumerote(c: Circuit, cat: Catalogue, inv: Inventaire, largeur: number, poses: Poses & { piliers?: readonly { x: number; y: number; etages?: number }[] }, sens: number, place: { largeur: number; hauteur: number }, numeros = true): PlanNumerote {
  const [lDispo, hDispo] = [place.largeur - 2 * BORD, place.hauteur - 2 * BORD - BANDE]
  const echelleDe = (m: Morceau[]) => {
    const { boite } = cadreImage(m)
    // `cadreImage` compte deux centimètres de blanc : ils sont déjà dans le bord.
    return { b: { minX: boite.minX + 20, maxX: boite.maxX - 20, minY: boite.minY + 20, maxY: boite.maxY - 20 }, k: Math.max((boite.maxX - boite.minX - 40) / lDispo, (boite.maxY - boite.minY - 40) / hDispo) }
  }
  const brut = echelleDe(morceaux(c, cat, largeur, poses, sens))
  const voie = Math.min(Math.max(largeur, VOIE_MIN * brut.k), largeur * GROSSI_MAX)
  const tous = voie > largeur ? morceaux(c, cat, voie, poses, sens) : morceaux(c, cat, largeur, poses, sens)
  const { b, k } = voie > largeur ? echelleDe(tous) : brut
  const milieuX = (b.minX + b.maxX) / 2
  const haut = (b.minY + b.maxY) / 2 - (hDispo / 2 + BORD) * k
  const boite = { minX: milieuX - (place.largeur / 2) * k, maxX: milieuX + (place.largeur / 2) * k, minY: haut, maxY: haut + place.hauteur * k }
  const base = { morceaux: tous, boite, echelle: k, trait: 0.25 * k, voie, piliers: (poses.piliers ?? []).map((p) => ({ ...surFeuille(p.x, p.y, sens), etages: p.etages })) }
  if (!numeros) return { ...base, boite: serrer(boite, b, [], k), numeros: [], corps: 0, lisible: false }
  const etapes = etapesDeMontage(c, cat, inv)
  // À trois au moins par hauteur de chiffre.
  const pas = Math.max(6, 0.5 * k)
  const axes = axesDesRails(c, cat, sens, pas)
  const appuis = appuisPoses(c, cat, inv)
  // La bande du bas est à l'échelle.
  const cadre = { ...boite, maxY: boite.maxY - BANDE * k }
  // Le plus gros corps où rien ne se gêne et où presque chaque numéro tient sur sa pièce ; à défaut, le meilleur essai.
  let mieux: (ReturnType<typeof placer> & { corps: number }) | null = null
  for (let corps = CORPS; corps >= CORPS_MIN; ) {
    const essai = placer(etapes, axes, c, cat, appuis, voie, corps * k, sens, cadre, pas)
    if (!mieux || essai.serres < mieux.serres || (essai.serres === mieux.serres && essai.sortis < mieux.sortis)) mieux = { ...essai, corps: corps * k }
    if (essai.serres === 0 && essai.sortis <= etapes.length * 0.04) break
    // Très loin du compte, on va droit au plus petit.
    corps = corps > CORPS_MIN && essai.serres > etapes.length * 0.15 ? CORPS_MIN : corps * 0.92
  }
  return { ...base, boite: serrer(boite, b, mieux!.numeros, k), numeros: mieux!.numeros, corps: mieux!.corps, lisible: mieux!.serres === 0 }
}

/** Une longueur ronde pour la barre d'échelle : entre un sixième et un tiers de la feuille à peu près, en millimètres au sol. */
export function barreEchelle(echelle: number, placeMm: number): number {
  const max = echelle * placeMm * 0.34
  return [2000, 1000, 500, 200, 100, 50].find((l) => l <= max) ?? 50
}

/** Trop grand pour la feuille qui porte aussi la liste : sa voie y serait plus fine que ça, il a droit à sa propre feuille. En millimètres. */
export const VOIE_LISIBLE = 2.3
export const tropFin = (plan: Pick<PlanNumerote, 'echelle'>, largeur: number): boolean => largeur / plan.echelle < VOIE_LISIBLE
