import { describe, expect, it } from 'vitest'
import { creerAlea } from '../../src/domaine/alea'
import { avancer, longueurElement, type Element, type Pose } from '../../src/domaine/circuit'
import { allureAuCroisement, avancerAuCroisement, croisement, placerAuCroisement, poseDuTrain, surLesY, type Croisement } from '../../src/domaine/croisement'
import { ecartDevant } from '../../src/domaine/deux-trains'
import { catalogue, COFFRETS, COTES_BRIO, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { seCroise } from '../../src/domaine/validation'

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

  it('choisit les droites que la caisse a : sans droite longue, il se monte quand même', () => {
    const sans = { ...CINQUANTE, 'droite-longue': 0 }
    expect(manque(croisement(cat, sans)!, sans)).toEqual({})
  })

  it('de chaque côté, un train a la place d’attendre à côté de l’autre voie', () => {
    const c = croisement(cat, CINQUANTE)!
    for (const boucle of [c.droite, c.gauche]) {
      const bas = boucle.slice(boucle.map((e) => e.piece.startsWith('courbe')).lastIndexOf(true) + 1)
      expect(bas.reduce((s, e) => s + longueurElement(e, cat), 0)).toBeGreaterThanOrEqual(140)
    }
  })

  it('aucune boucle ne se chevauche elle-même, quelle que soit la droite qui manque', () => {
    for (const absente of ['droite-courte', 'droite-longue', 'droite-240', 'droite-108']) {
      const c = croisement(cat, { ...CINQUANTE, [absente]: 0 })!
      for (const elements of [c.droite, c.gauche]) expect(seCroise({ id: '', nom: '', elements }, cat, 40)).toBe(false)
    }
  })

  it('une petite courbe seule, ou d’un autre angle que la moitié d’une grande, n’en remplace aucune', () => {
    const seule = { ...CINQUANTE, 'courbe-petite': 1 }
    expect(croisement(cat, seule)!.besoin['courbe-petite']).toBeUndefined()
    const autre = indexer(catalogue({ ...COTES_DEFAUT, anglePetite: 30 }))
    expect(croisement(autre, CINQUANTE)!.besoin['courbe-petite']).toBeUndefined()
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

  it('ne se touchent pas : mesuré sur leurs places, sans se fier à la règle des Y', () => {
    // Le centre de chaque véhicule : 62 mm entre la locomotive et son wagon. Côte à côte, les voies sont à 41 mm.
    rouler((e) => {
      const [a, b] = e.deux.trains.map((t) => [0, 62].map((r) => poseDuTrain(c, cat, t.distance - r)))
      for (const p of a!) for (const q of b!) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(38)
    }, 0.0171)
  })

  it('au départ, sont déjà en vue sur le dessin de près', () => {
    for (const t of placerAuCroisement(c)!.deux.trains) expect(Math.abs(poseDuTrain(c, cat, t.distance).x)).toBeLessThan(300)
  })

  it('à une cadence irrégulière, celle d’un vrai téléphone, non plus', () => {
    for (const cadence of [30, 60, 120]) {
      let e = placerAuCroisement(c)!
      const alea = creerAlea(cadence)
      for (let t = 0; t < 120; ) {
        const dt = 1 / cadence + (alea() - 0.5) * 0.002
        t += dt
        e = avancerAuCroisement(c, e, 150, dt)
        expect(e.deux.trains.filter((x) => surLesY(c, x)).length).toBeLessThan(2)
      }
    }
  })

  it('le passage ne change pas de main quand le nez vient juste d’entrer', () => {
    const depart = placerAuCroisement(c)!
    // Le nez à un demi-millimètre passé la limite, 40 mm avant les Y.
    const [a, b] = depart.deux.trains
    const entre = { ...a, distance: c.tour - 40 - a.avant + 0.5, vitesse: 150 }
    const e = avancerAuCroisement(c, { deux: { ...depart.deux, trains: [entre, b] }, passe: 0 }, 150, 1 / 60)
    expect(e.passe).toBe(0)
  })

  it('passent chacun à leur tour, encore et encore : aucun ne reste bloqué', () => {
    const depart = placerAuCroisement(c)!
    const fin = rouler(() => {})
    for (const i of [0, 1] as const) expect(fin.deux.trains[i].distance - depart.deux.trains[i].distance).toBeGreaterThan(2 * c.tour)
  })

  it('pressent le pas au large, et sont revenus à « doucement » quand on les revoit près des Y', () => {
    let e = placerAuCroisement(c)!
    let vite = false
    for (let t = 0; t < 120; t += 1 / 60) {
      e = avancerAuCroisement(c, e, allureAuCroisement(c, e), 1 / 60)
      for (const x of e.deux.trains) {
        const p = poseDuTrain(c, cat, x.distance)
        if (x.vitesse > 300) vite = true
        if (Math.abs(p.x) < 370 && Math.abs(p.y) < 130) expect(x.vitesse).toBeLessThanOrEqual(230)
      }
      expect(e.deux.trains.filter((x) => surLesY(c, x)).length).toBeLessThan(2)
    }
    expect(vite).toBe(true)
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
