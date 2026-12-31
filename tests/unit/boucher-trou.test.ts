import { describe, expect, it } from 'vitest'
import { completer, coteDuRaccord, dansLeTrou, raccords, RACCORDS_MAX } from '../../src/domaine/atelier'
import { compter, type Element } from '../../src/domaine/circuit'
import { direPas } from '../../src/domaine/historique'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
/** Trois droites de 144 y valent deux droites de 216 : plusieurs réponses au même vide. */
const catBrio = indexer(catalogue(COTES_BRIO))
const rails = (code: string) => decoder(code)!
const circuit = (elements: Element[]) => ({ id: 't', nom: 't', elements })
const caisse: Inventaire = { 'courbe-grande': 12, 'courbe-petite': 6, 'droite-longue': 8, 'droite-courte': 8 }
const opt = { largeur: 40 }
const pieces = (s: Element[]) => JSON.stringify(Object.entries(compter(circuit(s))).sort())

describe('boucher le trou', () => {
  it('un vide de deux droites longues : jusqu’à trois raccords différents, qui ferment tous avec la caisse', () => {
    const debut = rails('LLGGGGLLGGGG').slice(2)
    const r = raccords(debut, caisse, catBrio, opt)
    if (r.etat !== 'trouves') throw new Error(r.etat)
    expect(r.suites.length).toBeGreaterThan(1)
    expect(r.suites.length).toBeLessThanOrEqual(RACCORDS_MAX)
    for (const s of r.suites) expect(valider(circuit([...debut, ...s]), catBrio, caisse, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok).toBe(true)
    // La plus courte d'abord, celle de « Finir tout seul » ; et jamais deux fois les mêmes pièces dans un autre ordre.
    expect(r.suites[0]).toEqual(completer(debut, caisse, catBrio, opt))
    expect(r.suites.map(pieces)).toContain(pieces(rails('CCC')))
    expect(new Set(r.suites.map(pieces)).size).toBe(r.suites.length)
    expect(r.suites.map((s) => s.length)).toEqual(r.suites.map((s) => s.length).sort((a, b) => a - b))
  })

  it('les droites se combinent : une longue, ou les petites de la maison bout à bout', () => {
    const debut = rails('LLGGGGLLGGGG').slice(1)
    const r = raccords(debut, { 'courbe-grande': 8, 'droite-longue': 3, 'droite-108': 2, 'droite-72': 4 }, cat, opt)
    if (r.etat !== 'trouves') throw new Error(r.etat)
    // Il ne reste aucune longue : 100 + 100, 100 + 50 + 50, 50 × 4, au jeu près.
    expect(r.suites.map(pieces)).toEqual([pieces(rails('UU')), pieces(rails('UTT')), pieces(rails('TTTT'))])
  })

  it('la même demande donne la même réponse', () => {
    const debut = rails('LGGCG')
    expect(raccords(debut, caisse, cat, opt)).toEqual(raccords(debut, caisse, cat, opt))
  })

  it('la caisse ne suffit pas : on dit quels rails il faudrait en plus, et ils ferment vraiment', () => {
    const debut = rails('GGGGGG')
    const r = raccords(debut, { 'courbe-grande': 6, 'droite-longue': 2 }, cat, opt)
    if (r.etat !== 'manque') throw new Error(r.etat)
    expect(r.manque).toEqual({ 'courbe-grande': 2 })
    expect(valider(circuit([...debut, ...r.suite]), cat, { 'courbe-grande': 8, 'droite-longue': 2 }, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok).toBe(true)
  })

  it('jamais deux boutons au même nom, ni deux petites courbes à la place d’une grande s’il y a autre chose', () => {
    // En LGDL, le même tracé et son miroir ont les mêmes rails ; en GGGG, une grande courbe se coupe en deux petites.
    for (const code of ['LGDL', 'GGGG', 'LGGCG', 'LGGL', 'GGGGGG']) {
      const r = raccords(rails(code), caisse, cat, opt)
      if (r.etat !== 'trouves') throw new Error(r.etat)
      expect(r.suites, code).toHaveLength(RACCORDS_MAX)
      const noms = r.suites.map((s) => pieces(s) + coteDuRaccord(s))
      expect(new Set(noms).size, code).toBe(noms.length)
    }
    const r = raccords(rails('GGGG'), caisse, cat, opt)
    if (r.etat !== 'trouves') throw new Error(r.etat)
    for (const s of r.suites) expect(s.filter((e) => e.piece === 'courbe-petite')).toEqual([])
  })

  it('faute d’autre chose, la variante en petites courbes est montrée', () => {
    const r = raccords(rails('GGGGGG'), { 'courbe-grande': 8, 'courbe-petite': 2 }, cat, opt)
    if (r.etat !== 'trouves') throw new Error(r.etat)
    expect(r.suites.map(pieces)).toEqual([pieces(rails('GG')), pieces([{ piece: 'courbe-grande', sens: 1 }, { piece: 'courbe-petite', sens: 1 }, { piece: 'courbe-petite', sens: 1 }])])
  })

  it('un détour qui prend les rails de la caisse demande moins : deux rails, pas trois ou quatre', () => {
    const cas: Array<[string, Inventaire]> = [
      ['LGDL', { 'courbe-grande': 8, 'droite-longue': 8 }],
      ['LLLL', { 'courbe-grande': 12, 'droite-longue': 4, 'droite-courte': 2 }],
    ]
    for (const [code, inv] of cas) {
      const r = raccords(rails(code), inv, cat, opt)
      if (r.etat !== 'manque') throw new Error(r.etat)
      expect(Object.values(r.manque).reduce((s, n) => s + n, 0), code).toBe(2)
      expect(r.auMoins).toBe(true)
      const avec = { ...inv }
      for (const [id, n] of Object.entries(r.manque)) avec[id] = (avec[id] ?? 0) + n
      expect(valider(circuit([...rails(code), ...r.suite]), cat, avec, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok, code).toBe(true)
    }
  })

  it('au-delà de deux rails, ce n’est qu’un exemple', () => {
    expect(raccords(rails('GG'), { 'courbe-grande': 2 }, cat, opt)).toMatchObject({ etat: 'manque', manque: { 'courbe-grande': 6 }, auMoins: false })
  })

  it('une seule des deux courbes est là : il n’en manque qu’une', () => {
    const r = raccords(rails('GGGGGG'), { 'courbe-grande': 7 }, cat, opt)
    expect(r).toMatchObject({ etat: 'manque', manque: { 'courbe-grande': 1 } })
  })

  it('rien à boucher, ou deux voies qui se touchent : rien', () => {
    expect(raccords([], caisse, cat, opt).etat).toBe('rien')
    expect(raccords(rails('GGGGGGGG'), caisse, cat, opt).etat).toBe('rien')
    expect(raccords(rails('GGGGGGGGL'), caisse, cat, opt).etat).toBe('rien')
  })

  it('un zigzag que seul « Finir tout seul » rattrape par symétrie est proposé aussi', () => {
    const debut = rails('GDGDGDG')
    const inv = { ...caisse, 'courbe-grande': 40 }
    const seul = completer(debut, inv, cat, { ...opt, essais: 200 })
    expect(seul).not.toBeNull()
    expect(raccords(debut, inv, cat, { ...opt, essais: 200 })).toMatchObject({ etat: 'trouves' })
  })

  it('le doigt dans le vide entre les deux bouts, pas ailleurs', () => {
    // La voie va de (0, 0) à (0, 410) en demi-tour : le vide est entre les deux.
    const demi = rails('GGGG')
    expect(dansLeTrou(demi, cat, { x: 5, y: 205 }, 30)).toBe(true)
    expect(dansLeTrou(demi, cat, { x: 205, y: 205 }, 30)).toBe(false)
    expect(dansLeTrou(demi, cat, { x: 0, y: 500 }, 30)).toBe(false)
    expect(dansLeTrou([], cat, { x: 0, y: 0 }, 30)).toBe(false)
  })

  it('« Annuler » dit ce qu’il défait', () => {
    expect(direPas({ quoi: 'raccord', rang: 3, avant: [], apres: rails('L') }, 'annuler')).toBe('Annulé : « Boucher le trou ».')
  })
})
