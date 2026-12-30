/**
 * Le plan imprimé et ses numéros (lot 79) : chaque pièce porte le numéro de son étape dans le guide de montage, assez
 * gros pour se lire, sans que deux numéros se recouvrent.
 */
import { avancerPartiel, dejaPoses, milieu, tracer, type Catalogue, type Circuit } from './circuit'
import { cadreImage, morceaux, type Morceau, type Poses } from './coloriage'
import type { Boite } from './contours'
import { compterPas } from './montage'
import type { Inventaire } from './pieces'
import { appuisPoses } from './validation'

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
  c.elements.forEach((_, rang) => {
    if (deja.has(rang)) return
    if (avecAppui.has(rang)) etapes.push({ n: compterPas(c, cat, inv, rang, false).numero, rang, appui: true })
    etapes.push({ n: compterPas(c, cat, inv, rang, avecAppui.has(rang)).numero, rang, appui: false })
  })
  return etapes
}

/** Un numéro à sa place sur la feuille, dans l'unité du plan (le millimètre au sol) ; `l` et `h` : son cadre. */
export interface Numero extends Etape {
  x: number
  y: number
  l: number
  h: number
}

export interface PlanNumerote {
  morceaux: Morceau[]
  numeros: Numero[]
  piliers: Array<{ x: number; y: number }>
  /** Le cadre du dessin : ses proportions sont exactement celles de la place offerte. */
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

/** Sur la feuille, en millimètres : la voie la plus fine, les chiffres voulus (7 points et demi) et les plus petits (5 points). */
export const VOIE_MIN = 2.4
export const CORPS = 2.65
const CORPS_MIN = 1.75
/** Le blanc autour du circuit, pour les numéros posés à côté, et la bande du bas où va l'échelle. */
const BORD = 5
export const BANDE = 7
/** Une voie grossie davantage toucherait sa voisine. */
const GROSSI_MAX = 1.6

const RAD = Math.PI / 180
/** Un point du plan, là où la feuille le montre : y vers le bas, le plan tourné de `sens`. */
function surFeuille(x: number, y: number, sens: number) {
  const [c, s] = [Math.cos(sens * RAD), Math.sin(sens * RAD)]
  return { x: x * c + y * s, y: x * s - y * c }
}
const touche = (a: { x: number; y: number; l: number; h: number }, b: { x: number; y: number; l: number; h: number }) => Math.abs(a.x - b.x) < (a.l + b.l) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2

interface Axe {
  rang: number
  x: number
  y: number
}
/** L'axe de chaque rail, en quelques points, rangés de gauche à droite : un numéro ne se pose pas sur le rail d'un autre. */
function axesDesRails(c: Circuit, cat: Catalogue, sens: number): Axe[] {
  const { poses } = tracer(c, cat)
  const deja = dejaPoses(c.elements)
  return c.elements
    .flatMap((el, rang) => (deja.has(rang) ? [] : [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => {
      const p = avancerPartiel(poses[rang]!, el, cat, t)
      return { rang, ...surFeuille(p.x, p.y, sens) }
    })))
    .sort((a, b) => a.x - b.x)
}
/** Les rails dont l'axe passe à moins de `r` de ce point. */
function railsPres(axes: Axe[], x: number, y: number, r: number): Set<number> {
  let [bas, haut] = [0, axes.length]
  while (bas < haut) {
    const m = (bas + haut) >> 1
    if (axes[m]!.x < x - r) bas = m + 1
    else haut = m
  }
  const pres = new Set<number>()
  for (let i = bas; i < axes.length && axes[i]!.x <= x + r; i++) if (Math.hypot(axes[i]!.x - x, axes[i]!.y - y) < r) pres.add(axes[i]!.rang)
  return pres
}

function placer(etapes: Etape[], axes: Axe[], c: Circuit, cat: Catalogue, inv: Inventaire, voie: number, corps: number, sens: number): { numeros: Numero[]; serres: number } {
  const { poses } = tracer(c, cat)
  const appuis = appuisPoses(c, cat, inv)
  const places: Numero[] = []
  let serres = 0
  const n = c.elements.length
  for (const e of etapes) {
    const el = c.elements[e.rang]!
    const h = corps * 1.3
    const l = Math.max(h, corps * (0.62 * String(e.n).length + 0.45))
    const cote = (l + h) / 4 + voie / 2
    const candidats: Array<{ x: number; y: number; prix: number }> = []
    const ajouter = (p: { x: number; y: number; cap: number }, decalage: number, prix: number) => {
      const a = p.cap * RAD
      candidats.push({ ...surFeuille(p.x - Math.sin(a) * decalage, p.y + Math.cos(a) * decalage, sens), prix })
    }
    if (e.appui) {
      // À côté de l'appui, jamais sur le rail qu'il porte ; d'un côté ou de l'autre, un peu plus loin s'il le faut.
      const s = appuis.find((a) => a.rang === e.rang + 1)!
      for (const [k, prix] of [[1.15, 0], [1.6, 2], [2.2, 4]] as const) for (const s2 of [1, -1]) ajouter(s, s2 * k * cote, prix)
    } else {
      const depart = poses[e.rang]!
      for (const [t, prix] of [[0.5, 0], [0.35, 0.5], [0.65, 0.5], [0.2, 1], [0.8, 1]] as const) {
        const p = t === 0.5 ? milieu(depart, el, cat) : avancerPartiel(depart, el, cat, t)
        ajouter(p, 0, prix)
        for (const s of [1, -1]) {
          ajouter(p, s * cote, 2 + prix)
          ajouter(p, s * cote * 1.6, 4 + prix)
        }
      }
    }
    let mieux: Numero | null = null
    let prixMieux = Infinity
    for (const p of candidats) {
      const ici = { ...e, x: p.x, y: p.y, l, h }
      const recouvre = places.filter((o) => touche(o, ici)).length
      // Tout près de l'axe d'un autre rail, on le prendrait pour le sien.
      let ailleurs = 0
      for (const i of railsPres(axes, p.x, p.y, voie / 2 + h * 0.3))
        if (i !== e.rang && !(e.appui && i === e.rang + 1)) ailleurs += Math.abs(i - e.rang) % (n - 1) <= 1 ? 1.5 : 3
      const prix = p.prix + ailleurs + recouvre * 100
      if (prix < prixMieux) {
        prixMieux = prix
        mieux = ici
      }
    }
    if (prixMieux >= 100) serres++
    if (mieux) places.push(mieux)
  }
  return { numeros: places, serres }
}

/** Le plan et ses numéros pour une place de `place` millimètres sur la feuille. `numeros` faux : le plan seul. */
export function planNumerote(c: Circuit, cat: Catalogue, inv: Inventaire, largeur: number, poses: Poses & { piliers?: readonly { x: number; y: number }[] }, sens: number, place: { largeur: number; hauteur: number }, numeros = true): PlanNumerote {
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
  const base = { morceaux: tous, boite, echelle: k, trait: 0.25 * k, voie, piliers: (poses.piliers ?? []).map((p) => surFeuille(p.x, p.y, sens)) }
  if (!numeros) return { ...base, numeros: [], corps: 0, lisible: false }
  const etapes = etapesDeMontage(c, cat, inv)
  const axes = axesDesRails(c, cat, sens)
  // Le plus gros corps qui évite tout recouvrement ; au plus petit, on garde ce qu'on a.
  for (let corps = CORPS; ; corps *= 0.92) {
    const essai = placer(etapes, axes, c, cat, inv, voie, corps * k, sens)
    if (essai.serres === 0 || corps * 0.92 < CORPS_MIN) return { ...base, numeros: essai.numeros, corps: corps * k, lisible: essai.serres === 0 }
  }
}

/** Une longueur ronde pour la barre d'échelle : entre un sixième et un tiers de la feuille à peu près, en millimètres au sol. */
export function barreEchelle(echelle: number, placeMm: number): number {
  const max = echelle * placeMm * 0.34
  return [2000, 1000, 500, 200, 100, 50].find((l) => l <= max) ?? 50
}

/** Trop grand pour la feuille qui porte aussi la liste : sa voie y serait plus fine que ça, il a droit à sa propre feuille. En millimètres. */
export const VOIE_LISIBLE = 2.3
export const tropFin = (plan: Pick<PlanNumerote, 'echelle'>, largeur: number): boolean => largeur / plan.echelle < VOIE_LISIBLE
