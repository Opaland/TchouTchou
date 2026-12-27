import { beforeEach, describe, expect, it } from 'vitest'
import { ecarter, ECARTES_MAX, estEcarte, retablir } from '../../src/domaine/ecartes'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { renfort } from '../../src/domaine/renfort'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { decoder, diagnostiquer, expliquer, proposer, signature } from '../../src/domaine/solveur'
import { recevoir, useMagasin } from '../../src/etat/magasin'
import { CAISSE_45 } from './caisses'

const cat = indexer(catalogue(COTES_DEFAUT))
const opt = { graine: 1, essais: 800, nombre: 6, largeur: 40 }
const rond = decoder('GGGGGGGG', 'Le rond')

describe('écarter un circuit', () => {
  it('se reconnaît à sa forme : tourné, retourné ou sous un autre nom, il reste écarté', () => {
    const ovale = decoder('LLGGGGLLGGGG', 'Ovale')
    const liste = ecarter([], ovale)
    expect(estEcarte(liste, decoder('GGLLGGGGLLGG', 'Autre'))).toBe(true)
    expect(estEcarte(liste, decoder('LLDDDDLLDDDD'))).toBe(true)
    expect(estEcarte(liste, rond)).toBe(false)
    expect(ecarter(liste, decoder('GGLLGGGGLLGG'))).toBe(liste)
    expect(retablir(liste, decoder('GGLLGGGGLLGG'))).toEqual([])
    expect(retablir(liste, rond)).toBe(liste)
  })
  it('la liste a un fond : le plus ancien redevient possible', () => {
    let liste = [rond]
    for (let k = 1; k <= ECARTES_MAX; k++) liste = ecarter(liste, decoder('L'.repeat(k) + 'GGGG' + 'L'.repeat(k) + 'GGGG'))
    expect(liste).toHaveLength(ECARTES_MAX)
    expect(estEcarte(liste, rond)).toBe(false)
  })
  it('ne revient dans aucun lot, même quand tout le reste a été vu', () => {
    const premier = proposer(CAISSE_45, cat, opt)
    const ecartes = premier.slice(0, 3).map((p) => signature(p.circuit))
    for (let graine = 1; graine <= 6; graine++) {
      const lot = proposer(CAISSE_45, cat, { ...opt, graine, ecartes, dejaVus: premier.slice(3).map((p) => signature(p.circuit)) })
      expect(lot.length).toBeGreaterThan(0)
      for (const p of lot) expect(ecartes).not.toContain(signature(p.circuit))
    }
  })
  it('seul circuit possible, il laisse l’écran vide, et l’on dit pourquoi', () => {
    const caisse = { 'courbe-grande': 8 }
    const o = { ...opt, ecartes: [signature(rond)] }
    expect(proposer(caisse, cat, o)).toEqual([])
    expect(diagnostiquer(caisse, cat, o)).toBe('ecartes')
    expect(expliquer(caisse, cat, { ...o, voulu: { 'courbe-grande': 8 } }).cause).toBe('ecartes')
    // Des écartés qui n'y sont pour rien ne sont pas accusés.
    expect(diagnostiquer({ 'droite-longue': 3 }, cat, o)).toBe('caisse')
  })
  it('montés ou écartés : on nomme ceux qui vident l’écran', () => {
    const caisse = { 'courbe-grande': 8, 'droite-longue': 2 }
    const ovale = signature(decoder('LGGGGLGGGG'))
    const d = (o: object) => diagnostiquer(caisse, cat, { ...opt, ...o })
    const tout = proposer(caisse, cat, { ...opt, nombre: 20 }).map((p) => signature(p.circuit))
    // Le moteur ne propose aucun des montés, et trouve les autres.
    const sansOvale = proposer(caisse, cat, { ...opt, nombre: 20, montes: [ovale] }).map((p) => signature(p.circuit))
    expect(sansOvale).not.toContain(ovale)
    expect(sansOvale.length).toBeGreaterThan(0)
    const saufOvale = tout.filter((x) => x !== ovale)
    expect(tout).toContain(ovale)
    expect(d({ montes: tout })).toBe('montes')
    // Un circuit monté ailleurs n'est pas en cause.
    expect(d({ ecartes: tout, montes: [signature(decoder('gggggggggggggggg'))] })).toBe('ecartes')
    // Partagés : laisser revenir les montés suffit à remplir l'écran.
    expect(d({ ecartes: saufOvale, montes: [ovale] })).toBe('montes')
    expect(expliquer(caisse, cat, { ...opt, voulu: { 'droite-longue': 2 }, montes: tout }).cause).toBe('montes')
  })
  it('n’est pas non plus l’exemple de « deux rails de plus »', () => {
    const caisse = { 'courbe-grande': 8 }
    const avant = renfort(caisse, cat, { essais: 400, largeur: 40 })!
    const apres = renfort(caisse, cat, { essais: 400, largeur: 40, ecartes: [signature(avant.exemple.circuit)] })
    expect(signature(apres!.exemple.circuit)).not.toBe(signature(avant.exemple.circuit))
  })
})

describe('les écartés dans l’application', () => {
  const m = () => useMagasin.getState()
  beforeEach(() => useMagasin.setState({ ...DONNEES_DEFAUT, ouvert: null, propositions: null, oublies: [] }))
  it('s’écarte et se rétablit ; le garder ou le monter le rétablit aussi', () => {
    m().basculerEcart(rond)
    expect(m().ecartes).toEqual([rond])
    m().basculerEcart(rond)
    expect(m().ecartes).toEqual([])
    m().basculerEcart(rond)
    m().basculerFavori(rond)
    expect(m().ecartes).toEqual([])
    m().basculerFavori(rond)
    m().basculerEcart(rond)
    // Repris après avoir été retiré : même chose.
    m().basculerFavori(rond)
    expect(m().ecartes).toEqual([])
    useMagasin.setState({ favoris: [], oublies: [] })
    m().basculerEcart(rond)
    m().marquerMonte(rond)
    expect(m().ecartes).toEqual([])
  })
  it('le dernier du lot écarté : un autre lot se cherche ; sinon le lot reste', () => {
    const lot = proposer(CAISSE_45, cat, opt).slice(0, 2)
    useMagasin.setState({ propositions: lot, graine: 4 })
    m().basculerEcart(lot[0]!.circuit)
    expect(m().propositions).toBe(lot)
    m().basculerEcart(lot[1]!.circuit)
    expect(m().propositions).toBeNull()
    expect(m().graine).toBe(5)
  })
  it('rétabli, il redevient une idée neuve, et l’écran vide se remplit', () => {
    useMagasin.setState({ ecartes: [rond], propositions: [], dejaVus: ['autre', signature(rond)] })
    m().basculerEcart(rond)
    expect(m().dejaVus).toEqual(['autre'])
    expect(m().propositions).toBeNull()
  })
  it('gardé, monté ou refait dans l’atelier : jamais gardé et écarté à la fois, et l’écran vide se remplit', () => {
    const vide = () => useMagasin.setState({ ...DONNEES_DEFAUT, ecartes: [rond], propositions: [], oublies: [], marquage: null })
    const gestes: Array<() => void> = [
      () => m().basculerFavori(rond),
      () => m().marquerMonte(rond),
      () => {
        m().ouvrirAtelier(rond)
        m().garderBrouillon()
      },
    ]
    for (const geste of gestes) {
      vide()
      geste()
      expect(m().favoris).toHaveLength(1)
      expect(m().ecartes).toEqual([])
      expect(m().propositions).toBeNull()
    }
  })
  it('« On l’a monté ! » puis « Annuler » : il est de nouveau écarté', () => {
    m().basculerEcart(rond)
    m().marquerMonte(rond)
    m().annulerMarquage()
    expect(m().favoris).toEqual([])
    expect(m().ecartes).toEqual([rond])
  })
  it('« jamais montés » : le dernier du lot est monté, un autre lot se cherche ; sans la case, le lot reste', () => {
    const lot = proposer(CAISSE_45, cat, opt).slice(0, 2)
    for (const neufs of [true, false]) {
      useMagasin.setState({ ...DONNEES_DEFAUT, neufs, propositions: lot, graine: 4, oublies: [] })
      m().marquerMonte(lot[0]!.circuit)
      expect(m().propositions).toBe(lot)
      m().marquerMonte(lot[1]!.circuit)
      expect(m().propositions).toBe(neufs ? null : lot)
    }
  })
  it('« jamais montés » se retient ; un écran vide se remplit dès qu’un circuit monté ne l’est plus', () => {
    expect(assainir({ neufs: true }).neufs).toBe(true)
    expect(assainir({ neufs: 'oui' }).neufs).toBe(false)
    const gestes = [() => m().retirerMonte(rond), () => m().basculerFavori(rond), () => m().annulerMarquage()]
    for (const geste of gestes) {
      useMagasin.setState({ ...DONNEES_DEFAUT, neufs: true, oublies: [], marquage: null })
      m().marquerMonte(rond)
      useMagasin.setState({ propositions: [], memoireAvant: { piece: null, inventaire: {}, dejaVus: [], recentes: [], propositions: [] } })
      geste()
      expect(m().propositions).toBeNull()
      // Le lot mis de côté le temps de dessiner une pièce aussi.
      expect(m().memoireAvant?.propositions).toBeNull()
    }
  })
  it('un lien vers un circuit écarté le montre sans le ranger', () => {
    m().basculerEcart(rond)
    recevoir({ ...rond, id: 'lien' })
    expect(m().ouvert?.id).toBe('lien')
    expect(m().favoris).toEqual([])
    expect(m().ecartes).toHaveLength(1)
  })
  it('se relit au démarrage ; un circuit abîmé est laissé de côté', () => {
    expect(assainir({ ecartes: [rond, { id: 'x' }, null, 3] }).ecartes).toEqual([rond])
    expect(assainir({}).ecartes).toEqual([])
    expect(assainir({ ecartes: 'oups' }).ecartes).toEqual([])
  })
})
