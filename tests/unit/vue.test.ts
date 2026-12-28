// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { version } from '../../package.json'

async function ouvrir() {
  vi.resetModules()
  const { useVue } = await import('../../src/etat/vue')
  return useVue.getState().nouveau
}

describe('« Quoi de neuf »', () => {
  beforeEach(() => localStorage.clear())

  it('première visite : rien n’est nouveau', async () => {
    expect(await ouvrir()).toBe(false)
  })

  it('une famille venue de la 1.0.0 ne relit pas les nouveautés de la 1.0.0', async () => {
    expect(version).toBe('1.0.0')
    localStorage.setItem('tchoutchou-v1', '{}')
    expect(await ouvrir()).toBe(false)
  })

  it('une version pas encore vue se montre', async () => {
    localStorage.setItem('tchoutchou-version-vue', '0.9.0')
    expect(await ouvrir()).toBe(true)
  })
})
