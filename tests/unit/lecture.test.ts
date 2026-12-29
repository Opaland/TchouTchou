import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { consigne } from '../../src/domaine/montage'
import { COTES_DEFAUT, catalogue, indexer } from '../../src/domaine/pieces'
import { CLE_TRAIN } from '../../src/etat/preferences'
import { dire, gainVoix, useVoixFrancaise, voixFrancaise } from '../../src/etat/voix'
import { lireAppui, lireBilan, lireConsigne, lireEchange } from '../../src/vues/lecture'

const cat = indexer(catalogue(COTES_DEFAUT))
const lue = (piece: string, sens?: 1 | -1) => {
  const c: Circuit = { id: 'x', nom: 'x', elements: [sens ? { piece, sens } : { piece }] }
  return lireConsigne(piece, consigne(c, cat, 0))
}

describe('ce que dit le haut-parleur', () => {
  it('nomme la pièce avec son article, puis dit quoi en faire', () => {
    expect(lue('courbe-grande', 1)).toBe('La grande courbe. Le train tourne à gauche.')
    expect(lue('courbe-petite', -1)).toBe('La petite courbe. Le train tourne à droite.')
    expect(lue('droite-longue')).toBe('La droite longue. Tout droit.')
    expect(lue('rampe', 1)).toBe('La rampe de pont. Elle monte.')
    expect(lue('tunnel')).toBe('Le tunnel. Tout droit.')
    expect(lue('aiguillage-gauche')).toBe('L’aiguillage. Le train passe tout droit. La branche reste libre, du côté gauche.')
    expect(lue('aiguillage-y')).toMatch(/^Le i grec à un bouton\. /)
  })
  it('ne laisse à aucune pièce de deux-points, de chiffre ni de « Y » seul', () => {
    for (const p of cat.values()) expect(lue(p.id, 1), p.id).toMatch(/^(Le |La |L’)[^:\dY]+\.$/)
  })
  it('dit l’appui du pont, l’échange et le bilan', () => {
    expect(lireAppui('Un pilier : le rail suivant ira dessus.')).toBe('Un pilier. Le rail suivant ira dessus.')
    expect(lireAppui('Le tunnel : pose-le sur la voie. Le pont ira dessus.')).toBe('Le tunnel. Pose-le sur la voie. Le pont ira dessus.')
    const petite = { piece: 'droite-108' }
    const tres = { piece: 'droite-72' }
    expect(lireEchange([petite], 1)).toBe('Tu ne l’as pas ? À la place, prends une petite droite.')
    expect(lireEchange([petite, tres, tres], 2)).toBe('Tu ne l’as pas ? À la place, prends une petite droite et 2 très petites droites. Ça remplace aussi le rail suivant.')
    expect(lireBilan({}, false)).toBe('Bravo ! Toutes les pièces y sont. À toi ! Fais rouler ton vrai train.')
    expect(lireBilan({ tunnel: 1 }, false)).toBe('C’est fini ! Il manque un tunnel.')
    expect(lireBilan({ 'courbe-grande': 2 }, true)).toBe('C’est fini ! Il manque 2 grandes courbes. Regarde les trous sur le plan.')
  })
})

describe('la voix de l’appareil', () => {
  let voix: Array<{ lang: string; name: string; localService: boolean }> = []
  let gestes: string[] = []
  let racine: Root | undefined
  beforeEach(() => {
    voix = []
    gestes = []
    localStorage.clear()
    const s = Object.assign(new EventTarget(), {
      onvoiceschanged: null,
      getVoices: () => voix,
      cancel: () => void gestes.push('tait'),
      speak: (p: { text: string; volume: number }) => void gestes.push(`${p.text} ${p.volume}`),
    })
    vi.stubGlobal('speechSynthesis', s)
    vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(t: string) { this.text = t } })
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  })
  afterEach(async () => {
    await act(async () => racine?.unmount())
    racine = undefined
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const montrer = async () => {
    const lieu = document.createElement('div')
    const Temoin = () => createElement('p', null, useVoixFrancaise() ? 'oui' : 'non')
    racine = createRoot(lieu)
    await act(async () => racine!.render(createElement(Temoin)))
    return lieu
  }

  it('préfère une voix de France qui parle sans réseau, et reconnaît « fr_CA »', () => {
    voix = [{ lang: 'en-US', name: 'a', localService: true }, { lang: 'frr', name: 'frison', localService: true }]
    expect(voixFrancaise()).toBeUndefined()
    voix.push({ lang: 'fr-FR', name: 'réseau', localService: false }, { lang: 'fr_CA', name: 'locale', localService: true })
    expect(voixFrancaise()?.name).toBe('locale')
    voix.push({ lang: 'fr-FR', name: 'la bonne', localService: true })
    expect(voixFrancaise()?.name).toBe('la bonne')
  })
  it('apparaît quand la voix arrive en retard', async () => {
    const lieu = await montrer()
    expect(lieu.textContent).toBe('non')
    voix = [{ lang: 'fr-FR', name: 'a', localService: true }]
    await act(async () => void speechSynthesis.dispatchEvent(new Event('voiceschanged')))
    expect(lieu.textContent).toBe('oui')
  })
  it('regarde de nouveau, là où l’appareil ne prévient pas', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('speechSynthesis', { getVoices: () => voix, cancel: () => {}, speak: () => {} })
    const lieu = await montrer()
    voix = [{ lang: 'fr-FR', name: 'a', localService: true }]
    await act(async () => vi.advanceTimersByTime(2000))
    expect(lieu.textContent).toBe('oui')
  })
  it('fait taire la phrase d’avant, et ne dit rien à volume nul', () => {
    dire('Une.', 1)
    dire('Deux.', 0)
    expect(gestes).toEqual(['tait', 'Une. 1', 'tait'])
  })
  it('suit « Au calme » et le bouton « Son »', () => {
    expect(gainVoix()).toBe(1)
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ volumes: { voix: 'doux' } }))
    expect(gainVoix()).toBe(0.35)
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ son: false }))
    expect(gainVoix()).toBe(0)
  })
})
