import { describe, expect, it } from 'vitest'
import { boucles, meubleEntoure, phraseTour, placerAutour, poserDansLaPiece } from '../../src/domaine/autour'
import { echantillonner, type Circuit, type Element } from '../../src/domaine/circuit'
import { placer, poser, type GenreMeuble, type Piece } from '../../src/domaine/piece'
import { catalogue, COFFRETS, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'
import { poseDe } from '../../src/vues/pose'
import { CAISSE_20, CAISSE_50, caisses50 } from './caisses'

const cat = indexer(catalogue(COTES_DEFAUT))
const piece = (largeur: number, profondeur: number, meubles: Array<[GenreMeuble, number, number, number, number]>): Piece => ({
  largeur,
  profondeur,
  meubles: meubles.map(([genre, x, y, l, p], i) => ({ id: `m${i}`, genre, x, y, largeur: l, profondeur: p })),
})
const G: Element = { piece: 'courbe-grande', sens: 1 }
const L: Element = { piece: 'droite-longue' }
const stade: Circuit = { id: 's', nom: 's', elements: [L, L, L, G, G, G, G, L, L, L, G, G, G, G] }
/** Une table à manger, pas au milieu de la pièce. */
const salon = piece(3000, 4000, [['table', 1300, 900, 1200, 800]])

/** Vérifié à part : la voie ne touche ni les murs ni un meuble. */
function libre(c: Circuit, p: Piece, pose: { x: number; y: number; rotation: number }): boolean {
  return echantillonner(c, cat, 10).every((pt) => {
    const { x, y } = poser(pt, pose)
    if (x < 19.9 || y < 19.9 || x > p.largeur - 19.9 || y > p.profondeur - 19.9) return false
    return p.meubles.every((m) => Math.hypot(Math.max(m.x - x, 0, x - m.x - m.largeur), Math.max(m.y - y, 0, y - m.y - m.profondeur)) >= 19.9)
  })
}

describe('faire le tour d’un meuble', () => {
  const pouf = piece(2500, 2500, [['autre', 400, 1500, 500, 200]])
  it('se pose autour du pouf plutôt qu’à côté, le pouf au milieu', () => {
    expect(meubleEntoure(stade, cat, pouf, placer(stade, cat, pouf, 40)!)).toBeNull()
    const pose = poserDansLaPiece(stade, cat, pouf, 40)!
    expect(meubleEntoure(stade, cat, pouf, pose)?.id).toBe('m0')
    expect(libre(stade, pouf, pose)).toBe(true)
  })
  it('n’entoure pas un meuble contre un mur ni un meuble trop gros, et garde alors la place de toujours', () => {
    for (const m of [['autre', 0, 1500, 500, 200], ['lit', 500, 500, 1400, 1900]] as const) {
      const p = piece(2500, 2500, [[...m]])
      expect(placerAutour(stade, cat, p, 40)).toBeNull()
      expect(poserDansLaPiece(stade, cat, p, 40)).toEqual(placer(stade, cat, p, 40))
    }
  })
  it('ne passe pas sur le meuble voisin pour entourer le premier', () => {
    const serre = piece(2500, 2500, [['autre', 1000, 1000, 400, 200], ['autre', 1000, 1220, 400, 200], ['autre', 1000, 780, 400, 200]])
    // Seul, le meuble du milieu s'entoure ; ses deux voisins bouchent la place de la voie.
    expect(placerAutour(stade, cat, { ...serre, meubles: serre.meubles.slice(0, 1) }, 40)).not.toBeNull()
    expect(placerAutour(stade, cat, serre, 40)).toBeNull()
    // Un voisin plus loin : la voie passe entre les deux, sans toucher ni l'un ni l'autre.
    const large = piece(2500, 2500, [['autre', 1000, 1000, 400, 200], ['autre', 1000, 1400, 400, 200]])
    const pose = placerAutour(stade, cat, large, 40)
    expect(pose && libre(stade, large, pose)).toBe(true)
  })
  it('avec le vrai coffret de 50, chaque lot fait le tour d’une table de 120 × 60, de 100 × 60 ou de 80 × 80', () => {
    const coffret = COFFRETS.find((c) => c.id === 'lillabo-50')!.contenu
    for (const [l, p] of [[1200, 600], [1000, 600], [800, 800]] as const) {
      const chambre = piece(3000, 4000, [['table', 1500 - l / 2, 2000 - p / 2, l, p]])
      for (const c of boucles(coffret, cat, chambre, 40)) expect(valider(c, cat, coffret, { tol: TOLERANCE_DEFAUT, largeur: 40, piece: chambre }).ok).toBe(true)
      for (const graine of [1, 2, 3, 4, 5]) {
        const lot = proposer(coffret, cat, { graine, essais: 2500, nombre: 6, largeur: 40, piece: chambre })
        const tours = lot.map((q) => ({ c: q.circuit, pose: poserDansLaPiece(q.circuit, cat, chambre, 40)! })).filter(({ c, pose }) => meubleEntoure(c, cat, chambre, pose))
        expect(tours.length, `${l} × ${p}, graine ${graine}`).toBeGreaterThan(0)
        for (const { c, pose } of tours) expect(libre(c, chambre, pose)).toBe(true)
      }
    }
  })
  it('après l’échange d’un rail, garde le sens d’origine tant qu’il tient encore', () => {
    const debout = piece(800, 1200, [])
    const avec = (droite: string): Circuit => ({ ...stade, elements: [G, G, G, G, { piece: droite }, { piece: droite }, G, G, G, G, { piece: droite }, { piece: droite }] })
    const [longues, courtes] = [avec('droite-longue'), avec('droite-courte')]
    expect(poseDe(longues, cat, debout, 40).pose?.rotation).toBe(90)
    // Seul, il se poserait en travers ; monté à la place de l'autre, il reste debout.
    expect(poseDe(courtes, cat, debout, 40).pose?.rotation).toBe(0)
    expect(poseDe(courtes, cat, debout, 40, longues).pose?.rotation).toBe(90)
    // L'inverse : le sens d'origine ne tient plus, on tourne.
    expect(poseDe(longues, cat, debout, 40, courtes).pose?.rotation).toBe(90)
  })
  it('dessine des boucles qui se montent et tiennent autour de la table', () => {
    const l = boucles(CAISSE_50, cat, salon, 40)
    expect(l.length).toBeGreaterThan(0)
    for (const c of l) {
      expect(valider(c, cat, CAISSE_50, { tol: TOLERANCE_DEFAUT, largeur: 40, piece: salon }).ok).toBe(true)
      expect(libre(c, salon, placerAutour(c, cat, salon, 40)!)).toBe(true)
    }
    expect(boucles({ 'courbe-grande': 7, 'droite-longue': 20 }, cat, salon, 40)).toEqual([])
    expect(boucles(CAISSE_50, cat, piece(3000, 4000, []), 40)).toEqual([])
  })
  it('une des idées fait le tour de la table, dès le premier lot, quelle que soit la graine', () => {
    for (const graine of [1, 2, 3, 4]) {
      const lot = proposer(CAISSE_50, cat, { graine, essais: 2500, nombre: 6, largeur: 40, piece: salon })
      expect(lot).toHaveLength(6)
      expect(new Set(lot.map((p) => p.circuit.id)).size).toBe(6)
      expect(lot.some((p) => meubleEntoure(p.circuit, cat, salon, poserDansLaPiece(p.circuit, cat, salon, 40)!)), `graine ${graine}`).toBe(true)
    }
  })
  it('ne rend jamais un tour écarté, et ne casse rien quand la caisse est trop petite', () => {
    const opt = { graine: 1, essais: 2500, nombre: 6, largeur: 40, piece: salon }
    const tours = boucles(CAISSE_50, cat, salon, 40)
    const premier = proposer(CAISSE_50, cat, opt).find((p) => placerAutour(p.circuit, cat, salon, 40))!
    expect(tours.length).toBeGreaterThan(1)
    expect(proposer(CAISSE_50, cat, { ...opt, ecartes: [premier.circuit.id] }).map((p) => p.circuit.id)).not.toContain(premier.circuit.id)
    expect(proposer(CAISSE_20, cat, opt).length).toBeGreaterThan(0)
  })
  it('reste rapide avec douze meubles et une grosse caisse', () => {
    const plein = piece(6000, 6000, Array.from({ length: 12 }, (_, i): [GenreMeuble, number, number, number, number] => ['table', 300 + (i % 4) * 1400, 300 + Math.floor(i / 4) * 1900, 1100, 1000]))
    const t = performance.now()
    boucles(caisses50(10), cat, plein, 40)
    expect(performance.now() - t).toBeLessThan(3000)
  })
  it('dit quel meuble', () => {
    expect(phraseTour(salon.meubles[0]!)).toBe('Il fait le tour de la table.')
    expect(phraseTour({ ...salon.meubles[0]!, genre: 'canape' })).toBe('Il fait le tour du canapé.')
  })
})
