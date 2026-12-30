// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useRefus } from '../../src/etat/refus'
import { ecrirePreferences, lirePreferences } from '../../src/etat/preferences'
import { stockage } from '../../src/etat/stockage'

afterEach(() => vi.restoreAllMocks())

describe('l’appareil refuse d’enregistrer', () => {
  it('on le sait, et on sait quand la place revient', () => {
    const plein = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('plein', 'QuotaExceededError')
    })
    void stockage.setItem('tchoutchou-v1', '{"state":{},"version":0}')
    expect(useRefus.getState().refuse).toBe(true)
    plein.mockRestore()
    void stockage.setItem('tchoutchou-v1', '{"state":{},"version":0}')
    expect(useRefus.getState().refuse).toBe(false)
  })

  it('les réglages du train aussi le disent, au lieu de se perdre en silence', () => {
    useRefus.setState({ refuse: false })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('plein', 'QuotaExceededError')
    })
    ecrirePreferences({ ...lirePreferences(), nuit: true })
    expect(useRefus.getState().refuse).toBe(true)
  })
})
