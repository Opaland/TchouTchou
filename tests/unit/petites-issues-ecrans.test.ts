// @vitest-environment jsdom
/** Les reprises des petites issues (lot 261), sur les vrais écrans montés dans une page. */
import { act, createElement, type FunctionComponent } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { proposer } from '../../src/domaine/solveur'
import { useAssistant } from '../../src/etat/assistant'
import { NOM_CLE, useCle } from '../../src/etat/cle'
import { useMagasin } from '../../src/etat/magasin'
import { useSaisies } from '../../src/etat/saisies'
import { creerGardeAiguillage } from '../../src/jeu/vues/garde'
import { Atelier } from '../../src/vues/Atelier'
import { CODES } from '../../src/vues/codeAdulte'
import { Favoris } from '../../src/vues/Favoris'
import { Idees } from '../../src/vues/Idees'
import { Montage } from '../../src/vues/Montage'
import { Reglages } from '../../src/vues/Reglages'

const CLE = 'sk-ant-essai-0000000000000000'
const AUTRE = 'sk-ant-autre-0000000000000000'
const OVALE = { id: 'ovale', nom: 'Ovale', elements: decoder('GGGGLLGGGGLL')! }

let racine: Root | undefined
let lieu: HTMLElement
const montrer = async (ecran: FunctionComponent<never>, props: object = {}) => {
  lieu = document.body.appendChild(document.createElement('div'))
  racine = createRoot(lieu)
  await act(async () => racine!.render(createElement(ecran as FunctionComponent, props)))
}
const bouton = (nom: string) => [...lieu.querySelectorAll('button')].find((b) => b.textContent!.trim() === nom)!
/** Un appui du doigt, à un instant choisi. */
const toucher = (b: HTMLElement, instant?: number) => {
  const e = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })
  if (instant !== undefined) Object.defineProperty(e, 'timeStamp', { value: instant })
  return act(async () => void b.dispatchEvent(e))
}
const taper = (champ: HTMLInputElement, texte: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(champ, texte)
    champ.dispatchEvent(new Event('input', { bubbles: true }))
  })

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const Guet = class { observe() {} unobserve() {} disconnect() {} }
  vi.stubGlobal('ResizeObserver', Guet)
  vi.stubGlobal('IntersectionObserver', Guet)
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('scrollTo', () => {})
  vi.stubGlobal('scrollBy', () => {})
  Element.prototype.scrollIntoView = () => {}
  localStorage.clear()
  useMagasin.setState({ ...DONNEES_DEFAUT, ouvert: null, onglet: 'idees', propositions: null, atelier: false, defis: false })
  useCle.setState({ cle: null, gardee: false, precedente: null })
  useSaisies.setState({ cle: '', seSouvenir: null, mesures: {}, refus: null })
})
afterEach(async () => {
  await act(async () => racine?.unmount())
  racine = undefined
  lieu?.remove()
  vi.unstubAllGlobals()
})

describe('Réglages : « Se souvenir » et la clé', () => {
  const ouvrir = async () => {
    await montrer(Reglages)
    const code = CODES.find(([lettres]) => lieu.querySelector('.mot')!.textContent === lettres)!
    await taper(lieu.querySelector('input')!, String(code[1]))
    await act(async () => lieu.querySelector('form')!.requestSubmit())
  }
  const souvenir = () => lieu.querySelector<HTMLInputElement>('[aria-describedby="cle-en-clair"]')!
  const risque = () => lieu.querySelector('#cle-en-clair')!.textContent!
  const champ = () => lieu.querySelector<HTMLInputElement>('#cle-anthropic')!
  const gardee = () => localStorage.getItem(NOM_CLE)
  const avoir = (cle: string, sur: boolean) => {
    if (sur) localStorage.setItem(NOM_CLE, cle)
    useCle.setState({ cle, gardee: sur })
  }

  it('dit le risque avant de cocher, et « est écrite » seulement quand elle l’est', async () => {
    await ouvrir()
    expect(risque()).toContain('Cochée, la clé est écrite en clair dans ce navigateur.')
    await toucher(souvenir())
    expect(risque()).toMatch(/^Une fois enregistrée, la clé sera écrite en clair/)
    await taper(champ(), CLE)
    expect(risque()).toMatch(/^Une fois enregistrée/)
    await toucher(bouton('Enregistrer la clé'))
    expect(gardee()).toBe(CLE)
    expect(risque()).toMatch(/^La clé est écrite en clair/)
  })

  it('pendant une saisie, la case ne touche pas à la clé gardée ; saisie effacée, elle en reparle', async () => {
    avoir(CLE, true)
    await ouvrir()
    await taper(champ(), 'sk-ant-au')
    await toucher(souvenir())
    expect(souvenir().checked).toBe(false)
    expect(gardee()).toBe(CLE)
    await toucher(souvenir())
    await toucher(souvenir())
    expect(gardee()).toBe(CLE)
    await taper(champ(), '')
    expect(souvenir().checked).toBe(true)
    expect(risque()).toMatch(/^La clé est écrite en clair/)
  })

  it('un changement de clé s’annule encore après avoir touché la case', async () => {
    avoir(CLE, true)
    await ouvrir()
    await taper(champ(), AUTRE)
    await toucher(bouton('Enregistrer la clé'))
    await toucher(souvenir())
    expect(gardee()).toBeNull()
    await toucher(bouton('Annuler'))
    expect(useCle.getState().cle).toBe(CLE)
  })
})

describe('« Demander à Claude » attend une clé', () => {
  it('plus après avoir quitté Réglages par le menu', () => {
    useAssistant.getState().chercherCle()
    useMagasin.getState().aller('reglages')
    expect(useAssistant.getState().attendCle).toBe(true)
    useMagasin.getState().aller('rails')
    expect(useAssistant.getState().attendCle).toBe(false)
  })
})

describe('un aiguillage tapoté', () => {
  it('tourne une fois par délai ; un appui ignoré ou refusé ne relance rien', () => {
    const essai = creerGardeAiguillage()
    const tape = (instant: number, libre = true, ou = 'bouton') => essai('a', { ou, instant }, () => libre)
    expect([0, 250, 600, 750].map((t) => tape(t))).toEqual(['tourne', 'ignore', 'ignore', 'tourne'])
    expect(tape(2000, false)).toBe('refuse')
    expect(tape(2300)).toBe('tourne')
    expect(tape(2400, true, 'table')).toBe('tourne')
    expect([essai('a', undefined, () => true), essai('a', undefined, () => true)]).toEqual(['tourne', 'tourne'])
  })
})

describe('« Revenir d’une pièce » enchaîné', () => {
  it('recule encore, mais un double appui ne compte que pour un', async () => {
    useMagasin.setState({ inventaire: { 'courbe-grande': 8, 'droite-longue': 4 } })
    useMagasin.getState().noterMontage(OVALE, 8, [], OVALE.elements)
    await montrer(Montage as FunctionComponent<never>, { circuit: OVALE, fermer: () => {} })
    const rang = () => lieu.querySelector('.etape .rang')!.textContent!.replace(/\s/g, ' ')
    expect(rang()).toBe('Pièce 9 sur 12')
    await toucher(bouton('Revenir d’une pièce'), 10_000)
    await toucher(bouton('Revenir d’une pièce'), 10_400)
    expect(rang()).toBe('Pièce 8 sur 12')
    await toucher(bouton('Revenir d’une pièce'), 10_800)
    await toucher(bouton('Revenir d’une pièce'), 11_200)
    await toucher(bouton('Revenir d’une pièce'), 11_600)
    expect(rang()).toBe('Pièce 6 sur 12')
  })
})

describe('les cartes comptent les tunnels posés à la main, comme la fiche', () => {
  const inventaire = { 'courbe-grande': 8, 'droite-longue': 4, tunnel: 3 }
  const TUNNELS = [4, 10].map((rang) => ({ genre: 'tunnel' as const, x: 0, y: 0, variante: 0, rang }))

  it('sur « Mes circuits »', async () => {
    useMagasin.setState({ inventaire, favoris: [{ circuit: OVALE, ajoute: 1 }] as never })
    await montrer(Favoris)
    const carte = () => lieu.querySelector('.resume')!.textContent!.replace(/\s/g, ' ')
    expect(carte()).toContain('1 tunnel')
    await act(async () => useMagasin.getState().definirDecors(OVALE, TUNNELS))
    expect(carte()).toContain('2 tunnels')
  })

  it('sur les idées', async () => {
    const cat = indexer(catalogue(COTES_DEFAUT))
    const [idee] = proposer(inventaire, cat, { graine: 1, essais: 300, nombre: 1, largeur: COTES_DEFAUT.largeur })
    const rangs = idee!.circuit.elements.flatMap((e, i) => (e.piece === 'droite-longue' ? [i] : [])).slice(0, 2)
    expect(rangs).toHaveLength(2)
    useMagasin.setState({ inventaire, propositions: [idee!] })
    await montrer(Idees)
    const carte = () => lieu.querySelector('.mesures-idee')!.textContent!.replace(/\s/g, ' ')
    expect(carte()).toContain('1 tunnel')
    await act(async () => useMagasin.getState().definirDecors(idee!.circuit, rangs.map((rang) => ({ genre: 'tunnel', x: 0, y: 0, variante: 0, rang }))))
    expect(carte()).toContain('2 tunnels')
  })
})

describe('l’atelier', () => {
  const etat = async (lettres: string) => {
    useMagasin.setState({ inventaire: { 'courbe-grande': 8, 'droite-longue': 4 }, atelier: true, brouillon: { elements: decoder(lettres)!, nom: '' } })
    await montrer(Atelier)
    return lieu.querySelector('.etat')!.textContent
  }
  it('ne sépare ni le « ! » de la boucle fermée, ni le nombre de ses pièces (issue 256)', async () => {
    expect(await etat('GGGGGGGG')).toContain('La boucle est fermée\u202f!')
  })
  it('garde « 3 pièces » d’un seul tenant', async () => {
    expect(await etat('GGL')).toContain('3\u00a0pièces posées.')
  })
})
