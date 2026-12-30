import { describe, expect, it } from 'vitest'
import { bilan, caisseAtelier, completer, dernierBloc, elementsDuGeste, gestesMaison, PALETTE, PALETTE_MAISON, possibilites, versGestes } from '../../src/domaine/atelier'
import { compter, type Circuit, type Element } from '../../src/domaine/circuit'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { assainir } from '../../src/domaine/sauvegarde'
import { proposer } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

/** L'atelier pose à la main les pièces de la maison (issue 347). */

const cat = indexer(catalogue(COTES_DEFAUT))
const tous = [...PALETTE, ...PALETTE_MAISON]
const e = (piece: string, sens?: 1 | -1): Element => (sens ? { piece, sens } : { piece })
const G = e('courbe-grande', 1)
const L = e('droite-longue')
const C = e('droite-courte')
const M = e('rampe', 1)
const N = e('rampe', -1)
const P = e('passage-a-niveau')
const rep = (x: Element, n: number) => Array<Element>(n).fill(x)
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })

const MAISON: Inventaire = {
  'droite-longue': 10, 'droite-courte': 10, 'courbe-grande': 16, 'courbe-petite': 10, rampe: 2, pilier: 4,
  'droite-240': 2, 'droite-108': 2, 'droite-72': 2, 'droite-54-trous': 1, 'droite-54-tenons': 1, 'aiguillage-gauche': 1, 'aiguillage-droit': 1,
  'passage-a-niveau': 1, 'clochette-brio': 1, 'pont-arcs': 1, 'grand-pont': 1, 'aiguillage-y': 1, 'aiguillage-y-boutons': 1, 'plaque-tournante': 1,
}
const choix = (els: Element[], inv = MAISON) => possibilites(els, inv, cat, false, tous)
const de = (els: Element[], cle: string, inv = MAISON) => choix(els, inv).find((p) => p.geste.cle === cle)!

describe('les pièces de la maison dans l’atelier', () => {
  it('chaque rail du catalogue a son geste', () => {
    const poses = new Set(tous.flatMap(elementsDuGeste).map((x) => x.piece))
    for (const p of cat.values()) if (p.voie) expect([...poses], p.id).toContain(p.id)
    expect(new Set(tous.map((g) => g.cle)).size).toBe(tous.length)
    expect(new Set(tous.map((g) => g.court)).size).toBe(tous.length)
  })

  it('le second tiroir ne montre que ce que la caisse contient, les paires entières seulement', () => {
    expect(gestesMaison({ 'droite-longue': 4 })).toEqual([])
    expect(gestesMaison({ 'passage-a-niveau': 1, 'aiguillage-y': 2 }).map((g) => g.cle)).toEqual(['P'])
    expect(gestesMaison({ 'aiguillage-y': 1, 'aiguillage-y-boutons': 1 }).map((g) => g.cle)).toEqual(['HF'])
    // Caisse vide : tout est permis.
    const libre = caisseAtelier({}, cat)
    expect(gestesMaison(libre.inventaire)).toHaveLength(PALETTE_MAISON.length)
  })

  it('les Y et les mini-droites se posent et se retirent à deux', () => {
    expect(de([], 'HF').elements.map((x) => x.piece)).toEqual(['aiguillage-y-boutons', 'aiguillage-y'])
    expect(de([], 'eE').elements.map((x) => x.piece)).toEqual(['droite-54-trous', 'droite-54-tenons'])
    const pose = de([L], 'HF').elements
    expect(dernierBloc([L, ...pose])).toBe(2)
    expect(dernierBloc([L, C])).toBe(1)
    expect(dernierBloc([])).toBe(1)
    expect(de(pose, 'HF').raison).toBe('Il n’y en a plus dans la caisse')
  })

  it('en haut du pont, seules les deux droites ordinaires', () => {
    for (const g of PALETTE_MAISON) expect(de([M], g.cle).raison, g.nom).toBe('Pas cette pièce en haut du pont')
    expect(de([M], 'L').possible).toBe(true)
    expect(bilan([M, P, N], cat, 40).etat).toBe('impossible')
  })

  it('une pièce à dessin ne se pose pas contre une rampe', () => {
    expect(de([M, N], 'P').raison).toBe('Pas juste après une rampe')
    expect(de([P], 'M').raison).toBe('Pas de rampe après cette pièce')
    // Une droite nue, elle, va où elle veut.
    expect(de([M, N], 'U').possible).toBe(true)
    expect(bilan([P, M, L, N], cat, 40).etat).toBe('rampe')
    // La boucle refermée : la dernière pièce touche la première.
    const boucle = (fin: Element) => [M, N, ...rep(G, 4), L, L, e('droite-240'), ...rep(G, 4), fin]
    expect(bilan(boucle(e('droite-240')), cat, 40).etat).toBe('ferme')
    expect(bilan(boucle(e('grand-pont')), cat, 40).etat).toBe('rampe')
  })

  it('une route ne déborde pas sur une autre voie', () => {
    // Une petite droite à droite, puis presque un tour complet à gauche : la voie revient frôler la première pièce.
    const retour = [e('courbe-petite', -1), ...rep(G, 7), e('courbe-petite', 1)]
    expect(bilan([e('droite-108'), ...retour], cat, 40).etat).toBe('ouvert')
    expect(bilan([P, ...retour], cat, 40).etat).toBe('deborde')
    // Une boucle ordinaire laisse toute la place.
    expect(bilan([e('plaque-tournante'), ...rep(G, 4), C, ...rep(G, 4)], cat, 40).etat).toBe('ferme')
  })

  it('tout circuit des idées se refait à la main, et l’atelier le dit fermé', () => {
    const vues = new Set<string>()
    for (let graine = 1; graine <= 12; graine++) {
      for (const p of proposer(MAISON, cat, { graine, essais: 2500, nombre: 6, largeur: 40 })) {
        // Le croisement en Y repasse sur ses Y : l'atelier ne sait pas le faire, et sa fiche n'y mène pas (lot 255).
        if (p.famille === 'croisement') continue
        const els = p.circuit.elements
        els.forEach((x) => vues.add(x.piece))
        for (let i = 0; i < els.length; ) {
          const posees = els.slice(0, i)
          const g = choix(posees).find((c) => c.elements.every((y, k) => y.piece === els[i + k]?.piece && y.sens === els[i + k]?.sens))
          expect(g, `${p.circuit.id} rang ${i}`).toBeDefined()
          expect(g!.raison, `${p.circuit.id} rang ${i} ${els[i]!.piece}`).toBeNull()
          i += g!.elements.length
        }
        expect(bilan(els, cat, 40, TOLERANCE_DEFAUT, 2).etat, p.circuit.id).toBe('ferme')
      }
    }
    for (const id of ['grand-pont', 'aiguillage-y', 'plaque-tournante', 'droite-240']) expect([...vues]).toContain(id)
  }, 60_000)

  it('« Finir tout seul » puise dans la maison quand les rails de base n’y suffisent pas', () => {
    const inv: Inventaire = { 'courbe-grande': 8, 'droite-108': 2 }
    const debut = [e('droite-108'), ...rep(G, 4)]
    const suite = completer(debut, inv, cat, { largeur: 40 })!
    expect(suite).not.toBeNull()
    expect(compter(circuit([...debut, ...suite]))['droite-108']).toBe(2)
    expect(valider(circuit([...debut, ...suite]), cat, inv, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok).toBe(true)
  })

  it('« Finir tout seul » pose les Y à deux, dans leur ordre', () => {
    const inv: Inventaire = { 'courbe-grande': 8, 'aiguillage-y': 2, 'aiguillage-y-boutons': 2 }
    const debut = [e('aiguillage-y-boutons'), e('aiguillage-y'), ...rep(G, 4)]
    const suite = completer(debut, inv, cat, { largeur: 40 })!
    expect(suite.map((x) => x.piece).filter((x) => x.startsWith('aiguillage'))).toEqual(['aiguillage-y-boutons', 'aiguillage-y'])
  })

  it('le brouillon gardé sur l’appareil garde les pièces de la maison', () => {
    const elements = tous.flatMap(elementsDuGeste)
    const lu = assainir({ brouillon: { elements: [...elements, e('arbre'), e('tunnel')], nom: 'x', origine: 'HFOQ' } })
    expect(lu.brouillon?.elements).toEqual(elements)
    expect(lu.brouillon?.origine).toBe('HFOQ')
  })
})

describe('« Modifier ce circuit » garde les pièces de la maison (issue 741)', () => {
  it('le grand pont reste un grand pont, et la boucle reste fermée', () => {
    let essayes = 0
    for (let graine = 1; graine <= 12; graine++) {
      for (const p of proposer(MAISON, cat, { graine, essais: 2500, nombre: 6, largeur: 40, voulu: { 'grand-pont': 1 } })) {
        essayes++
        const gestes = versGestes(p.circuit.elements)
        expect(gestes, p.circuit.id).toEqual(p.circuit.elements)
        expect(bilan(gestes, cat, 40, TOLERANCE_DEFAUT, 2).etat, p.circuit.id).toBe('ferme')
      }
    }
    expect(essayes).toBeGreaterThanOrEqual(36)
  }, 60_000)
})
