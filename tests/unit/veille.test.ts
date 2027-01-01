// @vitest-environment jsdom
/** Les mains sur les rails, l'écran reste allumé : au guide comme dans « Transforme-le » (issue 1086). */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useEcranAllume } from '../../src/vues/veille'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function Ecran() {
  useEcranAllume()
  return null
}

const monter = async () => {
  const racine = createRoot(document.createElement('div'))
  await act(async () => racine.render(createElement(Ecran)))
  return racine
}
const revenir = () => act(async () => void document.dispatchEvent(new Event('visibilitychange')))

afterEach(() => vi.unstubAllGlobals())

describe('l’écran reste allumé', () => {
  it('pris à l’ouverture, repris au retour, rendu en partant', async () => {
    const rendre = vi.fn(async () => {})
    const demander = vi.fn(async () => ({ release: rendre }))
    vi.stubGlobal('navigator', { wakeLock: { request: demander } })
    const racine = await monter()
    expect(demander).toHaveBeenCalledWith('screen')
    await revenir()
    expect(demander).toHaveBeenCalledTimes(2)
    act(() => racine.unmount())
    expect(rendre).toHaveBeenCalledTimes(1)
    await revenir()
    expect(demander).toHaveBeenCalledTimes(2)
  })

  it('refusé, ou inconnu du navigateur : rien ne casse', async () => {
    for (const faux of [{}, { wakeLock: { request: async () => Promise.reject(new Error('batterie faible')) } }]) {
      vi.stubGlobal('navigator', faux)
      const racine = await monter()
      act(() => racine.unmount())
    }
  })

  it('arrivé après qu’on est parti, le verrou est rendu aussitôt', async () => {
    const rendre = vi.fn(async () => {})
    let donner: (verrou: unknown) => void = () => {}
    vi.stubGlobal('navigator', { wakeLock: { request: () => new Promise((r) => (donner = r)) } })
    const racine = await monter()
    act(() => racine.unmount())
    await act(async () => donner({ release: rendre }))
    expect(rendre).toHaveBeenCalledTimes(1)
  })
})
