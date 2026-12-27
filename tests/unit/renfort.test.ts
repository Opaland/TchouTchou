import { describe, expect, it } from 'vitest'
import { additionner, catalogue, COFFRETS, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { renfort } from '../../src/domaine/renfort'
import { avecPromis, proposer } from '../../src/domaine/solveur'
import { manquantes, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const BASE = COFFRETS.find((c) => c.id === 'lillabo-20')!.contenu
const opt = { essais: 800, largeur: 40 }

/** Tout ce que la caisse donne en quelques lots : ce qu'une famille a vu quand l'écran dit « déjà vu ». */
function epuiser(inv: Inventaire): string[] {
  const vus: string[] = []
  for (let graine = 1; graine <= 6; graine++) {
    for (const p of proposer(inv, cat, { graine, essais: 2500, nombre: 6, largeur: 40, dejaVus: [...vus] })) if (!vus.includes(p.circuit.id)) vus.push(p.circuit.id)
  }
  return vus
}

describe('« Avec deux rails de plus » : ce qui ouvrirait de nouveaux circuits', () => {
  it('le coffret de base épuisé : deux pièces au plus, et un exemple qui se monte avec elles, pas sans', () => {
    const dejaVus = epuiser(BASE)
    const r = renfort(BASE, cat, { ...opt, dejaVus })!
    expect(Object.values(r.ajout).reduce((s, q) => s + q, 0)).toBeLessThanOrEqual(2)
    expect(r.nouveaux).toBeGreaterThanOrEqual(5)
    const manque = manquantes(r.exemple.circuit, cat, BASE)
    expect(Object.keys(manque).length).toBeGreaterThan(0)
    for (const [id, q] of Object.entries(manque)) expect(q, id).toBeLessThanOrEqual(r.ajout[id] ?? 0)
    expect(valider(r.exemple.circuit, cat, additionner(BASE, r.ajout), { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok).toBe(true)
    expect(dejaVus).not.toContain(r.exemple.circuit.id)
  })

  it('l’exemple est d’une forme jamais montrée quand il y en a une', () => {
    const recentes = ['papillon', 'serpent', 'colline', 'stade']
    expect(recentes).toContain(renfort(BASE, cat, { ...opt, dejaVus: epuiser(BASE) })!.exemple.famille)
    expect(recentes).not.toContain(renfort(BASE, cat, { ...opt, dejaVus: epuiser(BASE), recentes })!.exemple.famille)
  })

  it('un circuit que la caisse sait déjà faire ne compte pas comme nouveau, même jamais montré', () => {
    // Rien n'a encore été montré : sans ce tri, l'ovale de tous les jours passerait pour une nouveauté.
    const inv: Inventaire = { 'courbe-grande': 12, 'droite-longue': 6, 'droite-courte': 4 }
    const r = renfort(inv, cat, opt)!
    expect(Object.keys(manquantes(r.exemple.circuit, cat, inv)).length).toBeGreaterThan(0)
    const lots = [1, 2, 3].flatMap((graine) => proposer(additionner(inv, r.ajout), cat, { ...opt, graine, nombre: 6 }))
    const neufs = new Set(lots.filter((p) => Object.keys(manquantes(p.circuit, cat, inv)).length > 0).map((p) => p.circuit.id))
    expect(r.nouveaux).toBe(neufs.size)
  })

  it('la même caisse a toujours la même réponse', () => {
    expect(renfort(BASE, cat, opt)).toEqual(renfort(BASE, cat, opt))
  })

  it('huit petites courbes et rien d’autre : deux pièces ne ferment aucun tour, on ne promet rien', () => {
    expect(renfort({ 'courbe-petite': 8 }, cat, opt)).toBeNull()
  })

  it('un pont sans rien pour le porter : c’est l’appui qui est proposé, pas des rails', () => {
    const inv: Inventaire = { 'courbe-grande': 8, 'droite-longue': 2, rampe: 2 }
    const vus = epuiser(inv)
    const r = renfort(inv, cat, { ...opt, dejaVus: vus })!
    expect(['pilier', 'tunnel']).toContain(Object.keys(r.ajout)[0])
    expect(r.exemple.avecPont).toBe(true)
  })

  it('le circuit promis ouvre le lot suivant, une seule fois, sans l’allonger', () => {
    const r = renfort(BASE, cat, { ...opt, dejaVus: epuiser(BASE) })!
    const lot = proposer(additionner(BASE, r.ajout), cat, { graine: 9, essais: 800, nombre: 6, largeur: 40 })
    const avec = avecPromis(lot, r.exemple)
    expect(avec[0]).toBe(r.exemple)
    expect(avec).toHaveLength(lot.length)
    expect(avecPromis(avec, r.exemple).map((p) => p.circuit.id)).toEqual(avec.map((p) => p.circuit.id))
    expect(avecPromis(lot, null)).toBe(lot)
  })

  it('une très grosse caisse n’est jamais épuisée : on ne fait pas attendre pour rien', () => {
    expect(renfort({ 'courbe-grande': 160, 'droite-longue': 100 }, cat, opt)).toBeNull()
  })
})
