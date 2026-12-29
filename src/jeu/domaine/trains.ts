/**
 * Les trains sur le réseau. Un train occupe un bout de chemin : une suite de segments, et la distance de
 * son nez depuis le début de cette suite. Il n'avance que « devant lui » : repartir en arrière, c'est
 * retourner la suite. Pur, sans interface.
 */
import { cleAiguillage, oppose, poseSur, type Reseau } from './reseau'
import type { Pose } from '../../domaine/circuit'

export interface Troncon {
  seg: string
  /** 1 : parcouru du début vers la fin du segment. */
  sens: 1 | -1
}

export type GenreVehicule = 'locomotive' | 'wagon'

export const LONGUEURS: Record<GenreVehicule, number> = { locomotive: 115, wagon: 95 }

/** Ce qu'on peut asseoir dans chaque véhicule. */
export const PLACES: Record<GenreVehicule, number> = { locomotive: 2, wagon: 4 }

export interface Position {
  chemin: Troncon[]
  /** Distance du nez depuis le début du chemin. */
  tete: number
  /** Du nez vers la queue, dans le sens de marche du moment. */
  vehicules: GenreVehicule[]
  /** La place de chaque véhicule, rapportée à `LONGUEURS` : moins de 1 pour un long train sur un petit circuit. */
  echelle?: number
}

export type Aiguilles = Record<string, number>

export const longueurVehicule = (p: Pick<Position, 'echelle'>, v: GenreVehicule) => LONGUEURS[v] * (p.echelle ?? 1)

export const longueurDe = (p: Pick<Position, 'vehicules' | 'echelle'>) => p.vehicules.reduce((s, v) => s + longueurVehicule(p, v), 0)

const total = (r: Reseau, chemin: Troncon[]) => chemin.reduce((s, t) => s + r.segments.get(t.seg)!.longueur, 0)

/**
 * Le tronçon qui suit `t`, selon les aiguillages ; `null` au bout d'un cul-de-sac. Prendre un aiguillage
 * par la voie fermée le pousse, comme avec les jouets. `prefere` : des segments à suivre malgré tout.
 */
export function suivant(r: Reseau, aiguilles: Aiguilles, t: Troncon, prefere?: Set<string>): Troncon | null {
  const seg = r.segments.get(t.seg)!
  const arrivee = t.sens === 1 ? seg.vers : seg.de
  const noeud = r.noeuds.get(arrivee.noeud)!
  const entree = noeud[arrivee.cote]
  if (entree.length > 1) {
    const moi = entree.findIndex((b) => b.segment === t.seg && b.bout === (t.sens === 1 ? 'fin' : 'debut'))
    aiguilles[cleAiguillage(noeud.id, arrivee.cote)] = moi
  }
  const cote = oppose(arrivee.cote)
  const sorties = noeud[cote]
  if (sorties.length === 0) return null
  const choisie = (prefere && sorties.find((b) => prefere.has(b.segment))) || sorties[aiguilles[cleAiguillage(noeud.id, cote)] ?? 0] || sorties[0]!
  return { seg: choisie.segment, sens: choisie.bout === 'debut' ? 1 : -1 }
}

/**
 * Allonge le chemin jusqu'au nez et oublie ce qui est derrière la queue. Rend `false` si le nez a buté
 * au bout d'un cul-de-sac : il est alors ramené contre le butoir.
 */
export function ajuster(r: Reseau, aiguilles: Aiguilles, p: Position, prefere?: Set<string>): boolean {
  let libre = true
  let longueur = total(r, p.chemin)
  while (p.tete > longueur + 1e-6) {
    const s = suivant(r, aiguilles, p.chemin[p.chemin.length - 1]!, prefere)
    if (!s) {
      p.tete = longueur
      libre = false
      break
    }
    p.chemin.push(s)
    longueur += r.segments.get(s.seg)!.longueur
  }
  const longueurTrain = longueurDe(p)
  while (p.chemin.length > 1) {
    const l = r.segments.get(p.chemin[0]!.seg)!.longueur
    if (l > p.tete - longueurTrain) break
    p.chemin.shift()
    p.tete -= l
  }
  return libre
}

/** Retourne le train : la queue devient le nez. */
export function retourner(r: Reseau, p: Position): void {
  const longueur = total(r, p.chemin)
  p.tete = longueur - (p.tete - longueurDe(p))
  p.chemin = p.chemin.reverse().map((t) => ({ seg: t.seg, sens: t.sens === 1 ? -1 : 1 }))
  p.vehicules = p.vehicules.slice().reverse()
}

/** Pose un train le nez à `s` millimètres du début du segment, tourné dans le sens `sens`. */
export function poser(r: Reseau, aiguilles: Aiguilles, seg: string, s: number, sens: 1 | -1, vehicules: GenreVehicule[], echelle = 1): Position {
  const l = r.segments.get(seg)!.longueur
  const p: Position = { chemin: [{ seg, sens }], tete: sens === 1 ? s : l - s, vehicules, ...(echelle !== 1 ? { echelle } : {}) }
  // Ce qui dépasse derrière se range sur les voies d'avant : on retourne, on allonge, on remet.
  // Les aiguillages ne gardent pas la trace de cette pose.
  const copie = { ...aiguilles }
  retourner(r, p)
  if (!ajuster(r, copie, p)) throw new Error(`Pas la place de poser un train sur ${seg}`)
  retourner(r, p)
  return p
}

/** Le segment et l'endroit du segment à `recul` millimètres derrière le nez. */
export function endroit(r: Reseau, p: Position, recul: number): { seg: string; s: number; sens: 1 | -1 } {
  let d = Math.max(0, p.tete - recul)
  for (let i = 0; i < p.chemin.length; i++) {
    const t = p.chemin[i]!
    const l = r.segments.get(t.seg)!.longueur
    if (d <= l || i === p.chemin.length - 1) return { seg: t.seg, s: t.sens === 1 ? Math.min(d, l) : Math.max(0, l - d), sens: t.sens }
    d -= l
  }
  throw new Error('Train sans chemin')
}

/** La pose à `recul` millimètres derrière le nez, le cap dans le sens de marche. */
export function poseDuTrain(r: Reseau, p: Position, recul: number): Pose {
  const e = endroit(r, p, recul)
  const pose = poseSur(r.segments.get(e.seg)!, e.s)
  return e.sens === 1 ? pose : { ...pose, cap: pose.cap + 180 }
}

export interface Intervalle {
  seg: string
  de: number
  a: number
}

/** Les portions de voie sous le train. */
export function occupe(r: Reseau, p: Position): Intervalle[] {
  const queue = p.tete - longueurDe(p)
  const liste: Intervalle[] = []
  let debut = 0
  for (const t of p.chemin) {
    const l = r.segments.get(t.seg)!.longueur
    const a = Math.max(0, queue - debut)
    const b = Math.min(l, p.tete - debut)
    if (b > a) liste.push(t.sens === 1 ? { seg: t.seg, de: a, a: b } : { seg: t.seg, de: l - b, a: l - a })
    debut += l
  }
  return liste
}

export function seTouchent(a: Intervalle[], b: Intervalle[]): boolean {
  return a.some((x) => b.some((y) => x.seg === y.seg && x.de < y.a - 0.5 && y.de < x.a - 0.5))
}

/** Deux axes plus près que cela : les deux trains, larges comme la voie, se frottent. */
const GABARIT = 34
/** Au-delà de cet écart de hauteur, l'un passe sous l'autre. */
const DESSOUS = 30

/** Des points le long du train, du nez à la queue, avec le segment de chacun. */
function corps(r: Reseau, p: Position) {
  const longueur = longueurDe(p)
  const n = Math.ceil(longueur / 15)
  return Array.from({ length: n + 1 }, (_, i) => {
    const e = endroit(r, p, (longueur * i) / n)
    return { ...poseSur(r.segments.get(e.seg)!, e.s), seg: e.seg }
  })
}

/**
 * Vrai si les deux trains se heurtent : sur la même voie, ou sur deux voies qui se rejoignent à un
 * aiguillage et n'ont pas encore assez d'écart pour qu'on se croise.
 */
export function seHeurtent(r: Reseau, a: Position, b: Position): boolean {
  if (seTouchent(occupe(r, a), occupe(r, b))) return true
  const autre = corps(r, b)
  return corps(r, a).some((x) => autre.some((y) => x.seg !== y.seg && Math.abs(x.z - y.z) < DESSOUS && Math.hypot(x.x - y.x, x.y - y.y) < GABARIT))
}

/** Si près d'un aiguillage, un train l'empêche de basculer. */
const GARDE_AIGUILLE = 25

/** Vrai si le train est sur ce nœud. */
export function surLeNoeud(r: Reseau, p: Position, noeud: string): boolean {
  return occupe(r, p).some((i) => {
    const seg = r.segments.get(i.seg)!
    return (seg.de.noeud === noeud && i.de < GARDE_AIGUILLE) || (seg.vers.noeud === noeud && i.a > seg.longueur - GARDE_AIGUILLE)
  })
}

/**
 * La distance, devant le nez, jusqu'à cet endroit de la voie, en suivant les aiguillages tels qu'ils sont ;
 * `null` au-delà de `portee`. Une distance négative : l'endroit est sous le train.
 */
export function distanceJusqua(r: Reseau, aiguilles: Aiguilles, p: Position, seg: string, s: number, portee: number): number | null {
  // Sous le train.
  const queue = p.tete - longueurDe(p)
  let debut = 0
  for (const t of p.chemin) {
    const l = r.segments.get(t.seg)!.longueur
    if (t.seg === seg) {
      const d = debut + (t.sens === 1 ? s : l - s)
      if (d >= queue && d <= p.tete) return d - p.tete
      if (d > p.tete && d - p.tete <= portee) return d - p.tete
    }
    debut += l
  }
  const copie = { ...aiguilles }
  let t: Troncon | null = p.chemin[p.chemin.length - 1]!
  let devant = debut - p.tete
  while (devant <= portee) {
    t = suivant(r, copie, t)
    if (!t) return null
    const l: number = r.segments.get(t.seg)!.longueur
    if (t.seg === seg) {
      const d = devant + (t.sens === 1 ? s : l - s)
      return d <= portee ? d : null
    }
    devant += l
  }
  return null
}
