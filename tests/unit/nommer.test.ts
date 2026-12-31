import { beforeEach, describe, expect, it } from 'vitest'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { avecSonNom, longueurDuNom, nomPartage, renommer } from '../../src/domaine/nommer'
import { depuisFragment, nomPropre, versFragment } from '../../src/domaine/partage'
import { assainir, DONNEES_DEFAUT, type Favori } from '../../src/domaine/sauvegarde'
import { suivre, useMagasin } from '../../src/etat/magasin'

const G = { piece: 'courbe-grande', sens: 1 as const }
const L = { piece: 'droite-longue' }
const rond = { id: 'a', nom: 'Le carré', elements: Array(8).fill(G) }
const ovale = { id: 'b', nom: 'L’ovale', elements: [...Array(4).fill(G), L, ...Array(4).fill(G), L] }
const FAVORIS: Favori[] = [{ circuit: rond, ajoute: 1, monte: { dernier: 5, fois: 3 } }, { circuit: ovale, ajoute: 2 }]
const noms = (f: Favori[]) => f.map((x) => x.circuit.nom)

describe('nomPropre : les caractères invisibles (issue 983)', () => {
  it.each([
    ['un sens forcé', 'Le\u202e tour', 'Le tour'],
    ['un saut de ligne et un octet nul', 'Le\r\ngrand\u0000tour', 'Le grand tour'],
    ['des espaces de largeur nulle', '\u200bLe tour\ufeff', 'Le tour'],
    ['rien de visible', ' \u200b\u3164\u2060 ', ''],
    ['un liant seul', '\u200d', ''],
  ])('%s', (_, brut, propre) => expect(nomPropre(brut)).toBe(propre))

  it('les accents, les émojis composés et les autres écritures restent', () => {
    for (const nom of ['L’été de Noël', '👩‍👩‍👧 et 🚂', '🏴‍☠️', 'قطار', '環状線', '7']) expect(nomPropre(nom)).toBe(nom)
  })
})

describe('renommer un circuit gardé', () => {
  it('change le nom, et rien d’autre', () => {
    const r = renommer(FAVORIS, rond, '  Le tour du salon ')
    expect(r[0]).toEqual({ ...FAVORIS[0], circuit: { ...rond, nom: 'Le tour du salon' } })
    expect(r[1]).toBe(FAVORIS[1])
  })

  it('vide, invisible, identique ou pas gardé : la liste revient telle quelle', () => {
    for (const nom of ['', '   ', '\u200b', 'Le carré']) expect(renommer(FAVORIS, rond, nom)).toBe(FAVORIS)
    expect(renommer(FAVORIS, { ...ovale, id: 'z', elements: [G] }, 'X')).toBe(FAVORIS)
  })

  it('très long : coupé à quarante caractères entiers ; un nom d’un lien, déjà plus long, garde sa longueur', () => {
    expect(Array.from(noms(renommer(FAVORIS, rond, '🚂'.repeat(200)))[0]!)).toHaveLength(40)
    expect(longueurDuNom('x'.repeat(55))).toBe(55)
    expect(longueurDuNom('x')).toBe(40)
  })

  it('en double : permis, et dit, sans regarder les majuscules', () => {
    const r = renommer(FAVORIS, ovale, 'le CARRÉ')
    expect(noms(r)).toEqual(['Le carré', 'le CARRÉ'])
    expect(nomPartage(r, ovale)).toBe(true)
    expect(nomPartage(FAVORIS, ovale)).toBe(false)
  })

  it('la même forme venue d’ailleurs porte le nom donné', () => {
    const r = renommer(FAVORIS, rond, 'Le mien')
    expect(avecSonNom(r, { ...rond, id: 'idee-7', nom: 'Le rond' }).nom).toBe('Le mien')
    const autre = { ...rond, id: 'x', elements: [G] }
    expect(avecSonNom(r, autre)).toBe(autre)
  })
})

describe('le nom suit le circuit', () => {
  beforeEach(() => useMagasin.setState({ ...DONNEES_DEFAUT, favoris: FAVORIS, ouvert: null, defis: false, collection: false, marquage: null }))

  it('dans le lien, que toutes les versions lisent, et la copie de secours', () => {
    const [f] = renommer(FAVORIS, rond, 'Tour & détour 100 % 🚂')
    expect(depuisFragment(versFragment(f!.circuit))?.nom).toBe('Tour & détour 100 % 🚂')
    const l = lireCopie(ecrireCopie({ ...DONNEES_DEFAUT, favoris: [f!] }, 10), 10)
    expect(l.ok && noms(l.donnees.favoris)).toEqual(['Tour & détour 100 % 🚂'])
    expect(noms(assainir({ favoris: [{ ...f, circuit: { ...f!.circuit, nom: '\u202e' } }] }).favoris)).toEqual(['Circuit'])
  })

  it('sur la fiche ouverte, et sur celle qu’on ouvre depuis les idées', () => {
    const m = useMagasin.getState()
    m.ouvrir(rond)
    m.renommerCircuit(rond, 'Le mien')
    expect(useMagasin.getState().ouvert?.nom).toBe('Le mien')
    m.ouvrir({ ...rond, id: 'idee', nom: 'Le rond' })
    expect(useMagasin.getState().ouvert).toMatchObject({ id: 'idee', nom: 'Le mien' })
    useMagasin.setState({ defis: true })
    m.ouvrir({ ...rond, id: 'defi', nom: 'Que des virages' })
    expect(useMagasin.getState().ouvert?.nom).toBe('Que des virages')
  })

  it('dans l’atelier, quand on le modifie', () => {
    const m = useMagasin.getState()
    m.renommerCircuit(rond, 'Le mien')
    m.ouvrirAtelier(useMagasin.getState().favoris[0]!.circuit)
    expect(useMagasin.getState().brouillon?.nom).toBe('Le mien (2)')
  })

  it('« Annuler » le drapeau ne rend pas l’ancien nom', () => {
    const m = useMagasin.getState()
    m.marquerMonte(rond)
    m.renommerCircuit(rond, 'Le mien')
    m.annulerMarquage()
    expect(noms(useMagasin.getState().favoris)).toEqual(['Le mien', 'L’ovale'])
  })

  it('renommé dans un autre onglet, la fiche ouverte ici le suit', () => {
    const m = useMagasin.getState()
    m.ouvrir(rond)
    const s = useMagasin.getState()
    expect(suivre({ ...DONNEES_DEFAUT, favoris: renommer(FAVORIS, rond, 'Ailleurs') }, s).ouvert?.nom).toBe('Ailleurs')
  })
})
