import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { consigne } from '../../src/domaine/montage'
import { decoder } from '../../src/domaine/partage'
import { COTES_DEFAUT, catalogue, indexer } from '../../src/domaine/pieces'
import { CLE_TRAIN } from '../../src/etat/preferences'
import { dire, gainVoix, useVoixFrancaise, voixFrancaise } from '../../src/etat/voix'
import { lireAppui, lireBilan, lireConsigne, lireEchange, lireEncore, lireFete, lirePlateau } from '../../src/vues/lecture'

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
    expect(lue('aiguillage-gauche')).toBe('L’aiguillage. Tout droit, la branche à gauche.')
    expect(lue('aiguillage-droit')).toBe('L’aiguillage. Tout droit, la branche à droite.')
    expect(lue('aiguillage-y')).toMatch(/^Le i grec à un bouton\. Le bout (étroit|large) d’abord\.$/)
    expect(lue('aiguillage-y-boutons')).toMatch(/^Le i grec à deux boutons\. Le bout (étroit|large) d’abord\.$/)
  })
  it('dit les Y d’un croisement en une phrase, et d’où repart la seconde boucle', () => {
    const c: Circuit = { id: 'x', nom: 'x', elements: decoder('XWVVLDDDDDLUeGCwxVVLGGGGggLUEddC')! }
    const dit = (rang: number) => lireConsigne(c.elements[rang]!.piece, consigne(c, cat, rang))
    expect(dit(0)).toBe('Le i grec à un bouton. Pose-le le premier.')
    expect(dit(1)).toBe('Le i grec à deux boutons. Emboîte les deux bouts étroits.')
    expect(dit(2)).toBe('La très grande droite. Voie de gauche du i grec.')
    expect(dit(14)).toBe('La droite courte. Rejoins le i grec.')
    expect(dit(17)).toBe('La très grande droite. Voie de droite de l’autre i grec.')
  })
  it('ne laisse à aucune pièce de deux-points, de chiffre ni de « Y » seul', () => {
    for (const p of cat.values()) expect(lue(p.id, 1), p.id).toMatch(/^(Le |La |L’)[^:\dY]+\.$/)
  })
  it('la même pièce une fois de plus : « Encore… », et ce qu’il faut pour la poser', () => {
    const encore = (piece: string, sens?: 1 | -1) => lireEncore(piece, consigne({ id: 'x', nom: 'x', elements: [sens ? { piece, sens } : { piece }] }, cat, 0))
    expect(encore('courbe-grande', 1)).toBe('Encore une grande courbe, à gauche.')
    expect(encore('droite-longue')).toBe('Encore une droite longue.')
    expect(encore('rampe', 1)).toBe('Encore une rampe de pont, elle monte.')
    expect(encore('aiguillage-droit')).toBe('Encore un aiguillage, la branche à droite.')
    for (const p of cat.values()) expect(encore(p.id, 1), p.id).toMatch(/^Encore une? [^:\dY]+[^.]\.$/)
  })
  it('dit l’appui du pont, l’échange et le bilan', () => {
    expect(lireAppui('Un pilier : le rail suivant ira dessus.')).toBe('Un pilier. Le rail suivant ira dessus.')
    expect(lireAppui('Le tunnel : pose-le sur la voie. Le pont ira dessus.')).toBe('Le tunnel. Pose-le sur la voie. Le pont ira dessus.')
    const petite = { piece: 'droite-108' }
    const tres = { piece: 'droite-72' }
    expect(lireEchange([petite], 1)).toBe('Tu ne l’as pas ? À la place, prends une petite droite. Puis touche le bouton rouge.')
    expect(lireEchange([petite, tres, tres], 2)).toBe('Tu ne l’as pas ? À la place, prends une petite droite et 2 très petites droites. Ça remplace aussi le rail suivant. Puis touche le bouton rouge.')
    expect(lireBilan({}, false)).toBe('Bravo ! Toutes les pièces y sont. Regarde ton plateau : il doit être vide. À toi ! Fais rouler ton vrai train.')
    // Un tunnel reste à poser par-dessus la voie : le plateau n'est pas encore vide.
    expect(lireBilan({}, false, 1)).toBe('Bravo ! Toutes les pièces y sont. Regarde ton plateau : il ne doit rester que le tunnel. À toi ! Pose le tunnel, puis fais rouler ton train.')
    expect(lireBilan({}, false, 2)).toContain('il ne doit rester que les tunnels.')
    expect(lirePlateau({ 'courbe-grande': 8, tunnel: 1 })).toBe('Prépare ton plateau. Sors juste ces pièces : 8 grandes courbes et un tunnel.')
    expect(lireFete({}, true)).toBe('Bravo, tu l’as monté ! Ton étoile est allumée.')
    expect(lireFete({ 'courbe-grande': 1 }, false)).toBe('Bravo, tu l’as monté ! Il est rangé dans « Mes circuits ». Il manquait une grande courbe.')
    expect(lireBilan({ tunnel: 1 }, false)).toBe('C’est fini ! Il manque un tunnel.')
    // Les parents ont coupé le plateau (issue 1095) : on n'en parle pas.
    expect(lireBilan({}, false, 0, true)).toBe('Bravo ! Toutes les pièces y sont. À toi ! Fais rouler ton vrai train.')
    expect(lireBilan({ 'courbe-grande': 2 }, true)).toBe('C’est fini ! Il manque 2 grandes courbes. Regarde les trous sur le plan.')
  })
})

describe('la voix de l’appareil', () => {
  let voix: Array<{ lang: string; name: string; localService: boolean; default?: boolean }> = []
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

  it('ne prend qu’une voix de l’appareil, de préférence de France, et reconnaît « fr_CA »', () => {
    voix = [{ lang: 'en-US', name: 'a', localService: true }, { lang: 'frr', name: 'frison', localService: true }]
    expect(voixFrancaise()).toBeUndefined()
    voix.push({ lang: 'fr-FR', name: 'réseau', localService: false, default: true })
    expect(voixFrancaise()).toBeUndefined()
    voix.push({ lang: 'fr_CA', name: 'locale', localService: true })
    expect(voixFrancaise()?.name).toBe('locale')
    voix.push({ lang: 'fr-FR', name: 'la bonne', localService: true })
    expect(voixFrancaise()?.name).toBe('la bonne')
    voix.push({ lang: 'fr-FR', name: 'choisie', localService: true, default: true }, { lang: 'fr-CA', name: 'ailleurs', localService: true, default: true })
    expect(voixFrancaise()?.name).toBe('choisie')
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
  it('sans voix donnée, laisse l’appareil choisir : la porte des grands parle comme avant', () => {
    const dites: SpeechSynthesisUtterance[] = []
    vi.stubGlobal('speechSynthesis', { getVoices: () => voix, cancel: () => {}, speak: (p: SpeechSynthesisUtterance) => void dites.push(p) })
    voix = [{ lang: 'fr-FR', name: 'a', localService: true }]
    dire('Va chercher un grand.', 1)
    expect(dites[0]).toMatchObject({ text: 'Va chercher un grand.', lang: 'fr-FR', volume: 1, rate: 1 })
    expect(dites[0]!.voice).toBeUndefined()
  })
  it('suit « Au calme » et le bouton « Son »', () => {
    expect(gainVoix()).toBe(1)
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ volumes: { voix: 'doux' } }))
    expect(gainVoix()).toBe(0.35)
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ son: false }))
    expect(gainVoix()).toBe(0)
  })
})
