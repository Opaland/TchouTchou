import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reunirCaisses, toutes, type Caisses } from '../../src/domaine/caisses'
import { depuisLienCaisse, versLienCaisse } from '../../src/domaine/lien-caisse'
import { assainirAvancement } from '../../src/domaine/montage'
import { decoder, encoder } from '../../src/domaine/partage'
import { catalogue, COFFRET_ESSAI, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { assainir, CAISSES_MAX, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { signature } from '../../src/domaine/signature'
import { proposer, retenir, type Memoire } from '../../src/domaine/solveur'
import { surprendre } from '../../src/domaine/surprise'
import { recevoir, useMagasin } from '../../src/etat/magasin'

/** Anciens constats bas de la caisse, des liens et de la sauvegarde. */
const NOM = 'tchoutchou-v1'
const m = () => useMagasin.getState()
const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (code: string, nom = 'Essai') => ({ id: `c-${code}`, nom, elements: decoder(code)! })
const garde = () => JSON.parse(localStorage.getItem(NOM)!).state

beforeEach(() => {
  useMagasin.setState({ ...DONNEES_DEFAUT, ouvert: null, propositions: null, marquage: null, avant: null, materielAvant: null, plusAvant: [], avantCopie: null, memoireAvant: null, caisseProposee: null, memoireEssai: { dejaVus: [], recentes: [] } })
})
afterEach(() => vi.restoreAllMocks())

describe('deux fenêtres qui dépassent vingt caisses à elles deux (issue 981)', () => {
  const caisse = (id: number) => ({ id, nom: `C${id}`, inventaire: { arbre: id }, materiel: DONNEES_DEFAUT.materiel, avant: null, materielAvant: null, plusAvant: [] })
  const etat = (ids: number[]) => ({ idCaisse: 1, nomCaisse: 'C1', inventaire: { arbre: 1 }, materiel: DONNEES_DEFAUT.materiel, avant: null, materielAvant: null, plusAvant: [], autresCaisses: ids.map(caisse) })
  const suite = (n: number) => Array.from({ length: n - 1 }, (_, i) => i + 2)

  it('les vingt et une caisses se relisent toutes, et l’on n’en crée pas une de plus', async () => {
    const uni = reunirCaisses(etat(suite(18)), etat([...suite(18), 101, 102]), etat([...suite(18), 201]))
    const relu = assainir(uni)
    expect(relu.autresCaisses.map((c) => c.id)).toEqual([...suite(18), 101, 102, 201])
    localStorage.setItem(NOM, JSON.stringify({ state: { ...uni, cotesRevues: true }, version: 0 }))
    await useMagasin.persist.rehydrate()
    expect(toutes(m() as Caisses)).toHaveLength(CAISSES_MAX + 1)
    expect(m().creerCaisse('Encore')).toBe(false)
  })
})

describe('un échange de rails sans rapport avec le circuit (issue 599)', () => {
  const lire = (adapte: string) => assainirAvancement({ circuit: 'LLGGGGLLGGGG', etape: 2, absentes: [], adapte })
  it('est laissé de côté, et le montage reste', () => {
    for (const autre of ['GGGGGGGD', 'LLLL', 'LLGGGGLMNGGGG']) expect(lire(autre), autre).toEqual({ circuit: 'LLGGGGLLGGGG', etape: 2, absentes: [] })
  })
  it('un vrai échange est gardé', () => {
    for (const vrai of ['LLggGGGLLGGGG', 'CCCGGGGLLGGGG']) expect(lire(vrai)?.adapte, vrai).toBe(vrai)
  })
})

describe('le lien d’une caisse coupé en plein nombre (issue 855)', () => {
  const [seule, avecTrains] = [{ inventaire: { 'courbe-grande': 12, 'droite-longue': 24 }, materiel: {} }, { inventaire: { 'courbe-grande': 12 }, materiel: { locomotive: 1, wagon: 12 } }]
  it('entier, il se lit sans alerte, et une ancienne application n’y voit rien d’illisible', () => {
    for (const c of [seule, avecTrains]) {
      const lien = versLienCaisse(c)
      expect(depuisLienCaisse(lien)).toEqual(c)
      // Ce que lit une version d'avant : des couples « pièce.nombre », les zéros sautés.
      expect(new URLSearchParams(lien.slice(1)).get('caisse')!.split(',').every((x) => /^[a-z0-9-]+\.\d+$/.test(x))).toBe(true)
    }
  })
  it('coupé n’importe où, il le dit, ou ne se lit pas du tout', () => {
    for (const c of [seule, avecTrains]) {
      const lien = versLienCaisse(c)
      for (let n = '#caisse=gare.0,'.length; n < lien.length; n++) {
        const lu = depuisLienCaisse(lien.slice(0, n))
        expect(lu === null || (lu.illisibles ?? 0) > 0, lien.slice(0, n)).toBe(true)
      }
    }
  })
  it('un lien d’avant se lit comme avant', () => {
    expect(depuisLienCaisse('#caisse=courbe-grande.12&trains=locomotive.1')).toEqual({ inventaire: { 'courbe-grande': 12 }, materiel: { locomotive: 1 } })
  })
})

describe('« Surprends-moi », caisse vide (issue 999)', () => {
  it('ce qui a été montré pour le coffret d’essai survit à un rechargement', async () => {
    const lot = proposer(COFFRET_ESSAI.contenu, cat, { graine: 1, essais: 2500, nombre: 6, largeur: COTES_DEFAUT.largeur })
    m().definirPropositions(lot, 1, true)
    const texte = localStorage.getItem(NOM)!
    useMagasin.setState({ memoireEssai: { dejaVus: [], recentes: [] } })
    localStorage.setItem(NOM, texte)
    await useMagasin.persist.rehydrate()
    expect(m().memoireEssai.dejaVus).toEqual(lot.map((p) => p.circuit.id))
    // Une sauvegarde d'avant n'en dit rien ; une mémoire abîmée non plus.
    for (const abimee of [undefined, 'oups', { dejaVus: 3 }]) {
      localStorage.setItem(NOM, JSON.stringify({ state: { ...garde(), memoireEssai: abimee }, version: 0 }))
      await useMagasin.persist.rehydrate()
      expect(m().memoireEssai).toEqual({ dejaVus: [], recentes: [] })
    }
  })
  it('aucun circuit ne revient tant qu’il en reste un neuf à trouver', () => {
    for (const depart of [1, 1000, 77_777, 4_321_000]) {
      let memoire: Memoire = { dejaVus: [], recentes: [] }
      const sortis: string[] = []
      for (let i = 0; i < 30; i++) {
        const p = surprendre(COFFRET_ESSAI.contenu, cat, { graine: depart + i * 7919, essais: 2500, nombre: 6, largeur: COTES_DEFAUT.largeur, ...memoire })!
        memoire = retenir(memoire, [p])
        sortis.push(p.circuit.id)
      }
      const revu = sortis.findIndex((id, i) => sortis.indexOf(id) < i)
      const neufsApres = revu < 0 ? 0 : new Set(sortis.slice(revu).filter((id) => !sortis.slice(0, revu).includes(id))).size
      expect(neufsApres, `départ ${depart}, revu au rang ${revu}`).toBe(0)
    }
  })
})

describe('un lien arrive devant une copie non retouchée (issue 161)', () => {
  const ovale = circuit('LGGGGLGGGG', 'Ovale')
  it('la copie ne passe pas pour un circuit en cours, et celui d’avant retrouve sa place', () => {
    const enCours = { elements: decoder('GGG')!, nom: 'Le mien' }
    useMagasin.setState({ brouillon: enCours })
    m().ouvrirAtelier(circuit('GGGGGGGG', 'Le rond'))
    expect(m().brouillonAvant).toEqual(enCours)
    recevoir(ovale)
    expect(m()).toMatchObject({ atelier: false, brouillon: enCours, brouillonAvant: null })
  })
  it('une copie retouchée, elle, reste', () => {
    m().ouvrirAtelier(circuit('GGGGGGGG', 'Le rond'))
    m().poser([{ piece: 'droite-longue' }])
    recevoir(ovale)
    expect(encoder({ ...ovale, elements: m().brouillon!.elements })).toBe('GGGGGGGGL')
  })
})

describe('un nombre effacé puis retapé (issue 675)', () => {
  it('« Annuler » revient avec le nombre', () => {
    m().ajouter({ 'courbe-grande': 12 })
    m().ajouter({ arbre: 2 })
    const { avant, plusAvant } = m()
    m().regler('courbe-grande', 0, true)
    expect(m().avant).toBeNull()
    m().regler('courbe-grande', 1, true)
    m().regler('courbe-grande', 12, true)
    expect(m().avant).toEqual(avant)
    expect(m().plusAvant).toEqual(plusAvant)
    m().annuler()
    expect(m().inventaire).toEqual({ 'courbe-grande': 12 })
  })
  it('un autre nombre, un autre champ ou une autre caisse : rien ne revient', () => {
    m().ajouter({ 'courbe-grande': 12 })
    m().regler('courbe-grande', 0, true)
    m().regler('arbre', 1, true)
    m().regler('arbre', 0, true)
    m().regler('courbe-grande', 12, true)
    expect(m().avant).toBeNull()
    m().ajouter({ 'courbe-grande': 1 })
    m().regler('courbe-grande', 0, true)
    m().creerCaisse('Autre')
    m().regler('courbe-grande', 13, true)
    expect(m().avant).toBeNull()
  })
})

describe('des constats qui ne se reproduisent plus', () => {
  it('avec un seul aiguillage, une forme et son miroir ont la même signature (issue 351)', () => {
    expect(signature(circuit('YGGGGLGGGG'))).toBe(signature(circuit('yDDDDLDDDD')))
  })
})
