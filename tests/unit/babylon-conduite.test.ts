import { describe, expect, it } from 'vitest'
import { creerConduite, type TrainConduit } from '../../src/babylon/conduite'
import { approcher, conduire, creerParcours, vitesseCible, VITESSES } from '../../src/domaine/conduite'
import { AIRS } from '../../src/domaine/melodie'
import { creerServiceGare } from '../../src/domaine/service-gare'

const DT = 1 / 30
const ARRET = 1000
/** Un tour rond et plat d'environ 2,5 m. */
const parcours = creerParcours(Array.from({ length: 180 }, (_, i) => ({ x: 400 * Math.cos((i * Math.PI) / 90), y: 400 * Math.sin((i * Math.PI) / 90), z: 0 })))

function monter({ gare = true, sonores = [] as { quoi: 'clochette' | 'passage'; a: number }[] } = {}) {
  let [vitesse, distance] = [0, 0]
  const train: TrainConduit = {
    parcours,
    tour: parcours.total,
    vehicules: [1, 2, 3],
    get vitesse() {
      return vitesse
    },
    get distance() {
      return distance
    },
    avancer: (dt, ordre) => {
      const [pente, courbure] = [parcours.pente(distance), parcours.courbure(distance, 30)]
      vitesse = ordre?.cran != null && ordre.vitesse === null ? conduire(vitesse, ordre.cran, pente, courbure, dt) : approcher(vitesse, ordre?.vitesse ?? vitesseCible(ordre!.allure, pente, courbure), dt)
      distance += vitesse * dt
    },
  }
  const service = gare ? creerServiceGare(ARRET, parcours.total, 200) : null
  const conduite = creerConduite(train, { service, arret: gare ? ARRET : null, sonores, clochettes: () => [100, 200, 300, 400, 500, 600, 700, 800] })
  const entendu: string[] = []
  conduite.ecouterBruits({ vitesse: () => {}, freine: () => entendu.push('freine'), passe: () => entendu.push('passe'), sonore: (quoi) => entendu.push(quoi) })
  const pendant = (s: number) => {
    let arrivees = 0
    for (let t = 0; t < s; t += DT) if (conduite.avancer(DT).arrive) arrivees++
    return arrivees
  }
  return { train, service, conduite, entendu, pendant }
}

describe('la conduite du train dans la nouvelle vue', () => {
  it('la manette commande : elle tire, laisse filer, puis freine ; retirée, les trois boutons reprennent', () => {
    const { train, conduite, pendant } = monter({ gare: false })
    conduite.definirAllure('doucement')
    conduite.definirManette(3)
    pendant(6)
    expect(train.vitesse).toBeGreaterThan(VITESSES.doucement * 1.4)
    const lance = train.vitesse
    conduite.definirManette(0)
    pendant(2)
    expect(train.vitesse).toBeLessThan(lance - 10)
    expect(train.vitesse).toBeGreaterThan(50)
    conduite.definirManette(-1)
    pendant(3)
    expect(train.vitesse).toBe(0)
    conduite.definirManette(null)
    pendant(3)
    expect(train.vitesse).toBeGreaterThan(100)
  })

  it('envoyé à la gare, le train y va seul malgré le frein de la manette, et s’y arrête pour de bon', () => {
    const { train, service, conduite, entendu, pendant } = monter()
    conduite.definirAllure('doucement')
    pendant(1)
    conduite.definirManette(-1)
    pendant(2)
    expect(train.vitesse).toBe(0)
    service!.demander()
    expect(pendant(25)).toBe(1)
    expect(entendu).toEqual(['freine'])
    expect(Math.abs(train.distance - ARRET)).toBeLessThan(20)
    const la = train.distance
    pendant(3)
    expect(train.distance).toBe(la)
  })

  it('envoyé à la gare depuis l’arrêt, il ne s’annonce pas arrivé avant d’être parti', () => {
    const { service, conduite, entendu, pendant } = monter()
    pendant(1)
    service!.demander()
    // L'écran lance le train une image plus tard.
    pendant(DT)
    expect(entendu).toEqual([])
    conduite.definirAllure('doucement')
    expect(pendant(25)).toBe(1)
    expect(entendu).toEqual(['freine'])
  })

  it('arrivé à la gare manette en avant, le train ne repart pas tout seul', () => {
    const { train, service, conduite, pendant } = monter()
    conduite.definirAllure('doucement')
    conduite.definirManette(2)
    pendant(1)
    service!.demander()
    expect(pendant(25)).toBe(1)
    pendant(3)
    expect(train.vitesse).toBe(0)
  })

  it('l’air se joue dans l’ordre où le train croise les clochettes, silences compris, et se tait sans air', () => {
    const { conduite, pendant } = monter({ gare: false })
    const joue: [number, number][] = []
    conduite.ecouterClochettes('essai', (place, note) => joue.push([place, note]))
    conduite.definirAllure('doucement')
    conduite.definirMelodie(AIRS[1]!.notes)
    pendant(8)
    expect(joue).toEqual([[0, 0], [1, 0], [2, 0], [3, 1], [4, 2], [6, 1]])
    conduite.definirMelodie(null)
    pendant(20)
    expect(joue).toHaveLength(6)
  })

  it('le passage à niveau, le rail à clochette et le quai qu’on dépasse se font entendre une fois par tour', () => {
    const { conduite, entendu, pendant, train } = monter({ sonores: [{ quoi: 'passage', a: 500 }, { quoi: 'clochette', a: 600 }] })
    conduite.definirAllure('doucement')
    const quand: number[] = []
    while (train.distance < parcours.total * 2) {
      const avant = entendu.length
      pendant(DT)
      if (entendu.length > avant) quand.push(train.distance)
    }
    expect(entendu).toEqual(['passage', 'clochette', 'passe', 'passage', 'clochette', 'passe'])
    // La sonnette prévient avant le passage à niveau ; la clochette sonne dessus.
    for (const [i, ou] of [350, 600, ARRET].entries()) expect(Math.abs(quand[i]! - ou), entendu[i]).toBeLessThan(10)
  })

  it('la petite carte et le compteur reçoivent la place et la vitesse à chaque image, et tout de suite', () => {
    const { conduite, pendant, train } = monter({ gare: false })
    const places: number[][] = []
    const vitesses: number[] = []
    conduite.ecouterPosition((...p) => places.push(p))
    conduite.ecouterPupitre((v, conseil) => {
      vitesses.push(v)
      expect(conseil).toBeGreaterThan(0)
    })
    expect(places[0]![0]).toBeCloseTo(400)
    // Le nez vers la gauche du plan : le cercle se parcourt dans le sens trigonométrique.
    expect(places[0]![2]).toBeGreaterThan(85)
    expect(places[0]![2]).toBeLessThan(95)
    conduite.definirAllure('doucement')
    pendant(2)
    const ici = parcours.position(train.distance)
    expect(places.at(-1)!.slice(0, 2)).toEqual([ici.x, ici.y])
    expect(vitesses.at(-1)).toBe(train.vitesse)
  })
})
