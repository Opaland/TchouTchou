// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'

type Module = typeof import('../../src/etat/horsLigne')
let m: Module
const suivreInscription: Module['suivreInscription'] = (...a) => m.suivreInscription(...a)
const etat = () => m.useHorsLigne.getState().etat
const ouvrier = (state: string) => Object.assign(new EventTarget(), { state, scriptURL: 'http://localhost/sw.js' })
const inscription = (o: object) => Object.assign(new EventTarget(), { scope: 'http://localhost/', active: null, waiting: null, installing: null, ...o }) as unknown as ServiceWorkerRegistration
const devenir = (o: ReturnType<typeof ouvrier>, state: string) => {
  o.state = state
  o.dispatchEvent(new Event('statechange'))
}
const reserve = (page: unknown) => vi.stubGlobal('caches', { match: vi.fn(async () => page) })

/** Le navigateur réinscrit : `register` rend cette inscription. */
const inscrire = (neuve: ServiceWorkerRegistration) => {
  const register = vi.fn(async () => neuve)
  vi.stubGlobal('navigator', { onLine: true, serviceWorker: { register } })
  return register
}

beforeEach(async () => {
  localStorage.clear()
  vi.unstubAllGlobals()
  reserve({})
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true })))
  // Une visite neuve : la réparation et l'avis ne valent qu'une fois par page.
  vi.resetModules()
  m = await import('../../src/etat/horsLigne')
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

it('réserve vidée : désinscrit puis réinscrit, une seule fois par visite, et prêt quand tout est revenu', async () => {
  reserve(undefined)
  const arrivant = ouvrier('installing')
  const neuve = inscription({ installing: arrivant })
  const register = inscrire(neuve)
  const unregister = vi.fn(async () => true)
  const suite = vi.fn()
  suivreInscription(inscription({ active: ouvrier('activated'), unregister }), suite)
  await vi.waitFor(() => expect(suite).toHaveBeenCalledWith(neuve))
  expect(unregister).toHaveBeenCalledOnce()
  expect(register).toHaveBeenCalledWith('http://localhost/sw.js', { scope: 'http://localhost/' })
  expect(etat()).toBe('encours')
  // Vidée de nouveau : on le dit, sans recommencer.
  suivreInscription(inscription({ active: ouvrier('activated'), unregister }), suite)
  await vi.waitFor(() => expect(etat()).toBe('manque'))
  expect(unregister).toHaveBeenCalledOnce()
  reserve({})
  devenir(arrivant, 'activated')
  await vi.waitFor(() => expect(etat()).toBe('pret'))
})

it('réserve vidée, page encore servie par l’ancien (Chrome le rend tel quel) : désinscrit pour la prochaine ouverture', async () => {
  reserve(undefined)
  const unregister = vi.fn(async () => true)
  const ancienne = inscription({ active: ouvrier('activated'), unregister })
  inscrire(ancienne)
  const suite = vi.fn()
  suivreInscription(ancienne, suite)
  await vi.waitFor(() => expect(etat()).toBe('manque'))
  expect(unregister).toHaveBeenCalledTimes(2)
  expect(suite).not.toHaveBeenCalled()
})

it.each([
  ['sans réseau', { onLine: false }, {}, true],
  ['le site ne répond pas', { onLine: true }, {}, false],
  ['une nouvelle version attend', { onLine: true }, { waiting: {} }, true],
  ['une nouvelle version s’installe', { onLine: true }, { installing: {} }, true],
] as const)('réserve vidée, mais %s : on ne désinscrit rien', async (_nom, nav, autres, ok) => {
  reserve(undefined)
  vi.stubGlobal('navigator', { ...nav, serviceWorker: { register: vi.fn() } })
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok })))
  const unregister = vi.fn(async () => true)
  suivreInscription(inscription({ active: ouvrier('activated'), unregister, ...autres }))
  await vi.waitFor(() => expect(etat()).toBe('manque'))
  expect(unregister).not.toHaveBeenCalled()
})

it('inscrit mais sans ouvrier : l’installation a échoué, ce navigateur sait faire ; un nouvel essai se suit', async () => {
  const i = inscription({})
  suivreInscription(i)
  expect(etat()).toBe('manque')
  const o = ouvrier('installing')
  Object.assign(i, { installing: o })
  i.dispatchEvent(new Event('updatefound'))
  devenir(o, 'activated')
  await vi.waitFor(() => expect(etat()).toBe('pret'))
})

it('navigateur sans service worker, inscription interdite ou coupée', () => {
  suivreInscription(undefined)
  expect(etat()).toBe('impossible')
  m.inscriptionRatee(new TypeError('réseau'))
  expect(etat()).toBe('manque')
  m.inscriptionRatee(new DOMException('', 'SecurityError'))
  expect(etat()).toBe('impossible')
})

it('l’avis n’est dit qu’une fois lu, et le reste à la visite suivante', async () => {
  expect([m.dejaDit(), m.dejaDit()]).toEqual([false, false])
  m.marquerDit()
  expect(m.dejaDit()).toBe(true)
  vi.resetModules()
  expect((await import('../../src/etat/horsLigne')).dejaDit()).toBe(true)
})

it('un appareil qui ne retient rien : l’avis se tait', () => {
  vi.stubGlobal('localStorage', { getItem: () => null, removeItem: () => undefined, setItem: () => { throw new Error('plein') } })
  expect(m.dejaDit()).toBe(true)
})
