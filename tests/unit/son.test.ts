import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SonTrain } from '../../src/trois/son'

/** L'heure du son, avancée à la main. */
let heure = 0
let decoder: () => Promise<unknown>

/** Un nœud qui accepte tout : le son n'est pas écouté ici, on compte seulement ce qui est demandé. */
function muet(): unknown {
  return new Proxy(function () {}, {
    get: (_, nom) => (nom === 'then' ? undefined : nom === Symbol.toPrimitive ? () => 0 : muet()),
    apply: () => muet(),
    set: () => true,
  })
}

class Contexte {
  constructor() {
    return new Proxy(this, {
      get: (_, nom) => {
        if (nom === 'currentTime') return heure
        if (nom === 'sampleRate') return 100
        if (nom === 'createBuffer') return (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n), copyToChannel: () => {} })
        if (nom === 'decodeAudioData') return () => decoder()
        return muet()
      },
    })
  }
}

const bonSon = () => Promise.resolve({ sampleRate: 100, getChannelData: () => new Float32Array(100).fill(0.1) })
const abime = () => Promise.reject(new Error('illisible'))

let son: SonTrain | null = null
let reseau: boolean
let demandes: string[]

const klaxons = () => demandes.filter((a) => a.endsWith('piles-klaxon.mp3')).length
/** Laisse passer `secondes` à l'heure du son, l'horloge du train comprise. */
async function attendre(secondes: number) {
  heure += secondes
  await vi.advanceTimersByTimeAsync(200)
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  heure = 0
  demandes = []
  reseau = true
  decoder = bonSon
  vi.stubGlobal('AudioContext', Contexte)
  vi.stubGlobal('fetch', async (adresse: string) => {
    demandes.push(adresse)
    if (!reseau) throw new TypeError('réseau coupé')
    return new Response('son')
  })
})

afterEach(() => {
  son?.fermer()
  son = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function creer() {
  const { creerSon } = await import('../../src/trois/son')
  son = creerSon('electrique')!
  await attendre(0)
  return son
}

it('pour les seuls bruits du paysage, rien n’est demandé au réseau : la vache est calculée', async () => {
  const { creerSon } = await import('../../src/trois/son')
  son = creerSon('vapeur', { train: false })!
  await attendre(0)
  son.paysage('vache')
  await attendre(1)
  expect(son.sonde()).toMatchObject({ paysages: 1, cri: 'meuh', fichiers: {} })
  expect(demandes).toEqual([])
})

describe('un son resté introuvable', () => {
  it('au retour du réseau, est redemandé tout de suite', async () => {
    reseau = false
    await creer()
    for (const delai of [2, 10, 30]) await attendre(delai)
    expect(klaxons()).toBe(4)
    // Le prochain essai est à une minute.
    await attendre(5)
    expect(klaxons()).toBe(4)
    reseau = true
    window.dispatchEvent(new Event('online'))
    await attendre(0)
    expect(klaxons()).toBe(5)
    expect(son!.sonde().fichiers.pilesKlaxon).toBe('pret')
  })

  it('le réseau revenu à moitié, les délais repartent du début', async () => {
    reseau = false
    await creer()
    for (const delai of [2, 10, 30]) await attendre(delai)
    window.dispatchEvent(new Event('online'))
    await attendre(0)
    expect(klaxons()).toBe(5)
    await attendre(10)
    expect(klaxons()).toBe(6)
  })

  it('le son coupé, le retour du réseau ne demande plus rien', async () => {
    reseau = false
    await creer()
    son!.fermer()
    const avant = demandes.length
    reseau = true
    window.dispatchEvent(new Event('online'))
    await attendre(61)
    expect(demandes.length).toBe(avant)
  })
})

describe('un fichier durablement abîmé', () => {
  it('n’est plus retéléchargé après trois arrivées illisibles', async () => {
    decoder = abime
    await creer()
    for (let i = 0; i < 6; i++) await attendre(61)
    expect(klaxons()).toBe(3)
  })

  it('vide, il compte comme abîmé', async () => {
    decoder = () => Promise.resolve({ sampleRate: 100, getChannelData: () => new Float32Array(0) })
    await creer()
    for (let i = 0; i < 6; i++) await attendre(61)
    expect(klaxons()).toBe(3)
  })

  it('au retour du réseau, il a de nouveau sa chance : un portail de connexion répondait peut-être à sa place', async () => {
    decoder = abime
    await creer()
    for (let i = 0; i < 6; i++) await attendre(61)
    decoder = bonSon
    window.dispatchEvent(new Event('online'))
    await attendre(0)
    expect(klaxons()).toBe(4)
    expect(son!.sonde().fichiers.pilesKlaxon).toBe('pret')
  })

  it('un réseau coupé, lui, ne fait jamais renoncer', async () => {
    reseau = false
    await creer()
    for (let i = 0; i < 6; i++) await attendre(61)
    expect(klaxons()).toBe(7)
  })
})
