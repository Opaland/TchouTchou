/**
 * « Jusqu'où va ton circuit ? » : la portée, du mur au rail le plus loin, et la longueur de voie, comptées en
 * locomotives puis en centimètres.
 */
import { echantillonner, longueurDeVoie, type Catalogue, type Circuit } from './circuit'
import { longueurTrain } from './materiel'
import { encombrement, poser } from './piece'

/** La locomotive de l'application, du nez à l'arrière. La vraie peut être plus longue : on la mesure sur la feuille. */
export const LOCOMOTIVE_MM = longueurTrain(1)

/**
 * La portée : le grand côté de la place au sol, voie comprise. C'est ce qu'on mesure en poussant le circuit contre un
 * mur et en allant tout droit jusqu'au rail le plus loin. `rotation` : le sens où l'application le montre.
 */
export function portee(c: Circuit, cat: Catalogue, largeurVoie: number, rotation = 0): number {
  const e = encombrement(c, cat, rotation, largeurVoie)
  return Math.max(e.largeur, e.profondeur)
}

/**
 * Le circuit comme la portée le mesure : son petit côté contre un mur, en x = 0, et le rail le plus loin en x = `longueur`.
 * Les points suivent l'axe de la voie.
 */
export function contreLeMur(c: Circuit, cat: Catalogue, largeurVoie: number, rotation = 0): { points: Array<{ x: number; y: number }>; longueur: number; hauteur: number } {
  const e = encombrement(c, cat, rotation, largeurVoie)
  const couche = e.largeur >= e.profondeur
  const points = echantillonner(c, cat, 30).map((p) => poser(p, { x: 0, y: 0, rotation: couche ? rotation : rotation + 90 }))
  const x0 = Math.min(...points.map((p) => p.x)) - largeurVoie / 2
  const y0 = Math.min(...points.map((p) => p.y)) - largeurVoie / 2
  return { points: points.map((p) => ({ x: p.x - x0, y: p.y - y0 })), longueur: Math.max(e.largeur, e.profondeur), hauteur: Math.min(e.largeur, e.profondeur) }
}

export const enLocomotives = (mm: number): number => Math.round(mm / LOCOMOTIVE_MM)

export interface Devinette {
  /** Les deux réponses, en locomotives et en centimètres. */
  portee: { locomotives: number; cm: number }
  voie: { locomotives: number; cm: number }
  /** « Plus ou moins de dix ? » */
  repere: number
}

const REPERES = [10, 5, 15, 20, 30, 40, 50, 75, 100, 150]

/** Dix d'ordinaire ; un autre nombre rond quand la réponse en est trop près (on ne saurait pas trancher) ou bien trop loin. */
export function repere(locomotives: number): number {
  const convient = (r: number) => Math.abs(locomotives - r) >= Math.max(2, r * 0.1) && locomotives <= 2.5 * r
  return REPERES.find(convient) ?? REPERES.at(-1)!
}

export function devinette(c: Circuit, cat: Catalogue, largeurVoie: number, rotation = 0): Devinette {
  const dire = (mm: number) => ({ locomotives: enLocomotives(mm), cm: Math.round(mm / 10) })
  const p = dire(portee(c, cat, largeurVoie, rotation))
  return { portee: p, voie: dire(longueurDeVoie(c, cat)), repere: repere(p.locomotives) }
}
