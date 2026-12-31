import { describe, expect, it } from 'vitest'
import { bilan, type Bilan } from '../../src/domaine/bilan'
import { additionner, catalogue, COFFRETS, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { direBilan } from '../../src/vues/direBilan'
import { caisses50 } from './caisses'

const cat = indexer(catalogue(COTES_DEFAUT))
const opt = { essais: 1500, largeur: 40 }
const de = (inv: Inventaire) => bilan(inv, cat, opt)
const dort = (b: Bilan, id: string) => b.dorment.find((d) => d.id === id)
/** Les espaces insécables gênent la lecture des tests. */
const lisible = (t: string | null) => t?.replace(/[\u00a0\u202f]/g, ' ') ?? null

describe('le bilan de la caisse', () => {
  it('un surplus de grandes courbes : il dit combien restent de côté', () => {
    const b = de({ 'courbe-grande': 26, 'droite-courte': 4 })
    expect(b.record).toBe(28)
    expect(dort(b, 'courbe-grande')).toEqual({ id: 'courbe-grande', ai: 26, sert: 24 })
    expect(dort(b, 'droite-courte')).toBeUndefined()
    expect(lisible(direBilan(b).dorment[0]!.phrase)).toBe('2 sur 26 grandes courbes : aucun circuit essayé n’en prend plus de 24.')
  })

  it('le coffret de base sert tout entier : rien ne dort, rien ne bloque', () => {
    const b = de(COFFRETS[0]!.contenu)
    expect(b).toMatchObject({ record: 16, voie: 16, dorment: [], blocage: null, sansEffet: [] })
    expect(lisible(direBilan(b).bloque)).toBe('Rien : tout peut servir à la fois.')
  })

  it('ce qui bloque se vérifie : avec l’ajout annoncé, le moteur trouve bien ce grand circuit', () => {
    const inv = COFFRETS[2]!.contenu
    const b = de(inv)
    expect(b.blocage).not.toBeNull()
    const { ajout, rails, reveille } = b.blocage!
    const trouve = [1, 2].flatMap((graine) => proposer(additionner(inv, ajout), cat, { ...opt, graine, nombre: 6, grand: true }))
    expect(Math.max(...trouve.map((p) => p.rails))).toBe(rails)
    expect(reveille).toBe(rails - b.record - Object.values(ajout).reduce((s, n) => s + n, 0))
    expect(reveille).toBeGreaterThan(0)
    // Ce qui bloque n'est jamais dit aussi « sans effet ».
    expect(b.sansEffet).not.toContain(Object.keys(ajout)[0])
  })

  it('quatre courbes : aucun circuit, et ce sont les courbes qui manquent', () => {
    const b = de({ 'courbe-grande': 4 })
    expect(b).toMatchObject({ essayes: 0, record: 0, blocage: { ajout: { 'courbe-grande': 4 }, rails: 8 } })
    const dit = direBilan(b)
    expect(lisible(dit.bloque)).toBe('Avec 4 grandes courbes de plus, un premier circuit se referme : 8 rails.')
    // Sans circuit pour comparer, on n'accuse aucune pièce de dormir.
    expect(dit.dorment).toEqual([])
  })

  it('une montagne de droites : en ajouter encore ne change rien', () => {
    const b = de({ 'courbe-grande': 20, 'droite-longue': 480 })
    expect(dort(b, 'droite-longue')!.ai - dort(b, 'droite-longue')!.sert).toBeGreaterThan(400)
    expect(b.sansEffet).toContain('droite-longue')
  })

  it('des rampes sans pilier, un Y sans son partenaire : la raison sûre est dite', () => {
    const b = de({ 'courbe-grande': 12, 'droite-longue': 6, rampe: 2, 'aiguillage-y': 1 })
    expect(dort(b, 'rampe')?.raison).toContain('la caisse n’en a pas')
    expect(dort(b, 'aiguillage-y')?.raison).toContain('Y à deux boutons')
  })

  it('ce que « Je veux… » sait employer ne dort pas : quatre Y, dix rampes, toutes les grandes courbes', () => {
    const inv: Inventaire = { 'droite-240': 5, 'droite-longue': 22, 'droite-courte': 19, 'droite-108': 5, 'droite-72': 2, 'droite-54-trous': 2, 'droite-54-tenons': 2, 'courbe-grande': 48, 'courbe-petite': 22, rampe: 10, pilier: 12, 'pont-arcs': 1, 'grand-pont': 1, tunnel: 20, 'aiguillage-gauche': 3, 'aiguillage-droit': 3, 'aiguillage-y': 4, 'aiguillage-y-boutons': 4, 'passage-a-niveau': 1, 'clochette-brio': 1, 'plaque-tournante': 1, gare: 1, arbre: 6 }
    const b = de(inv)
    expect(b.dorment.filter((d) => d.id !== 'pilier')).toEqual([])
  }, 60_000)

  it.each([[4, 24, 18, 8, 6], [6, 40, 30, 12, 8]])('une caisse moyenne avec %i rampes : elles entrent toutes dans un plus grand circuit, elles ne dorment pas', (rampes, grandes, longues, petites, piliers) => {
    const inv: Inventaire = { 'courbe-grande': grandes, 'droite-longue': longues, 'droite-courte': petites, 'courbe-petite': petites, rampe: rampes, pilier: piliers, 'aiguillage-gauche': 3, 'aiguillage-droit': 3, 'passage-a-niveau': 1 }
    expect(dort(de(inv), 'rampe')).toBeUndefined()
  }, 60_000)

  it('dans une très grosse caisse aussi : dix rampes et vingt très grandes droites trouvent leur place', () => {
    const b = de({ 'courbe-grande': 200, 'courbe-petite': 60, 'droite-longue': 120, 'droite-courte': 90, rampe: 10, pilier: 10, 'droite-240': 20 })
    for (const id of ['rampe', 'droite-240']) expect(dort(b, id), id).toBeUndefined()
  }, 60_000)

  it('une mini-droite sans sa partenaire a son explication', () => {
    const base = { 'courbe-grande': 12, 'droite-longue': 6 }
    expect(dort(de({ ...base, 'droite-54-trous': 2 }), 'droite-54-trous')?.raison).toContain('mini-droite à deux boutons')
    expect(dort(de({ ...base, 'droite-54-tenons': 1 }), 'droite-54-tenons')?.raison).toContain('mini-droite à deux creux')
  })

  it('ni la gare, ni l’arbre, ni le tunnel ne « dorment »', () => {
    const b = de({ ...caisses50(1), gare: 3, arbre: 9, tunnel: 12 })
    for (const id of ['gare', 'arbre', 'tunnel']) expect(dort(b, id)).toBeUndefined()
  })

  it('cinq cents rails, et la caisse la plus grosse possible : le calcul reste borné', () => {
    const debut = performance.now()
    const b = de({ 'courbe-grande': 200, 'courbe-petite': 60, 'droite-longue': 120, 'droite-courte': 90, rampe: 10, pilier: 10, 'droite-240': 20 })
    expect(b.record).toBeGreaterThan(300)
    const enorme = de(Object.fromEntries([...cat.keys()].map((id) => [id, 999])))
    expect(enorme).toMatchObject({ tropGrosse: true, blocage: null, sansEffet: [] })
    // Six secondes ici : la marge est pour une machine de test chargée.
    expect(performance.now() - debut).toBeLessThan(60_000)
  }, 90_000)

  it('la même caisse a toujours le même bilan, et l’écran ne parle jamais d’acheter', () => {
    const inv = caisses50(1)
    const b = de(inv)
    expect(de(inv)).toEqual(b)
    for (const x of [b, de({ 'courbe-grande': 4 }), de({ 'courbe-grande': 26, 'droite-courte': 4 })]) expect(JSON.stringify(direBilan(x))).not.toMatch(/achet|achat|boutique|magasin/i)
  })
})
