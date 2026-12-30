import { describe, expect, it } from 'vitest'
import { approcher, VITESSES, type Allure } from '../../src/domaine/conduite'
import { ecartAuQuai } from '../../src/domaine/gare'
import { creerServiceGare, REPIT } from '../../src/domaine/service-gare'

const TOUR = 2000
const ARRET = 700
const DT = 1 / 30

/** Un train sur une voie plate et droite, conduit par le service. */
function rouler() {
  const service = creerServiceGare(ARRET, TOUR, 300)
  const train = { distance: 0, vitesse: 0, allure: 'doucement' as Allure, arrivees: 0, changements: 0 }
  const avancer = () => {
    const c = service.conduire(train.distance, train.vitesse, train.allure)
    train.vitesse = approcher(train.vitesse, c.vitesse ?? VITESSES[c.allure], DT)
    train.distance += train.vitesse * DT
    const { change, arrive } = service.constater(train.distance, train.vitesse, DT)
    if (change) train.changements++
    if (arrive) {
      train.arrivees++
      train.allure = 'arret'
    }
  }
  const jusqua = (fini: () => boolean, max = 6000) => {
    let n = 0
    for (; !fini() && n < max; n++) avancer()
    expect(n, 'le train y arrive').toBeLessThan(max)
  }
  const attendre = (s: number) => {
    for (let t = 0; t < s; t += DT) avancer()
  }
  const ecart = () => ecartAuQuai(train.distance, ARRET, TOUR)
  return { service, train, avancer, jusqua, attendre, ecart }
}

describe('le service de la gare', () => {
  it('envoyé à la gare, le train s’arrête tout seul au milieu du quai, et les voyageurs montent', () => {
    const { service, train, jusqua, ecart } = rouler()
    jusqua(() => train.distance > 50)
    expect(service.demander()).toBe(true)
    expect(service.etat.route).toBe('va')
    jusqua(() => train.arrivees === 1)
    expect(Math.abs(ecart())).toBeLessThan(15)
    expect(train.vitesse).toBeLessThan(1)
    expect(service.etat).toEqual({ voyageurs: 2, attendent: 0, montes: 2, tours: 0, route: 'libre' })
  })

  it('un appui de trop ne défait rien : en route, et juste après l’arrivée', () => {
    const { service, train, jusqua, attendre } = rouler()
    jusqua(() => train.distance > 50)
    service.demander()
    expect(service.demander()).toBe(false)
    expect(service.etat.route).toBe('va')
    jusqua(() => train.arrivees === 1)
    expect(service.demander()).toBe(false)
    attendre(REPIT + 0.1)
    expect(service.demander()).toBe(true)
  })

  it('reprendre le levier annule le voyage : le train passe la gare', () => {
    const { service, train, jusqua } = rouler()
    jusqua(() => train.distance > 50)
    service.demander()
    // Il freine déjà.
    jusqua(() => train.distance > ARRET - 100)
    service.liberer()
    expect(service.etat.route).toBe('libre')
    jusqua(() => train.distance > ARRET + 500)
    expect(train.arrivees).toBe(0)
    expect(service.etat.voyageurs).toBe(0)
  })

  it('arrêté juste avant la gare, il glisse jusqu’au quai, et le dit', () => {
    const { service, train, avancer, jusqua, ecart } = rouler()
    jusqua(() => train.distance > ARRET - 300)
    train.allure = 'arret'
    avancer()
    expect(service.etat.route).toBe('glisse')
    expect(service.demander(), 'il y va déjà').toBe(false)
    jusqua(() => train.vitesse < 1)
    expect(Math.abs(ecart())).toBeLessThan(15)
    expect(service.etat).toMatchObject({ voyageurs: 2, route: 'libre' })
    expect(train.arrivees, 'on ne l’y avait pas envoyé').toBe(0)
    expect(service.demander(), 'le doigt qui insistait a son répit').toBe(false)
  })

  it('arrêté loin de la gare, il freine sur place et personne ne monte', () => {
    const { service, train, jusqua } = rouler()
    jusqua(() => train.distance > ARRET + 700)
    train.allure = 'arret'
    jusqua(() => train.vitesse < 1)
    expect(train.distance).toBeLessThan(ARRET + 1000)
    expect(service.etat).toMatchObject({ voyageurs: 0, route: 'libre' })
  })

  it('les tours se comptent de gare à gare, et rien ne change entre-temps', () => {
    const { service, train, jusqua } = rouler()
    jusqua(() => train.distance > ARRET + 100)
    expect(service.etat.tours).toBe(0)
    jusqua(() => train.distance > ARRET + 2 * TOUR + 10)
    expect(service.etat.tours).toBe(2)
    expect(train.changements).toBe(2)
  })

  it('à l’ouverture, un train posé devant le quai ne fait monter personne', () => {
    const service = creerServiceGare(0, TOUR, 300)
    service.conduire(0, 0, 'arret')
    expect(service.constater(0, 0, DT)).toEqual({ change: false, arrive: false })
    expect(service.etat.voyageurs).toBe(0)
  })
})
