import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CLE_TRAIN, GAINS, type Volume } from '../../src/etat/preferences'

/** Un nœud qui retient où il est branché, et de combien il laisse passer. */
interface Noeud { vers: Noeud[]; gain: { value: number } }

const parametre = () => {
  const p: Record<string, unknown> = { value: 1 }
  return new Proxy(p, { get: (c, nom) => (nom === 'value' ? c.value : () => undefined), set: (c, nom, v) => ((c[nom as string] = v), true) })
}
const noeud = (): Noeud =>
  new Proxy({ vers: [] as Noeud[] } as unknown as Record<string, unknown>, {
    get: (c, nom) => {
      if (nom === 'vers') return c.vers
      if (nom === 'connect') return (la: Noeud) => ((c.vers as Noeud[]).push(la), la)
      if (nom === 'start' || nom === 'stop') return () => undefined
      return (c[nom as string] ??= parametre())
    },
    set: (c, nom, v) => ((c[nom as string] = v), true),
  }) as unknown as Noeud

let destination: Noeud
let voix: Noeud[]
class Contexte {
  currentTime = 0
  sampleRate = 100
  state = 'running'
  destination = destination
  createGain = noeud
  createDynamicsCompressor = noeud
  createBiquadFilter = noeud
  createBufferSource = noeud
  createOscillator = () => {
    const n = noeud()
    voix.push(n)
    return n
  }
  createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n), copyToChannel: () => undefined })
  close = async () => undefined
  suspend = async () => undefined
  resume = async () => undefined
}

/** Ce qui arrive aux haut-parleurs, par tous les chemins. */
const arrive = (n: Noeud): number => (n === destination ? 1 : n.gain.value * n.vers.reduce((s, v) => s + arrive(v), 0))

beforeEach(() => {
  vi.useFakeTimers()
  destination = noeud()
  voix = []
  vi.stubGlobal('AudioContext', Contexte)
  vi.stubGlobal('fetch', () => new Promise(() => undefined))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

for (const [bete, coin] of [['la vache', 'vache'], ['les canards', 'etang']] as const) {
  it(`« Les voix » au calme règle ${bete}, et elle seule`, async () => {
    const { creerSon } = await import('../../src/trois/son')
    const niveau = (choix: Volume, famille = 'voix') => {
      localStorage.setItem(CLE_TRAIN, JSON.stringify({ volumes: { [famille]: choix } }))
      const son = creerSon('electrique')!
      voix = []
      son.paysage(coin)
      expect(voix.length).toBeGreaterThan(0)
      const fort = arrive(voix[0]!)
      son.fermer()
      return fort
    }
    const normal = niveau('normal')
    expect(normal).toBeGreaterThan(0)
    expect(niveau('doux')).toBeCloseTo(normal * GAINS.doux, 6)
    expect(niveau('coupe')).toBe(0)
    // Les bruits du train coupés ne font pas taire la bête.
    expect(niveau('coupe', 'train')).toBeCloseTo(normal, 6)
  })
}
