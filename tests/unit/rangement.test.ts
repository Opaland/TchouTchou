// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { estAbime } from '../../src/domaine/abime'
import type { Circuit } from '../../src/domaine/circuit'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { decoder } from '../../src/domaine/partage'
import { aRanger, assainirRangement, basculerRange, circuitARanger, commencerRangement, rangementDe, resteARanger, toutRange } from '../../src/domaine/rangement'
import { assainir, DONNEES_DEFAUT, FAVORIS_MAX } from '../../src/domaine/sauvegarde'
import { suivre, useMagasin } from '../../src/etat/magasin'

const c = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })
const rond = c('GGGGGGGG')
const ovale = c('GGGGLGGGGL')
const EN_ROUTE = { circuit: 'GGGGLGGGGL', adapte: 'GGGGCGGGGC', manque: { tunnel: 1 }, faits: ['courbe-grande'] }

describe('le rangement, relu sur l’appareil', () => {
  it('garde un rangement sain tel quel, et accepte l’ancien enregistrement qui n’en a pas', () => {
    expect(assainir({ rangement: EN_ROUTE }).rangement).toEqual(EN_ROUTE)
    expect(assainir({ inventaire: {} }).rangement).toBeNull()
  })
  it.each([null, 'GGGG', {}, { circuit: 12, faits: [] }, { circuit: 'GG<b>', faits: [] }])('ignore %j', (v) => expect(assainirRangement(v)).toBeNull())
  it('ignore ce qui est abîmé dedans, et garde le reste', () => {
    expect(assainirRangement({ circuit: 'GGGG', adapte: '??', manque: { tunnel: 1, rampe: -2, pilier: 1.5, licorne: 3 }, faits: ['tunnel', 'tunnel', 'licorne', 4] })).toEqual({ circuit: 'GGGG', manque: { tunnel: 1 }, faits: ['tunnel'] })
    expect(assainirRangement({ circuit: 'GGGG', adapte: 'GGGG', manque: 'oups', faits: 'oups' })).toEqual({ circuit: 'GGGG', faits: [] })
  })
  it('une sauvegarde au rangement illisible est mise de côté avant d’être réécrite ; une saine, non', () => {
    const texte = (rangement: unknown) => JSON.stringify({ state: { rangement }, version: 0 })
    for (const v of ['oups', { circuit: '??', faits: [] }, { ...EN_ROUTE, faits: ['licorne'] }, { ...EN_ROUTE, adapte: 3 }, { ...EN_ROUTE, manque: { licorne: 1 } }]) expect(estAbime(texte(v)), JSON.stringify(v)).toBe(true)
    for (const v of [null, undefined, EN_ROUTE, { circuit: 'GGGG', faits: [] }]) expect(estAbime(texte(v)), JSON.stringify(v)).toBe(false)
  })
  it('comme le guide, il tient à l’appareil : il ne part pas dans la copie de secours', () => {
    const texte = ecrireCopie({ ...DONNEES_DEFAUT, inventaire: { tunnel: 1 }, rangement: EN_ROUTE }, 0)
    expect(texte).not.toContain('rangement')
    const lu = lireCopie(texte.replace('"donnees": {', `"donnees": {"rangement": ${JSON.stringify(EN_ROUTE)},`), 0)
    expect(lu.ok && lu.donnees.rangement).toBeNull()
    expect(lu.ok && lu.donnees.inventaire).toEqual({ tunnel: 1 })
  })
})

describe('les places restées vides au guide', () => {
  it('sont gardées avec le rangement, et ce qui est illisible est ignoré', () => {
    expect(commencerRangement(ovale, ovale.elements, { 'droite-longue': 1 }, [4])?.trous).toEqual([4])
    expect(assainirRangement({ circuit: 'GGGG', faits: [], trous: [1, 1, -1, 1.5, 12, 'x'] })).toEqual({ circuit: 'GGGG', faits: [], trous: [1] })
    expect(assainirRangement({ circuit: 'GGGG', faits: [], trous: 'oups' })).toEqual({ circuit: 'GGGG', faits: [] })
  })
})

describe('la liste à remettre dans la caisse', () => {
  it('dans l’ordre de « Mes rails », sans les pièces qu’on n’avait pas trouvées', () => {
    expect(aRanger({ tunnel: 1, 'courbe-grande': 8, 'droite-longue': 2, pilier: 1 }, { 'courbe-grande': 1, tunnel: 1 })).toEqual([['droite-longue', 2], ['courbe-grande', 7], ['pilier', 1]])
  })
  it('se coche, se décoche, et finit quand tout y est', () => {
    const liste = aRanger({ 'courbe-grande': 8, 'droite-longue': 2 })
    const un = basculerRange(commencerRangement(ovale)!, 'courbe-grande')
    expect(toutRange(un, liste)).toBe(false)
    expect(toutRange(basculerRange(un, 'droite-longue'), liste)).toBe(true)
    expect(basculerRange(un, 'courbe-grande').faits).toEqual([])
    expect(toutRange(null, [])).toBe(false)
  })
  it('« C’est fini » se retient, se relit, et ne laisse plus rien à ranger ; une valeur abîmée ne finit rien', () => {
    const r = { ...commencerRangement(ovale)!, faits: ['courbe-grande', 'droite-longue'] }
    expect(resteARanger(r, ovale)).toBe(true)
    expect(resteARanger({ ...r, fini: true }, ovale)).toBe(false)
    expect(resteARanger(null, ovale)).toBe(false)
    expect(assainirRangement({ ...r, fini: true })?.fini).toBe(true)
    expect(assainirRangement({ ...r, fini: 'oui' })).toEqual(r)
  })
  it('suit les rails échangés pendant le montage', () => {
    const r = commencerRangement(ovale, c('GGGGCGGGGC').elements)
    expect(circuitARanger(r, ovale).elements.filter((e) => e.piece === 'droite-courte')).toHaveLength(2)
    expect(circuitARanger(commencerRangement(ovale), ovale)).toBe(ovale)
    expect(rangementDe(r, rond)).toBeNull()
  })
})

describe('le rangement et le magasin', () => {
  const m = () => useMagasin.getState()
  beforeEach(() => useMagasin.setState({ ...DONNEES_DEFAUT, marquage: null, inventaire: { 'courbe-grande': 8, 'droite-longue': 2 } }))

  it('le guide fini prépare le rangement ; « Annuler » rend celui d’avant', () => {
    m().noterRangement(EN_ROUTE)
    m().marquerMonte(ovale, { elements: ovale.elements, manque: { 'droite-longue': 1 } })
    expect(m().rangement).toEqual({ circuit: 'GGGGLGGGGL', manque: { 'droite-longue': 1 }, faits: [] })
    m().annulerMarquage()
    expect(m().rangement).toEqual(EN_ROUTE)
  })
  it('monté encore une fois depuis la fiche : on recommence à ranger ; un autre circuit n’y touche pas', () => {
    m().noterRangement(EN_ROUTE)
    m().marquerMonte(rond)
    expect(m().rangement).toEqual(EN_ROUTE)
    m().marquerMonte(ovale)
    expect(m().rangement).toBeNull()
  })
  it('rangé, puis une pièce reposée dans le guide : il est de nouveau à ranger ; un rangement en route ou celui d’un autre circuit reste', () => {
    m().noterRangement({ ...EN_ROUTE, fini: true })
    m().noterMontage(rond, 1, [])
    expect(m().rangement?.fini).toBe(true)
    m().noterMontage(ovale, 1, [])
    expect(m().rangement).toBeNull()
    m().noterRangement(EN_ROUTE)
    m().noterMontage(ovale, 2, [])
    expect(m().rangement).toEqual(EN_ROUTE)
  })
  it('la boîte à circuits pleine n’empêche pas de ranger', () => {
    useMagasin.setState({ favoris: Array.from({ length: FAVORIS_MAX }, (_, i) => ({ circuit: { ...rond, id: `f${i}` }, ajoute: i })) })
    m().marquerMonte(ovale, { elements: ovale.elements, manque: {} })
    expect(m().marquage?.sens).toBe('plein')
    expect(m().rangement?.circuit).toBe('GGGGLGGGGL')
  })
  it('est écrit sur l’appareil, relu, et ne touche jamais à la caisse', () => {
    const caisse = m().inventaire
    m().marquerMonte(ovale, { elements: ovale.elements, manque: {} })
    m().noterRangement(basculerRange(m().rangement!, 'courbe-grande'))
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!).state
    expect(assainir(garde).rangement).toEqual({ circuit: 'GGGGLGGGGL', faits: ['courbe-grande'] })
    m().noterRangement(null)
    expect(m().inventaire).toBe(caisse)
    expect(m().avant).toBeNull()
  })
  it('un autre onglet le suit ; une copie reprise l’efface, son annulation le rend', () => {
    expect(suivre({ ...DONNEES_DEFAUT, inventaire: m().inventaire, rangement: EN_ROUTE }, m()).rangement).toEqual(EN_ROUTE)
    m().noterRangement(EN_ROUTE)
    m().reprendreCopie(DONNEES_DEFAUT)
    expect(m().rangement).toBeNull()
    m().annulerCopie()
    expect(m().rangement).toEqual(EN_ROUTE)
  })
})
