import { describe, expect, it } from 'vitest'
import { type Circuit, type Element } from '../../src/domaine/circuit'
import { approcher, VITESSES } from '../../src/domaine/conduite'
import {
  avancerDeuxTrains,
  composerDeuxTrains,
  ECART_SECURITE,
  ecartDevant,
  encombrement,
  MAX_VEHICULES_A_DEUX,
  placerDeuxTrains,
  preparerDeuxTrains,
  type CompositionDeuxTrains,
  type EtatDeuxTrains,
} from '../../src/domaine/deux-trains'
import { MARGE_TRAIN, type GenreVehicule, type Materiel } from '../../src/domaine/materiel'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'

const m = (locomotive: number, wagon: number, voiture: number): Materiel => ({ locomotive, wagon, voiture })
const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
const courbes = (n: number, sens: 1 | -1 = 1): Element[] => Array.from({ length: n }, () => ({ piece: 'courbe-grande', sens }))
const ROND = circuit(courbes(8))
/** Deux boucles qui se recoupent à plat : un huit sans pont. */
const HUIT_A_PLAT = circuit([...courbes(8, 1), ...courbes(8, -1)])
const LARGE = 40
const GRAND = 10_000
const trains = (c: CompositionDeuxTrains) => {
  if (!c.possible) throw new Error(c.raison)
  return c.trains
}
const compte = (t: GenreVehicule[][], g: GenreVehicule) => t.flat().filter((x) => x === g).length

describe('deux trains : seulement avec ce que la caisse contient', () => {
  it('avec une seule locomotive comptée, ou aucune, il n’y a pas de second train', () => {
    for (const n of [0, 1]) expect(composerDeuxTrains(m(n, 4, 4), ['electrique', 'vapeur'], GRAND)).toEqual({ possible: false, raison: 'locomotives' })
    expect(composerDeuxTrains(m(2, 0, 0), ['electrique', 'vapeur'], GRAND).possible).toBe(true)
  })
  it('les wagons et les voitures comptés sont partagés, jamais recopiés', () => {
    const t = trains(composerDeuxTrains(m(2, 3, 1), ['electrique', 'vapeur'], GRAND))
    expect(compte(t, 'locomotive')).toBe(2)
    expect(compte(t, 'wagon')).toBe(3)
    expect(compte(t, 'voiture')).toBe(1)
    expect(t.map((x) => x.length)).toEqual([3, 3])
  })
  it('sans wagon compté, deux locomotives roulent seules', () => {
    expect(trains(composerDeuxTrains(m(2, 0, 0), ['electrique', 'diesel'], GRAND))).toEqual([['locomotive'], ['locomotive']])
  })
  it('une rame indivisible garde ses véhicules et laisse tous les wagons à l’autre train', () => {
    const t = trains(composerDeuxTrains(m(2, 3, 0), ['tramtrain', 'vapeur'], GRAND))
    expect(t[0]).toEqual(['locomotive', 'voiture', 'voiture', 'voiture'])
    expect(t[1]).toEqual(['locomotive', 'wagon', 'wagon', 'wagon'])
  })
  it('jamais plus de véhicules à l’écran que le téléphone n’en porte', () => {
    for (const modeles of [['electrique', 'vapeur'], ['tramtrain', 'vapeur'], ['tramtrain', 'tramtrain']] as const) {
      const t = trains(composerDeuxTrains(m(2, 20, 20), [...modeles], GRAND))
      expect(t.flat().length).toBeLessThanOrEqual(MAX_VEHICULES_A_DEUX)
    }
  })
  it('huit véhicules en tout, pas un de moins quand la caisse les a', () => {
    expect(MAX_VEHICULES_A_DEUX).toBe(8)
    expect(trains(composerDeuxTrains(m(2, 20, 20), ['electrique', 'vapeur'], GRAND)).map((x) => x.length)).toEqual([4, 4])
  })
  it('les wagons puis les voitures se distribuent un à un, à chacun son tour', () => {
    const t = trains(composerDeuxTrains(m(2, 3, 2), ['electrique', 'vapeur'], GRAND))
    expect(t).toEqual([
      ['locomotive', 'wagon', 'wagon', 'voiture'],
      ['locomotive', 'wagon', 'voiture'],
    ])
  })
  it('on décroche un à un, au train le plus long d’abord, et à chaque fois le genre qu’il a en plus grand nombre', () => {
    const lettre = { locomotive: '', wagon: 'W', voiture: 'V' }
    const compose = (tour: number) => trains(composerDeuxTrains(m(2, 3, 3), ['electrique', 'vapeur'], tour)).map((t) => t.map((v) => lettre[v]).join('')).join(' / ')
    // Le tour raccourcit de cinq centimètres et demi, la place d'un véhicule, à chaque fois.
    expect([700, 645, 590, 535, 480, 425].map(compose)).toEqual(['WWV / WVV', 'WV / WVV', 'WV / WV', 'V / WV', 'V / V', ' / V'])
  })
  it('sur un petit tour, on décroche des wagons jusqu’à ce que les deux trains tiennent et bougent', () => {
    const tour = 600
    const t = trains(composerDeuxTrains(m(2, 20, 20), ['electrique', 'vapeur'], tour))
    expect(placerDeuxTrains(tour, [encombrement(t[0].length), encombrement(t[1].length)])).not.toBeNull()
    expect(t.flat().length).toBeGreaterThan(2)
    expect(t.flat().length).toBeLessThan(MAX_VEHICULES_A_DEUX)
  })
  it('sur une voie trop courte, même sans wagon, le second train reste dans la caisse', () => {
    expect(composerDeuxTrains(m(2, 0, 0), ['electrique', 'vapeur'], 300)).toEqual({ possible: false, raison: 'trop-court' })
    expect(composerDeuxTrains(m(2, 0, 0), ['electrique', 'vapeur'], Number.NaN)).toEqual({ possible: false, raison: 'trop-court' })
  })
})

describe('deux trains : la voie doit s’y prêter', () => {
  const prep = (c: Circuit) => preparerDeuxTrains(c, cat, LARGE, m(2, 2, 0), ['electrique', 'vapeur'])
  it('une voie qui revient à son départ mais de travers est ouverte', () => {
    const droite: Element = { piece: 'droite-longue' }
    const travers = circuit([...courbes(1), droite, ...courbes(5), droite, ...courbes(1)])
    expect(prep(travers)).toEqual({ possible: false, raison: 'voie-ouverte' })
  })
  it('une voie avec des courbes en l’air ne se monte pas', () => {
    const rampe = (sens: 1 | -1): Element => ({ piece: 'rampe', sens })
    const moitie: Element[] = [rampe(1), ...courbes(4), rampe(-1)]
    expect(prep(circuit([...moitie, ...moitie]))).toEqual({ possible: false, raison: 'voie-ouverte' })
  })
  it('sur une boucle, oui', () => {
    expect(prep(ROND).possible).toBe(true)
  })
  it('sur une voie qui ne se referme pas, non', () => {
    expect(prep(circuit(courbes(7)))).toEqual({ possible: false, raison: 'voie-ouverte' })
    expect(prep(circuit([]))).toEqual({ possible: false, raison: 'voie-ouverte' })
  })
  it('sur une voie qui revient à son départ, mais trop haut, non', () => {
    // Une rampe montée sans jamais redescendre.
    const etat = prep(circuit([{ piece: 'rampe', sens: 1 }, ...courbes(4), { piece: 'droite-longue' }, ...courbes(4)]))
    expect(etat).toEqual({ possible: false, raison: 'voie-ouverte' })
  })
  it('sur une voie qui se recoupe à plat, non : les deux trains s’y heurteraient', () => {
    expect(prep(HUIT_A_PLAT)).toEqual({ possible: false, raison: 'croisement' })
  })
})

const C = encombrement(3)
const placer = (tour: number) => {
  const e = placerDeuxTrains(tour, [C, C])
  if (!e) throw new Error('trop court')
  return e
}
const PAS = 1 / 60
/** Fait rouler, et vérifie à chaque image qu'aucun train n'entre dans la distance de sécurité. */
function rouler(etat: EtatDeuxTrains, cibles: [number, number], secondes: number, dt = PAS): EtatDeuxTrains {
  let e = etat
  for (let t = 0; t < secondes; t += dt) {
    const avant = e
    e = avancerDeuxTrains(e, cibles, dt)
    for (const i of [0, 1] as const) {
      expect(ecartDevant(e, i)).toBeGreaterThanOrEqual(ECART_SECURITE - 1e-6)
      expect(e.trains[i].distance).toBeGreaterThanOrEqual(avant.trains[i].distance)
    }
    expect(ecartDevant(e, 0) + ecartDevant(e, 1)).toBeCloseTo(e.tour - 2 * (C.avant + C.arriere), 6)
  }
  return e
}

describe('deux trains : la place sur la voie', () => {
  it('au départ, le second est à l’opposé : autant de place devant l’un que devant l’autre', () => {
    const e = placerDeuxTrains(3000, [encombrement(3), encombrement(1)], 500)!
    expect(e.trains[0].distance).toBe(500)
    expect(ecartDevant(e, 0)).toBeCloseTo(ecartDevant(e, 1), 6)
    expect(ecartDevant(e, 0)).toBeCloseTo((3000 - 172 - 64) / 2, 6)
  })
  it('la distance de sécurité est celle qu’un train garde déjà avec sa propre queue', () => {
    expect(ECART_SECURITE).toBe(MARGE_TRAIN)
  })
  it('on ne pose pas deux trains qui ne pourraient pas démarrer', () => {
    expect(placerDeuxTrains(2 * (C.avant + C.arriere) + 2 * ECART_SECURITE, [C, C])).toBeNull()
  })
})

describe('deux trains : jamais de collision', () => {
  const vite = VITESSES.vite
  const doux = VITESSES.doucement
  it('à la même allure, ils roulent tous les deux, à leur vitesse', () => {
    const e = rouler(placer(3000), [doux, doux], 20)
    expect(e.trains.map((t) => t.vitesse)).toEqual([doux, doux])
    expect(e.trains.map((t) => t.marche)).toEqual(['roule', 'roule'])
  })
  it('le rapide qui rattrape le lent ralentit, et le suit sans le toucher', () => {
    const e = rouler(placer(3000), [doux, vite], 60)
    expect(e.trains[1].marche).toBe('ralentit')
    expect(e.trains[1].vitesse).toBeCloseTo(doux, 0)
    expect(e.trains[0].vitesse).toBe(doux)
  })
  it('derrière un train arrêté, le second attend, puis repart avec lui', () => {
    let e = rouler(placer(3000), [0, doux], 30)
    expect(e.trains.map((t) => t.marche)).toEqual(['arret', 'attend'])
    expect(e.trains[1].vitesse).toBe(0)
    expect(ecartDevant(e, 1)).toBeCloseTo(ECART_SECURITE, 0)
    e = rouler(e, [doux, doux], 30)
    expect(e.trains.map((t) => t.marche)).not.toContain('attend')
    expect(e.trains[1].vitesse).toBeGreaterThan(doux * 0.9)
  })
  it('le freinage et le démarrage restent doux : jamais plus sec que le train seul', () => {
    let e = placer(3000)
    for (let t = 0; t < 40; t += PAS) {
      const cibles: [number, number] = t < 25 ? [t < 8 ? vite : 0, vite] : [vite, vite]
      const suite = avancerDeuxTrains(e, cibles, PAS)
      for (const i of [0, 1] as const) {
        const [v0, v1] = [e.trains[i].vitesse, suite.trains[i].vitesse]
        expect(v1).toBeGreaterThanOrEqual(approcher(v0, 0, PAS) - 1e-6)
        expect(v1).toBeLessThanOrEqual(approcher(v0, vite, PAS) + 1e-6)
      }
      e = suite
    }
  })
  it('même avec des images lentes et le plus petit espace permis, aucun ne touche l’autre ni ne reste bloqué', () => {
    const tour = 2 * (C.avant + C.arriere) + 220
    const e = rouler(placer(tour), [vite, vite], 30, 0.1)
    for (const t of e.trains) expect(t.vitesse).toBeGreaterThan(50)
  })
  it('une vitesse demandée négative vaut l’arrêt : aucun train ne recule', () => {
    const e = rouler(placer(3000), [-200, doux], 3)
    expect(e.trains[0]).toMatchObject({ vitesse: 0, distance: placer(3000).trains[0].distance, marche: 'arret' })
  })
  it('même lancé trop fort contre l’autre, un train s’arrête à la limite', () => {
    const base = placer(3000)
    const colle: EtatDeuxTrains = { tour: 3000, trains: [base.trains[0], { ...base.trains[1], distance: base.trains[0].distance - C.arriere - ECART_SECURITE - 5 - C.avant, vitesse: vite }] }
    const e = avancerDeuxTrains(colle, [0, vite], 0.1)
    expect(ecartDevant(e, 1)).toBeCloseTo(ECART_SECURITE, 6)
    expect(e.trains[1].vitesse).toBeCloseTo(50, 6)
  })
  it('un onglet revenu au premier plan, ou une horloge folle, ne fait pas bondir les trains', () => {
    const e = rouler(placer(3000), [doux, doux], 5)
    const d = (x: EtatDeuxTrains) => x.trains[0].distance - e.trains[0].distance
    expect(d(avancerDeuxTrains(e, [doux, doux], 60))).toBeCloseTo(doux * 0.1, 6)
    expect(d(avancerDeuxTrains(e, [doux, doux], -1))).toBe(0)
    expect(d(avancerDeuxTrains(e, [doux, doux], Number.NaN))).toBe(0)
  })
})
