// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dansSafari, quelAppareil, safariMac } from '../../src/etat/installation'

const SAFARI_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'
const SAFARI_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'
const CHROME_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1'
const MESSAGERIE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS]'
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'

describe('sur quoi l’application est ouverte', () => {
  it.each([
    ['iPhone', SAFARI_IPHONE, 'iPhone', 5, 390, 'iphone'],
    ['iPad, qui se dit Mac', SAFARI_MAC, 'MacIntel', 5, 820, 'ipad'],
    ['iPhone en « version pour ordinateur »', SAFARI_MAC, 'MacIntel', 5, 390, 'iphone'],
    ['un vrai Mac', SAFARI_MAC, 'MacIntel', 0, 900, 'ordinateur'],
    ['Android', ANDROID, 'Linux armv81', 5, 412, 'android'],
    ['un ordinateur tactile', ANDROID.replace('Linux; Android 10; K', 'Windows NT 10.0'), 'Win32', 10, 800, 'ordinateur'],
    ['tablette Android en « site pour ordinateur »', ANDROID.replace('Linux; Android 10; K', 'X11; Linux x86_64'), 'Linux armv81', 5, 800, 'linux-tactile'],
    ['un ordinateur sous Linux', ANDROID.replace('Linux; Android 10; K', 'X11; Linux x86_64'), 'Linux x86_64', 0, 900, 'ordinateur'],
  ] as const)('%s', (_nom, userAgent, platform, maxTouchPoints, cote, voulu) => {
    expect(quelAppareil({ userAgent, platform, maxTouchPoints }, cote)).toBe(voulu)
  })
  it('Safari se distingue de Chrome et d’une page ouverte dans une messagerie', () => {
    expect([SAFARI_IPHONE, SAFARI_MAC, CHROME_IPHONE, MESSAGERIE].map((userAgent) => dansSafari({ userAgent }))).toEqual([true, true, false, false])
  })
  it('Safari sur Mac ajoute au Dock depuis Safari 17 ; ni Chrome, ni un iPad', () => {
    const mac = { userAgent: SAFARI_MAC, platform: 'MacIntel', maxTouchPoints: 0 }
    const chrome = ANDROID.replace('Linux; Android 10; K', 'Macintosh; Intel Mac OS X 10_15_7')
    expect([mac, { ...mac, userAgent: SAFARI_MAC.replace('26.0', '16.6') }, { ...mac, userAgent: chrome }, { ...mac, maxTouchPoints: 5 }].map(safariMac)).toEqual([true, false, false, false])
  })
})

describe('l’offre du navigateur', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.resetModules()
  })
  const offrir = (outcome: string) => {
    const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(async () => undefined), userChoice: Promise.resolve({ outcome }) })
    window.dispatchEvent(e)
    return e
  }
  it('un refus est retenu d’une visite à l’autre ; l’offre ne sert qu’une fois', async () => {
    let m = await import('../../src/etat/installation')
    m.capterInstallation()
    const e = offrir('dismissed')
    expect(e.defaultPrevented).toBe(true)
    expect(await Promise.all([m.installer(), m.installer()])).toEqual(['non', 'souci'])
    expect(e.prompt).toHaveBeenCalledOnce()
    vi.resetModules()
    m = await import('../../src/etat/installation')
    expect(m.useInstallation.getState().refuse).toBe(true)
  })
  it('acceptée : ce n’est pas un refus, et « appinstalled » le confirme', async () => {
    const m = await import('../../src/etat/installation')
    m.capterInstallation()
    offrir('accepted')
    expect(await m.installer()).toBe('oui')
    expect(m.useInstallation.getState()).toMatchObject({ refuse: false, installee: false })
    window.dispatchEvent(new Event('appinstalled'))
    expect(m.useInstallation.getState()).toMatchObject({ offre: null, installee: true })
  })
  it('désinstallée puis réofferte : on peut de nouveau proposer', async () => {
    const m = await import('../../src/etat/installation')
    m.capterInstallation()
    window.dispatchEvent(new Event('appinstalled'))
    offrir('accepted')
    expect(m.useInstallation.getState().installee).toBe(false)
  })
  it('une offre a existé : on s’en souvient, même usée, et à la visite suivante', async () => {
    let m = await import('../../src/etat/installation')
    m.capterInstallation()
    expect(m.useInstallation.getState().offreVue).toBe(false)
    offrir('dismissed')
    await m.installer()
    expect(m.useInstallation.getState()).toMatchObject({ offre: null, offreVue: true })
    vi.resetModules()
    m = await import('../../src/etat/installation')
    expect(m.useInstallation.getState().offreVue).toBe(true)
  })
  it('un refus dans un autre onglet vaut ici aussi', async () => {
    const m = await import('../../src/etat/installation')
    m.capterInstallation()
    localStorage.setItem(m.NOM_REFUS, 'oui')
    window.dispatchEvent(new StorageEvent('storage', { key: m.NOM_REFUS }))
    expect(m.useInstallation.getState().refuse).toBe(true)
  })
})
