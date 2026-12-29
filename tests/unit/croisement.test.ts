import { describe, expect, it } from 'vitest'
import { avancer, type Element, type Pose } from '../../src/domaine/circuit'
import { avancerAuCroisement, croisement, placerAuCroisement, poseDuTrain, surLesY, type Croisement } from '../../src/domaine/croisement'
import { ecartDevant } from '../../src/domaine/deux-trains'
import { catalogue, COFFRETS, COTES_BRIO, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'

const cat = indexer(catalogue(COTES_DEFAUT))
const CINQUANTE = COFFRETS.find((c) => c.id === 'lillabo-50')!.contenu
const manque = (c: Croisement, inv: Inventaire) => Object.fromEntries(Object.entries(c.besoin).flatMap(([id, n]) => (n > (inv[id] ?? 0) ? [[id, n - (inv[id] ?? 0)]] : [])))
const bout = (els: Element[], depart: Pose) => els.reduce((p, e) => avancer(p, e, cat), depart)
const nombre = (els: Element[], id: string) => els.filter((e) => e.piece === id).length

describe('le croisement en Y', () => {
  it('se monte avec le coffret de 50 rails, sans rien ajouter', () => {
    const c = croisement(cat, CINQUANTE)!
    expect(manque(c, CINQUANTE)).toEqual({})
    expect(c.besoin).toMatchObject({ 'aiguillage-y': 1, 'aiguillage-y-boutons': 1 })
  })

  it('chaque boucle part de la voie du haut et revient dans celle du bas, à 8 mm près', () => {
    const c = croisement(cat, CINQUANTE)!
    const droite = bout(c.droite, { x: 144, y: 20.5, z: 0, cap: 0 })
    expect(Math.hypot(droite.x - 144, droite.y + 20.5)).toBeLessThanOrEqual(8)
    expect(droite.cap).toBeCloseTo(-180)
    const gauche = bout(c.gauche, { x: -144, y: 20.5, z: 0, cap: 180 })
    expect(Math.hypot(gauche.x + 144, gauche.y + 20.5)).toBeLessThanOrEqual(8)
    expect(gauche.cap).toBeCloseTo(360)
  })

  it('s’emboîte : une seule mini-droite par boucle, à deux creux du côté des boutons, à deux boutons de l’autre', () => {
    const c = croisement(cat, CINQUANTE)!
    expect([nombre(c.droite, 'droite-54-trous'), nombre(c.droite, 'droite-54-tenons')]).toEqual([1, 0])
    expect([nombre(c.gauche, 'droite-54-trous'), nombre(c.gauche, 'droite-54-tenons')]).toEqual([0, 1])
  })

  it('le train change de voie à chaque passage : arrivé à droite, il ressort à gauche', () => {
    const c = croisement(cat, CINQUANTE)!
    for (const [debut, fin] of c.passages) {
      const entree = poseDuTrain(c, cat, debut)
      const sortie = poseDuTrain(c, cat, fin - 0.01)
      expect(entree.y).toBeCloseTo(-20.5, 0)
      expect(sortie.y).toBeCloseTo(20.5, 0)
      expect(sortie.x).toBeCloseTo(-entree.x, 0)
    }
  })

  it('le chemin ne saute nulle part de plus de 8 mm', () => {
    const c = croisement(cat, CINQUANTE)!
    for (let d = 0; d < c.tour; d += 5) {
      const a = poseDuTrain(c, cat, d)
      const b = poseDuTrain(c, cat, d + 5)
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(13.1)
    }
  })

  it('à une caisse trop courte, dit ce qui manque et rien de plus', () => {
    const sansY = { ...CINQUANTE, 'aiguillage-y': 0 }
    expect(manque(croisement(cat, sansY)!, sansY)).toEqual({ 'aiguillage-y': 1 })
    const vide = croisement(cat, {})!
    expect(manque(vide, {})).toEqual(vide.besoin)
  })

  it('deux petites courbes remplacent une grande qui manque', () => {
    const c = croisement(cat, { ...CINQUANTE, 'courbe-grande': 12 })!
    expect(c.besoin['courbe-petite']).toBeUndefined()
    const d = croisement(cat, CINQUANTE)!
    expect([d.besoin['courbe-grande'], d.besoin['courbe-petite']]).toEqual([10, 4])
  })

  it('avec d’autres mesures, il se referme encore, ou n’est pas proposé', () => {
    for (const cotes of [COTES_BRIO, { ...COTES_DEFAUT, droiteLongue: 203 }, { ...COTES_DEFAUT, angleGrande: 40 }]) {
      const autre = indexer(catalogue(cotes))
      const c = croisement(autre, CINQUANTE)
      if (!c) continue
      const p = c.droite.reduce((q, e) => avancer(q, e, autre), { x: c.demi, y: 20.5, z: 0, cap: 0 })
      expect(Math.hypot(p.x - c.demi, p.y + 20.5)).toBeLessThanOrEqual(8)
    }
    expect(croisement(indexer(catalogue({ ...COTES_DEFAUT, angleGrande: 40 })), CINQUANTE)).toBeNull()
  })
})

describe('deux trains au croisement', () => {
  const c = croisement(cat, CINQUANTE)!
  /** Deux minutes, image par image. */
  const rouler = (voir: (e: NonNullable<ReturnType<typeof placerAuCroisement>>) => void, dt = 1 / 30) => {
    let e = placerAuCroisement(c)!
    for (let t = 0; t < 120; t += dt) {
      e = avancerAuCroisement(c, e, 150, dt)
      voir(e)
    }
    return e
  }

  it('ne sont jamais tous les deux sur les Y, et ne se touchent jamais', () => {
    for (const dt of [1 / 60, 0.1]) {
      rouler((e) => {
        expect(e.deux.trains.filter((t) => surLesY(c, t)).length).toBeLessThan(2)
        for (const i of [0, 1] as const) expect(ecartDevant(e.deux, i)).toBeGreaterThan(30)
      }, dt)
    }
  })

  it('passent chacun à leur tour, encore et encore : aucun ne reste bloqué', () => {
    const depart = placerAuCroisement(c)!
    const fin = rouler(() => {})
    for (const i of [0, 1] as const) expect(fin.deux.trains[i].distance - depart.deux.trains[i].distance).toBeGreaterThan(2 * c.tour)
  })

  it('au premier passage, l’un attend juste devant les Y pendant que l’autre sort à côté', () => {
    let attendu = false
    rouler((e) => {
      const autre = e.passe === 0 ? 1 : 0
      if (e.passe !== null && e.deux.trains[autre].marche === 'attend' && surLesY(c, e.deux.trains[e.passe])) attendu = true
    })
    expect(attendu).toBe(true)
  })
})
