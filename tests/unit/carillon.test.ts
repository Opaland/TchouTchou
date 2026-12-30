// @vitest-environment jsdom
/** Le carillon d'un défi réussi suit le bouton muet et « Au calme » (issue 426). */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CARILLON, lectureCarillon } from '../../src/domaine/sons'
import { preparerCarillon } from '../../src/trois/son'
import { useCarillonDefi } from '../../src/vues/carillon'

interface Noeud {
  gain: { value: number }
  playbackRate: { value: number }
  vers: Noeud | null
}
let departs: Array<{ lecture: number; gains: number[] }>
let notes: number

/** Un contexte qui retient seulement ce qui sonne, et par quels gains cela passe. */
function contexte() {
  const parametre = () => ({ value: 1, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} })
  const noeud = (depart: (n: Noeud) => void = () => {}) => {
    const n = { gain: parametre(), playbackRate: parametre(), frequency: parametre(), vers: null as Noeud | null, connect: (v: Noeud) => (n.vers = v), start: () => depart(n), stop() {} }
    return n
  }
  const gains = (n: Noeud | null): number[] => (n ? [n.gain.value, ...gains(n.vers)] : [])
  return {
    currentTime: 0,
    destination: null,
    createGain: () => noeud(),
    createBufferSource: () => noeud((n) => departs.push({ lecture: n.playbackRate.value, gains: gains(n.vers) })),
    createOscillator: () => noeud(() => notes++),
    createBuffer: () => ({ copyToChannel() {} }),
    decodeAudioData: async () => ({ sampleRate: 100, getChannelData: () => new Float32Array(10).fill(0.1) }),
  } as unknown as AudioContext
}

const regler = (p: object) => localStorage.setItem('tchoutchou-train-v1', JSON.stringify(p))
let reseau: boolean
beforeEach(() => {
  localStorage.clear()
  departs = []
  notes = 0
  reseau = true
  vi.stubGlobal('fetch', async () => {
    if (!reseau) throw new TypeError('réseau coupé')
    return new Response('son')
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('le carillon d’un défi réussi', () => {
  it('sans réseau, sonne quand même, sur la cloche calculée', () => {
    reseau = false
    preparerCarillon(contexte())()
    // Chaque note et son octave.
    expect(notes).toBe(CARILLON.length * 2)
  })
  it('joue les quatre notes de la gare sur la cloche enregistrée, plus bas en « Doux »', async () => {
    const sonner = preparerCarillon(contexte())
    await vi.waitFor(() => {
      departs = []
      sonner()
      expect(departs.map((d) => d.lecture)).toEqual(CARILLON.map((n) => lectureCarillon(n.midi)))
    })
    expect(departs[0]!.gains).not.toContain(0.35)
    departs = []
    regler({ volumes: { train: 'doux' } })
    sonner()
    expect(departs).toHaveLength(4)
    for (const d of departs) expect(d.gains).toContain(0.35)
  })
  it('se tait quand le son est coupé, ou les bruits du train', () => {
    const sonner = preparerCarillon(contexte())
    for (const p of [{ son: false }, { volumes: { train: 'coupe' } }]) {
      regler(p)
      sonner()
    }
    expect(departs.length + notes).toBe(0)
  })
})

it('pendant un défi, page cachée, le contexte s’endort ; page revue, il se réveille', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const gestes: string[] = []
  vi.stubGlobal('AudioContext', class {
    constructor() {
      return { ...contexte(), state: 'running', suspend: async () => void gestes.push('dort'), resume: async () => void gestes.push('veille'), close: async () => {} }
    }
  })
  const racine = createRoot(document.createElement('div'))
  const Defi = () => {
    useCarillonDefi(true, false)
    return null
  }
  await act(async () => racine.render(createElement(Defi)))
  let cachee = false
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => cachee })
  const montrer = (oui: boolean) => {
    cachee = !oui
    document.dispatchEvent(new Event('visibilitychange'))
  }
  // Rien n'a encore été touché : aucun contexte à endormir.
  montrer(false)
  montrer(true)
  expect(gestes).toEqual([])
  document.body.click()
  montrer(false)
  montrer(true)
  expect(gestes).toEqual(['dort', 'veille'])
  await act(async () => racine.unmount())
  montrer(false)
  expect(gestes).toHaveLength(2)
  Reflect.deleteProperty(document, 'hidden')
})
