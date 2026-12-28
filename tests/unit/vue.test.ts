// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

/** La version que porte l'application pendant le test : une release ne doit pas le casser. */
const paquet = { version: '1.0.0' }
vi.doMock('../../package.json', () => paquet)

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
    localStorage.setItem('tchoutchou-v1', '{}')
    expect(await ouvrir()).toBe(false)
  })

  it('à la version suivante, la même famille voit les nouveautés', async () => {
    paquet.version = '1.1.0'
    localStorage.setItem('tchoutchou-v1', '{}')
    expect(await ouvrir()).toBe(true)
    paquet.version = '1.0.0'
  })

  it('une version pas encore vue se montre', async () => {
    localStorage.setItem('tchoutchou-version-vue', '0.9.0')
    expect(await ouvrir()).toBe(true)
  })
})
