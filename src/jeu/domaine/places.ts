/** Où poser, autour de la voie, ce qui se regarde et se touche : les gares et les boutons d'aiguillage. */
import { poseSur, type Aiguillage, type Reseau } from './reseau'

export interface Place {
  x: number
  y: number
  z: number
}

export interface PlaceGare extends Place {
  cap: number
  /** De quel côté de la voie : 1 à gauche, -1 à droite. */
  signe: 1 | -1
}

export type SensVoie = 'droit' | 'gauche' | 'droite'

const RECUL_GARE = 52
const SONDE = 75
/** Deux gares voisines : leur dessin glisse le long de la voie, l'arrêt ne change pas. */
const ECART = 240
const GLISSES = [0, 70, -70, 120, -120]

const aCote = (p: { x: number; y: number; cap: number }, ecart: number) => {
  const c = (p.cap * Math.PI) / 180
  return { x: p.x - Math.sin(c) * ecart, y: p.y + Math.cos(c) * ecart }
}

/** Chaque gare du côté le plus libre : loin des rails, et loin des autres gares. */
export function placeGares(r: Reseau, gares: ReadonlyArray<{ id: string; seg: string; s: number }>): Map<string, PlaceGare> {
  const voie = [...r.segments.values()].flatMap((s) => s.points)
  const poses = gares.map((g) => poseSur(r.segments.get(g.seg)!, g.s))
  const places = new Map<string, PlaceGare>()
  const loin = (c: { x: number; y: number }, liste: Array<{ x: number; y: number }>) => liste.reduce((m, p) => Math.min(m, Math.hypot(p.x - c.x, p.y - c.y)), Infinity)
  gares.forEach((g, i) => {
    const p = poses[i]!
    const autres = [...poses.filter((_, j) => j !== i), ...places.values()]
    const note = (signe: number) => {
      const c = aCote(p, signe * SONDE)
      return Math.min(loin(c, voie), loin(c, autres) / 2)
    }
    const signe = note(1) >= note(-1) ? 1 : -1
    // Les autres gares : celles déjà posées, et l'endroit prévu des suivantes.
    const voisines = [...places.values(), ...poses.slice(i + 1)]
    const seg = r.segments.get(g.seg)!
    let meilleure = { x: 0, y: 0, z: p.z, cap: p.cap, signe: signe as 1 | -1 }
    let ecart = -1
    for (const glisse of GLISSES) {
      const q = poseSur(seg, Math.max(90, Math.min(seg.longueur - 90, g.s + glisse)))
      const c = aCote(q, signe * RECUL_GARE)
      const d = loin(c, voisines)
      if (d > ecart) {
        meilleure = { ...c, z: q.z, cap: q.cap, signe }
        ecart = d
      }
      if (d >= ECART) break
    }
    places.set(g.id, meilleure)
  })
  return places
}

/** Le bouton est décalé vers la branche qu'il commande : deux aiguillages d'un même nœud restent séparés. */
export function placeAiguillage(r: Reseau, a: Aiguillage): Place {
  const p = r.noeuds.get(a.noeud)!.pose
  const c = (p.cap * Math.PI) / 180
  const long = a.cote === 'avant' ? 45 : -45
  const centre = { x: p.x + Math.cos(c) * long, y: p.y + Math.sin(c) * long, cap: p.cap }
  return { ...aCote(centre, -55), z: p.z }
}

/** Vu en arrivant sur l'aiguillage : la voie ouverte continue-t-elle tout droit, ou part-elle de côté ? */
export function sensVoie(r: Reseau, a: Aiguillage, voie: number): SensVoie {
  const n = r.noeuds.get(a.noeud)!.pose
  const cap = n.cap + (a.cote === 'avant' ? 0 : 180)
  const c = (cap * Math.PI) / 180
  const v = a.voies[voie]!
  const seg = r.segments.get(v.segment)!
  const long = Math.min(200, seg.longueur)
  const p = poseSur(seg, v.bout === 'debut' ? long : seg.longueur - long)
  const lateral = -(p.x - n.x) * Math.sin(c) + (p.y - n.y) * Math.cos(c)
  return Math.abs(lateral) < 20 ? 'droit' : lateral > 0 ? 'gauche' : 'droite'
}

/**
 * De combien réduire un panneau ou une pastille vus de près : `taille` et `profondeur` (devant l'œil) dans la
 * même unité, `ouverture` le champ vertical en radians. Au-delà de `part` de la hauteur de l'image, il ne
 * grossit plus : sinon, en approchant, il couvre le train. De loin, il reste tel quel.
 */
export function echelleRepere(taille: number, profondeur: number, ouverture: number, part: number): number {
  return Math.min(1, (part * 2 * Math.max(0, profondeur) * Math.tan(ouverture / 2)) / taille)
}
