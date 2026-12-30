/**
 * La fête de la victoire : le train de l'enfant fait un tour d'honneur et revient à sa place, ceux qui sont
 * arrivés sautent sur leur quai. Elle se joue sur une copie : la partie gagnée, elle, ne bouge plus. Pur, sans interface.
 */
import { VITESSES } from '../../domaine/conduite'
import type { Partie, Rame } from './partie'
import { oppose, type Reseau } from './reseau'
import { longueurDe, retourner, seHeurtent, suivant, type Position, type Troncon } from './trains'

/**
 * `boucle` : un tour complet. `aller-retour` : la voie ne reboucle pas, ou un train la barre ; il va aussi loin
 * qu'il peut et revient. `sur-place` : pas la place de bouger. `sobre` : rien ne bouge, tout le monde sourit.
 */
export type GenreFete = 'boucle' | 'aller-retour' | 'sur-place' | 'sobre'

interface Trajet {
  rame: Rame
  /** Le nez au départ, sur un chemin allongé de tout ce que le train va parcourir. */
  tete: number
}

export interface Fete {
  genre: GenreFete
  /** Le train fêté. */
  heros: string
  temps: number
  duree: number
  /** Ce que la table montre pendant la fête, à la place de la partie. */
  vue: Partie
  trajets: Trajet[]
  /** Combien de millimètres sépare le départ du point le plus loin. */
  distance: number
}

/** On saute d'abord sur place, le temps que l'œil arrive ; puis le train part. */
export const AVANT_LE_DEPART = 1.2
/** Le temps de prendre son allure, et de la perdre. */
const ELAN = 1.6
/** Moins vite que « Vite » : on a le temps de voir passer les visages. */
const ALLURE = 240
/** Sur un long circuit, le tour ne s'éternise pas : le train va plus vite, sans jamais filer. */
const TOUR_MAX = 14
const VITESSE_MAX = VITESSES.vite * 1.6
const DUREE_SUR_PLACE = 6
/** Le pas avec lequel on vérifie que personne ne se touche : moins que la largeur d'un train. */
const PAS = 25
const ALLER_MAX = 1500
/** Moins loin, ce n'est pas une promenade. */
const ALLER_MIN = 80

/** Tout ce que le train peut prendre au bout de ce tronçon. */
function suites(r: Reseau, t: Troncon): Troncon[] {
  const seg = r.segments.get(t.seg)!
  const bout = t.sens === 1 ? seg.vers : seg.de
  return r.noeuds.get(bout.noeud)![oppose(bout.cote)].map((b) => ({ seg: b.segment, sens: b.bout === 'debut' ? 1 : -1 }))
}

/** Les boucles qui repartent de ce tronçon et y reviennent dans le même sens, sans repasser ailleurs deux fois. */
function boucles(r: Reseau, depart: Troncon): Troncon[][] {
  const trouvees: Troncon[][] = []
  const chercher = (chemin: Troncon[]) => {
    for (const t of suites(r, chemin[chemin.length - 1]!)) {
      if (t.seg === depart.seg && t.sens === depart.sens) trouvees.push(chemin)
      else if (!chemin.some((x) => x.seg === t.seg)) chercher([...chemin, t])
    }
  }
  chercher([depart])
  return trouvees
}

const longueur = (r: Reseau, chemin: Troncon[]) => chemin.reduce((s, t) => s + r.segments.get(t.seg)!.longueur, 0)
const copier = <T extends Position>(p: T): T => ({ ...p, chemin: p.chemin.map((t) => ({ ...t })), vehicules: [...p.vehicules] })
const retournee = (r: Reseau, x: Rame): Rame => {
  const c = copier(x)
  retourner(r, c)
  return c
}

/** Le même train dans les deux sens, celui où la locomotive mène d'abord. */
function deuxSens(r: Reseau, x: Rame): Rame[] {
  const sens = [copier(x), retournee(r, x)]
  return x.vehicules[0] !== 'locomotive' && x.vehicules[x.vehicules.length - 1] === 'locomotive' ? sens.reverse() : sens
}

/** Prépare un train à suivre la boucle ; `null` si elle ne passe pas sous toutes ses roues. */
function surLaBoucle(x: Rame, boucle: Troncon[]): Trajet | null {
  const meme = (a: Troncon, b: Troncon) => a.seg === b.seg && a.sens === b.sens
  if (!x.chemin.every((t) => boucle.some((b) => meme(b, t)))) return null
  const i = boucle.findIndex((b) => meme(b, x.chemin[x.chemin.length - 1]!))
  const rame = copier(x)
  rame.chemin.push(...boucle.slice(i + 1), ...boucle.slice(0, i + 1))
  // Un train à cheval sur deux voies revient par les mêmes : son chemin d'arrivée est celui du départ.
  const pas = boucle.length
  const fin = x.chemin.length
  if (!x.chemin.every((t, k) => meme(rame.chemin[k + pas] ?? t, t)) || rame.chemin.length !== fin + pas) return null
  return { rame, tete: rame.tete }
}

const avance = (t: Trajet, d: number): Position => ({ ...t.rame, tete: t.tete + d })

/** Vrai si, à cette distance, aucun de ceux qui roulent ne touche quelqu'un. */
function libre(r: Reseau, trajets: Trajet[], arretes: Rame[], d: number): boolean {
  const ici = trajets.map((t) => avance(t, d))
  return ici.every((x, i) => !arretes.some((y) => seHeurtent(r, x, y)) && !ici.slice(i + 1).some((y) => seHeurtent(r, x, y)))
}

/**
 * Le tour complet : la plus longue boucle où personne ne se touche. Les autres trains posés sur la boucle la
 * suivent, à la même allure et dans le même sens ; ceux qui sont garés à côté regardent passer.
 */
function tourComplet(p: Partie, heros: Rame): { trajets: Trajet[]; distance: number } | null {
  const r = p.reseau
  const autres = p.rames.filter((x) => x.id !== heros.id)
  for (const moi of deuxSens(r, heros)) {
    const liste = boucles(r, moi.chemin[moi.chemin.length - 1]!).map((boucle) => ({ boucle, distance: longueur(r, boucle) }))
    for (const { boucle, distance } of liste.sort((x, y) => y.distance - x.distance)) {
      const mien = surLaBoucle(moi, boucle)
      if (!mien) continue
      const trajets = [mien]
      const arretes: Rame[] = []
      for (const x of autres) {
        // Un wagon seul n'a personne pour le tirer.
        const suit = x.pilote === 'wagon' ? null : deuxSens(r, x).map((s) => surLaBoucle(s, boucle)).find((t) => t !== null)
        if (suit) trajets.push(suit)
        else arretes.push(x)
      }
      const n = Math.ceil(distance / PAS)
      if (Array.from({ length: n }, (_, i) => ((i + 1) * distance) / n).every((d) => libre(r, trajets, arretes, d))) return { trajets, distance }
    }
  }
  return null
}

/** Faute de tour : aussi loin que la voie est libre, du côté où elle l'est le plus. */
function allerRetour(p: Partie, heros: Rame): { trajets: Trajet[]; distance: number } | null {
  const r = p.reseau
  const autres = p.rames.filter((x) => x.id !== heros.id)
  let mieux: { trajets: Trajet[]; distance: number } | null = null
  for (const moi of deuxSens(r, heros)) {
    const rame = copier(moi)
    const aiguilles = { ...p.aiguilles }
    let fin = longueur(r, rame.chemin)
    const trajet = { rame, tete: rame.tete }
    let distance = 0
    while (distance < ALLER_MAX) {
      const d = distance + PAS
      while (trajet.tete + d > fin) {
        const t = suivant(r, aiguilles, rame.chemin[rame.chemin.length - 1]!)
        if (!t) break
        rame.chemin.push(t)
        fin += r.segments.get(t.seg)!.longueur
      }
      // Jamais sur sa propre queue, et jamais plus loin que le butoir.
      if (trajet.tete + d > fin || d + longueurDe(rame) > ALLER_MAX * 2 || !libre(r, [trajet], autres, d)) break
      distance = d
    }
    if (distance >= ALLER_MIN && distance > (mieux?.distance ?? 0)) mieux = { trajets: [trajet], distance }
  }
  return mieux
}

/** `sobre` : mouvements réduits ou coupés dans « Au calme » ; ni tour, ni saut. */
export function creerFete(p: Partie, heros: string, sobre = false): Fete {
  const moi = p.rames.find((x) => x.id === heros)!
  const tour = sobre ? null : tourComplet(p, moi)
  const promenade = tour ?? (sobre ? null : allerRetour(p, moi))
  const genre: GenreFete = sobre ? 'sobre' : tour ? 'boucle' : promenade ? 'aller-retour' : 'sur-place'
  const trajets = promenade?.trajets ?? []
  const rames = p.rames.map((x) => trajets.find((t) => t.rame.id === x.id)?.rame ?? copier(x))
  const distance = promenade?.distance ?? 0
  const f: Fete = {
    genre,
    heros,
    temps: 0,
    duree: sobre ? 0 : DUREE_SUR_PLACE,
    trajets,
    distance,
    vue: {
      ...p,
      rames,
      // Tous ceux qui sont arrivés sont là, sur le quai où ils voulaient aller.
      quais: p.niveau.voyageurs.map(([, vers], id) => ({ id, de: vers, vers })),
      evenements: [],
      contacts: new Set(),
    },
  }
  if (distance > 0) f.duree = AVANT_LE_DEPART + trajetDe(distance).duree * (genre === 'boucle' ? 1 : 2) + 1
  for (const x of rames) x.vitesse = 0
  return f
}

/** Partir en douceur, rouler, s'arrêter en douceur, juste au bout. */
function trajetDe(distance: number) {
  const v = Math.min(Math.max(ALLURE, distance / (TOUR_MAX - ELAN)), VITESSE_MAX, distance / ELAN)
  const duree = distance / v + ELAN
  return {
    duree,
    a: (t: number): { d: number; v: number } => {
      if (t <= 0) return { d: 0, v: 0 }
      if (t >= duree) return { d: distance, v: 0 }
      if (t < ELAN) return { d: (v * t * t) / (2 * ELAN), v: (v * t) / ELAN }
      const reste = duree - t
      if (reste < ELAN) return { d: distance - (v * reste * reste) / (2 * ELAN), v: (v * reste) / ELAN }
      return { d: v * (t - ELAN / 2), v }
    },
  }
}

export function avancerFete(f: Fete, dt: number): void {
  f.temps = Math.min(f.duree, f.temps + dt)
  if (f.distance === 0) return
  const trajet = trajetDe(f.distance)
  const t = f.temps - AVANT_LE_DEPART
  const retour = f.genre === 'aller-retour' && t > trajet.duree
  const { d, v } = trajet.a(retour ? t - trajet.duree : t)
  for (const { rame, tete } of f.trajets) {
    rame.tete = tete + (retour ? f.distance - d : d)
    // En reculant, les roues tournent à l'envers.
    rame.vitesse = retour ? -v : v
  }
}

/** Un petit saut toutes les trois quarts de seconde. */
const PERIODE = 0.75

/** À quelle hauteur est le voyageur `i`, de 0 (les pieds sur le quai) à 1. Chacun saute à son tour, et tous finissent posés. */
export function saut(f: Fete, i: number): number {
  if (f.genre === 'sobre') return 0
  const phase = (((f.temps / PERIODE + i * 0.37) % 1) + 1) % 1
  // Un temps à terre entre deux sauts : sans lui, ils flottent.
  const x = phase / 0.8
  const elan = Math.min(1, f.temps / 0.3, f.duree - f.temps)
  return x < 1 ? 4 * x * (1 - x) * Math.max(0, elan) : 0
}
