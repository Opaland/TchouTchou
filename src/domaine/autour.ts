import { echantillonner, type Catalogue, type Circuit, type Element } from './circuit'
import type { Inventaire } from './pieces'
import { placer, poser, type Meuble, type Piece, type PoseCircuit } from './piece'

/**
 * Le circuit qui fait le tour d'un meuble (issue 190) : où le poser pour l'entourer, et lesquels
 * dessiner exprès pour les meubles de la pièce. Mêmes repères et mêmes marges que `placer`.
 */

const PAS_VOIE = 30
/** D'aplomb seulement : un tour en biais autour d'une table ne se monte pas mieux, et coûte deux fois plus à chercher. */
const QUARTS = [0, 90, 180, 270]
/** Places essayées sur chaque axe entre les deux bords possibles, en plus de celle où le meuble est au milieu. */
const PLACES = 8

/** Vrai si le point est à l'intérieur de la boucle. */
function dedans(boucle: Array<{ x: number; y: number }>, x: number, y: number): boolean {
  let oui = false
  for (let i = 0, j = boucle.length - 1; i < boucle.length; j = i++) {
    const a = boucle[i]!
    const b = boucle[j]!
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) oui = !oui
  }
  return oui
}

/** Le meuble dont ce circuit, ainsi posé, fait le tour. La voie ne le touche pas : son milieu suffit à le savoir. */
export function meubleEntoure(circuit: Circuit, cat: Catalogue, piece: Piece, pose: PoseCircuit): Meuble | null {
  if (piece.meubles.length === 0) return null
  const boucle = echantillonner(circuit, cat, PAS_VOIE).map((p) => poser(p, pose))
  return parTaille(piece).find((m) => dedans(boucle, m.x + m.largeur / 2, m.y + m.profondeur / 2)) ?? null
}

const parTaille = (piece: Piece) => [...piece.meubles].sort((a, b) => b.largeur * b.profondeur - a.largeur * a.profondeur)

/** Les places d'un axe, de la plus centrée sur le meuble à la plus excentrée. */
function places(min: number, max: number, centree: number): number[] {
  if (max < min) return []
  const milieu = Math.min(max, Math.max(min, centree))
  const toutes = [milieu, ...Array.from({ length: PLACES + 1 }, (_, i) => min + ((max - min) * i) / PLACES)]
  return [...new Set(toutes)].sort((a, b) => Math.abs(a - milieu) - Math.abs(b - milieu))
}

/** Où poser ce circuit pour qu'il fasse le tour d'un meuble, le plus centré possible ; `null` s'il ne le peut pas. */
export function placerAutour(circuit: Circuit, cat: Catalogue, piece: Piece, largeurVoie: number, meubles = parTaille(piece)): PoseCircuit | null {
  if (circuit.elements.length === 0 || meubles.length === 0) return null
  const r = largeurVoie / 2
  const garde = r + (r - Math.sqrt(Math.max(0, r * r - (PAS_VOIE / 2) ** 2)))
  const pts = echantillonner(circuit, cat, PAS_VOIE)
  for (const rotation of QUARTS) {
    const voie = pts.map((p) => poser(p, { x: 0, y: 0, rotation }))
    const minU = Math.min(...voie.map((p) => p.x))
    const maxU = Math.max(...voie.map((p) => p.x))
    const minV = Math.min(...voie.map((p) => p.y))
    const maxV = Math.max(...voie.map((p) => p.y))
    /** Vrai si la voie, posée là, touche un meuble. `pas` : un point sur huit d'abord écarte presque tout à peu de frais. */
    const touche = (x: number, y: number, pas: number) =>
      piece.meubles.some((o) => {
        if (o.x >= x + maxU + garde || o.x + o.largeur <= x + minU - garde || o.y >= y + maxV + garde || o.y + o.profondeur <= y + minV - garde) return false
        for (let i = 0; i < voie.length; i += pas) {
          const px = x + voie[i]!.x
          const py = y + voie[i]!.y
          const dx = Math.max(o.x - px, 0, px - (o.x + o.largeur))
          const dy = Math.max(o.y - py, 0, py - (o.y + o.profondeur))
          if (dx * dx + dy * dy < garde * garde) return true
        }
        return false
      })
    for (const m of meubles) {
      const xs = places(Math.max(r - minU, m.x + m.largeur + garde - maxU), Math.min(piece.largeur - r - maxU, m.x - garde - minU), m.x + m.largeur / 2 - (minU + maxU) / 2)
      const ys = places(Math.max(r - minV, m.y + m.profondeur + garde - maxV), Math.min(piece.profondeur - r - maxV, m.y - garde - minV), m.y + m.profondeur / 2 - (minV + maxV) / 2)
      for (const x of xs) {
        for (const y of ys) {
          if (touche(x, y, 8) || touche(x, y, 1)) continue
          if (dedans(voie, m.x + m.largeur / 2 - x, m.y + m.profondeur / 2 - y)) return { x, y, rotation }
        }
      }
    }
  }
  return null
}

/** Où l'écran montre le circuit : autour d'un meuble s'il peut en faire le tour, sinon là où il tient. */
export function poserDansLaPiece(circuit: Circuit, cat: Catalogue, piece: Piece, largeurVoie: number): PoseCircuit | null {
  return placerAutour(circuit, cat, piece, largeurVoie) ?? placer(circuit, cat, piece, largeurVoie)
}

/** Au plus tant de boucles rendues par meuble : la recherche les juge une à une. */
const BOUCLES_MAX = 6

/**
 * Les boucles les plus courtes qui font le tour d'un meuble : quatre coins de grandes courbes, et des droites
 * longues et courtes entre eux. Vide quand la caisse ou la pièce n'y suffisent pas.
 */
export function boucles(inv: Inventaire, cat: Catalogue, piece: Piece, largeurVoie: number): Circuit[] {
  const G: Element = { piece: 'courbe-grande', sens: 1 }
  const courbe = cat.get('courbe-grande')
  const longue = cat.get('droite-longue')?.longueur ?? 0
  const courte = cat.get('droite-courte')?.longueur ?? 0
  if (!courbe?.rayon || courbe.angle !== 45 || (inv['courbe-grande'] ?? 0) < 8) return []
  const paires = { longues: Math.floor((inv['droite-longue'] ?? 0) / 2), courtes: Math.floor((inv['droite-courte'] ?? 0) / 2) }
  const cotes: Array<{ longues: number; courtes: number; mm: number }> = []
  for (let longues = 0; longues <= paires.longues; longues++) {
    for (let courtes = 0; courtes <= Math.min(5, paires.courtes); courtes++) {
      const mm = longues * longue + courtes * courte
      if (mm + 2 * courbe.rayon + largeurVoie <= Math.max(piece.largeur, piece.profondeur)) cotes.push({ longues, courtes, mm })
    }
  }
  const droites = (c: { longues: number; courtes: number }): Element[] => [
    ...Array.from({ length: c.longues }, () => ({ piece: 'droite-longue' })),
    ...Array.from({ length: c.courtes }, () => ({ piece: 'droite-courte' })),
  ]
  const essais = cotes
    .flatMap((a) => cotes.filter((b) => b.mm <= a.mm && a.longues + b.longues <= paires.longues && a.courtes + b.courtes <= paires.courtes).map((b) => ({ a, b, rails: 8 + 2 * (a.longues + a.courtes + b.longues + b.courtes) })))
    .sort((x, y) => x.rails - y.rails || x.a.mm + x.b.mm - y.a.mm - y.b.mm)
  const trouvees: Circuit[] = []
  for (const m of parTaille(piece)) {
    const [petit, grand] = [Math.min(m.largeur, m.profondeur), Math.max(m.largeur, m.profondeur)]
    let n = 0
    for (const { a, b } of essais) {
      if (n >= BOUCLES_MAX) break
      const dehors = 2 * courbe.rayon - largeurVoie
      if (a.mm + dehors <= grand || b.mm + dehors <= petit) continue
      const circuit: Circuit = { id: '', nom: '', elements: [...droites(a), G, G, ...droites(b), G, G, ...droites(a), G, G, ...droites(b), G, G] }
      if (!placerAutour(circuit, cat, piece, largeurVoie, [m])) continue
      trouvees.push(circuit)
      n++
    }
  }
  return trouvees
}

const DU_MEUBLE: Record<Meuble['genre'], string> = { canape: 'du canapé', table: 'de la table', lit: 'du lit', meuble: 'du meuble', autre: 'du meuble' }

/** « Il fait le tour de la table. » */
export function phraseTour(meuble: Meuble): string {
  return `Il fait le tour ${DU_MEUBLE[meuble.genre]}.`
}
