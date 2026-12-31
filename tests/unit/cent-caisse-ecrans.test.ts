import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { contenu } from '../../src/domaine/copie'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COFFRETS, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { proposer, retenir, type Memoire } from '../../src/domaine/solveur'
import { surprendre } from '../../src/domaine/surprise'
import { aSortir, defautsDeMontage } from '../../src/domaine/validation'
import { useMagasin } from '../../src/etat/magasin'
import { dire } from '../../src/vues/CopieDonnees'
import { direAvecLeRail } from '../../src/vues/JeVeux'
import { Picto } from '../../src/vues/Picto'

/** Anciens constats bas : ce qui s'écrit et se dessine à partir de la caisse. */
const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (code: string) => ({ id: code, nom: 'Essai', elements: decoder(code)! })
const dessin = (id: string) => renderToStaticMarkup(createElement(Picto, { id }))

const clair = (c: string) => {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  return 0.2126 * r + 0.7152 * v + 0.0722 * b + 0.05
}
const contraste = (a: string, b: string) => Math.max(clair(a), clair(b)) / Math.min(clair(a), clair(b))

describe('un pont sans tunnel ni pilier dans la caisse (issue 921)', () => {
  const colline = circuit('DDDDDGLLDDDDDGMN')
  const phrase = (inv: Record<string, number>) => direAvecLeRail(aSortir(colline, cat, inv), inv).replaceAll('\u00a0', ' ')
  it('« La colline » demande l’un ou l’autre', () => {
    expect(phrase({ 'courbe-grande': 12 })).toBe('1 tunnel ou 1 pilier')
    expect(phrase({ tunnel: 1 })).toBe('1 tunnel')
    expect(phrase({ pilier: 1 })).toBe('1 pilier')
  })
})

describe('un lien écrit à la main (issue 350)', () => {
  const defauts = (code: string) => defautsDeMontage(circuit(code), cat, COTES_DEFAUT.largeur).map((d) => d.detail)
  it('une mini-droite sans sa jumelle est dite', () => {
    expect(defauts('GGGGeGGGGe')).toEqual([expect.stringContaining('Il manque une mini-droite')])
    expect(defauts('GGGGeEGGGGeE')).toEqual([])
    // Le grand pont, lui, se pose maintenant dans l'atelier : rien à redire.
    expect(defauts('GGGGOGGGGO')).toEqual([])
  })
})

describe('les décors dans une copie (issue 874)', () => {
  it('ceux d’un circuit qu’on ne garde plus se disent à part', () => {
    const arbre = { genre: 'arbre' as const, variante: 0, x: 0, y: 0 }
    const d = { ...DONNEES_DEFAUT, favoris: [{ circuit: circuit('GGGGGGGG'), ajoute: 1 }], decors: { GGGGGGGG: [arbre, { ...arbre, x: 90 }], LGGGGLGGGG: [arbre] } }
    expect(contenu(d)).toMatchObject({ decors: 2, decorsAilleurs: 1 })
    expect(dire(contenu(d))).toBe('1 circuit gardé, 2 décors posés et 1 décor de circuits non gardés')
  })
})

describe('« Tout remettre à neuf » (issue 919)', () => {
  it('vide tout sauf les mesures, et s’annule', () => {
    const cotes = { ...COTES_DEFAUT, droiteLongue: 210 }
    useMagasin.setState({ ...DONNEES_DEFAUT, cotes, inventaire: { arbre: 3 }, nomCaisse: 'Rouge', favoris: [{ circuit: circuit('GGGGGGGG'), ajoute: 1 }], dejaVus: ['GGGGGGGG'], montage: { circuit: 'GGGGGGGG', etape: 3, absentes: [] } })
    const m = () => useMagasin.getState()
    m().remettreANeuf()
    expect(m()).toMatchObject({ inventaire: {}, nomCaisse: '', favoris: [], dejaVus: [], montage: null, cotes })
    expect(JSON.parse(localStorage.getItem('tchoutchou-v1')!).state).toMatchObject({ inventaire: {}, favoris: [], cotes })
    m().annulerCopie()
    expect(m()).toMatchObject({ inventaire: { arbre: 3 }, nomCaisse: 'Rouge', dejaVus: ['GGGGGGGG'], montage: { etape: 3 }, cotes })
    expect(m().favoris).toHaveLength(1)
  })
})

describe('les petits dessins', () => {
  it('les cinq droites sont à la même échelle (issues 354, 504 et 784)', () => {
    const ids = ['droite-240', 'droite-longue', 'droite-courte', 'droite-108', 'droite-72']
    const large = (id: string) => {
      const [, a, b] = /d="M([\d.]+) 24H([\d.]+)"/.exec(dessin(id))!
      return Number(b) - Number(a)
    }
    const parMm = ids.map((id) => large(id) / cat.get(id)!.longueur!)
    for (const x of parMm) expect(x).toBeCloseTo(parMm[0]!, 3)
    // La très grande et la longue ne se confondent plus : au moins un huitième du dessin les sépare.
    expect(large('droite-240') - large('droite-longue')).toBeGreaterThan(8)
  })
  it('le bord du bois et des rampes se détache du feutre (issue 428)', () => {
    for (const id of ['droite-longue', 'courbe-grande', 'courbe-petite', 'rampe', 'aiguillage-gauche', 'droite-54-trous']) {
      const bord = /stroke="(#[0-9a-f]{6})" stroke-width="1[59]"/.exec(dessin(id))![1]!
      expect(contraste(bord, '#3f9a6f'), id).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('des constats qui ne se reproduisent plus', () => {
  const chercher = { essais: 2500, nombre: 6, largeur: COTES_DEFAUT.largeur }
  it('coffret de 20 : tous ses circuits passent avant qu’un lot n’ait que du déjà vu (issues 257 et 999)', () => {
    const { contenu: inv } = COFFRETS[0]!
    let memoire: Memoire = { dejaVus: [], recentes: [] }
    const neufs = [1, 2, 3, 4, 5].map((graine) => {
      const lot = proposer(inv, cat, { graine, ...chercher, ...memoire })
      memoire = retenir(memoire, lot)
      return lot.filter((p) => !p.dejaVue).length
    })
    expect(neufs).toEqual([6, 2, 0, 0, 0])
    let autre: Memoire = { dejaVus: [], recentes: [] }
    const sortis = Array.from({ length: 8 }, (_, i) => {
      const p = surprendre(inv, cat, { graine: 13 + i * 7919, ...chercher, ...autre })!
      autre = retenir(autre, [p])
      return p.circuit.id
    })
    expect(new Set(sortis).size).toBe(8)
  })
  it('480 rails et caisse décuplée : le plus grand circuit dépasse les trois quarts (issues 221 et 742)', () => {
    const inv = { 'courbe-grande': 160, 'courbe-petite': 100, 'droite-longue': 100, 'droite-courte': 100, rampe: 20, pilier: 20, tunnel: 10, 'droite-240': 20, 'droite-108': 20, 'droite-72': 20, 'pont-arcs': 10 }
    for (const graine of [1, 2, 3]) expect(Math.max(...proposer(inv, cat, { graine, ...chercher, grand: true }).map((p) => p.rails)), `graine ${graine}`).toBeGreaterThan(360)
  })
})
