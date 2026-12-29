// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { inscriptionRatee, premiereFois, suivreInscription, useHorsLigne } from '../../src/etat/horsLigne'

const etat = () => useHorsLigne.getState().etat
const ouvrier = (state: string) => Object.assign(new EventTarget(), { state })
const inscription = (o: object) => ({ scope: 'http://localhost/', active: null, waiting: null, installing: null, ...o }) as unknown as ServiceWorkerRegistration
const devenir = (o: ReturnType<typeof ouvrier>, state: string) => {
  o.state = state
  o.dispatchEvent(new Event('statechange'))
}
const reserve = (page: unknown) => vi.stubGlobal('caches', { match: vi.fn(async () => page) })

beforeEach(() => {
  localStorage.clear()
  useHorsLigne.setState({ etat: 'encours' })
  reserve({})
})

it('prêt seulement une fois le service worker actif, pas quand il s’installe', async () => {
  const o = ouvrier('installing')
  suivreInscription(inscription({ installing: o }))
  devenir(o, 'installed')
  devenir(o, 'activating')
  await Promise.resolve()
  expect(etat()).toBe('encours')
  devenir(o, 'activated')
  await vi.waitFor(() => expect(etat()).toBe('pret'))
})

it('un fichier n’est pas arrivé : pas prêt, et on le dit', () => {
  const o = ouvrier('installing')
  suivreInscription(inscription({ installing: o }))
  devenir(o, 'redundant')
  expect(etat()).toBe('manque')
})

it('actif mais réserve vidée par le navigateur : pas prêt', async () => {
  reserve(undefined)
  suivreInscription(inscription({ active: ouvrier('activated') }))
  await vi.waitFor(() => expect(etat()).toBe('manque'))
})

it('navigateur sans service worker, inscription interdite ou coupée', () => {
  suivreInscription(undefined)
  expect(etat()).toBe('impossible')
  inscriptionRatee(new TypeError('réseau'))
  expect(etat()).toBe('manque')
  inscriptionRatee(new DOMException('', 'SecurityError'))
  expect(etat()).toBe('impossible')
})

it('l’avis ne se donne qu’une fois', () => {
  expect([premiereFois(), premiereFois()]).toEqual([true, false])
})
