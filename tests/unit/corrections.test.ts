import { beforeEach, describe, expect, it } from 'vitest'
import { formesMontees, trouver } from '../../src/domaine/montes'
import { catalogue, COTES_DEFAUT, indexer, inventaireDepuisCoffrets, type Inventaire } from '../../src/domaine/pieces'
import { assainir } from '../../src/domaine/sauvegarde'
import { proposer, signature, squelette, type Proposition } from '../../src/domaine/solveur'
import { orienter, type Espace } from '../../src/domaine/validation'
import { useMagasin } from '../../src/etat/magasin'

const cat = indexer(catalogue(COTES_DEFAUT))
const COFFRET_20 = inventaireDepuisCoffrets({ 'lillabo-20': 1 })
const COFFRET_50 = inventaireDepuisCoffrets({ 'lillabo-50': 1 })
const CAISSE_500 = inventaireDepuisCoffrets({ 'lillabo-50': 10 })
/** Les 500 rails du propriétaire, tels que le vérificateur les a saisis. */
const CAISSE_PROPRIETAIRE: Inventaire = { 'courbe-grande': 160, 'courbe-petite': 60, 'droite-longue': 140, 'droite-courte': 120, rampe: 10, pilier: 10 }

function vider() {
  useMagasin.setState({ dejaVus: [], recentes: [], favoris: [], marquage: null, propositions: null, graine: 1 })
}

/**
 * Appuie `fois` fois sur « D'autres idées » en passant par le magasin, comme
 * l'écran : c'est lui qui retient ce qui a été montré.
 */
function seance(inv: Inventaire, fois: number, espace?: Espace): Proposition[][] {
  vider()
  const lots: Proposition[][] = []
  for (let graine = 1; graine <= fois; graine++) {
    const { dejaVus, recentes } = useMagasin.getState()
    const lot = proposer(inv, cat, { graine, essais: 2500, nombre: 6, largeur: 40, dejaVus, recentes, espace })
    useMagasin.getState().definirPropositions(lot, graine)
    lots.push(lot)
  }
  return lots
}

const cles = (lot: Proposition[]) => lot.map((p) => signature(p.circuit))

beforeEach(vider)

describe('un lot ne montre jamais deux fois le même circuit', () => {
  it('coffret de 20 : huit appuis, des signatures toutes distinctes dans chaque lot', () => {
    const lots = seance(COFFRET_20, 8)
    for (const [i, lot] of lots.entries()) {
      expect(new Set(cles(lot)).size, `lot ${i + 1} : ${lot.map((p) => p.etiquette).join(' | ')}`).toBe(lot.length)
      expect(lot.length).toBeGreaterThan(0)
    }
    expect(lots[1]!.some((p) => p.dejaVue)).toBe(true)
  })

  it('huit grandes courbes : un seul circuit, montré une seule fois par lot', () => {
    const lots = seance({ 'courbe-grande': 8 }, 3)
    for (const lot of lots) expect(lot.map((p) => p.etiquette)).toEqual(['Le petit tour'])
    expect(lots[0]![0]!.dejaVue).toBeUndefined()
    expect(lots[1]![0]!.dejaVue).toBe(true)
  })

  it('après le tour, ce qui revient est marqué déjà vu, même vu deux lots plus tôt', () => {
    const vus = new Set<string>()
    for (const lot of seance(COFFRET_20, 8)) {
      for (const p of lot) expect(p.dejaVue === true, p.etiquette).toBe(vus.has(signature(p.circuit)))
      for (const p of lot) vus.add(signature(p.circuit))
    }
  })
})

describe('un pont posé sur un circuit déjà là n’est pas un autre circuit', () => {
  it('le squelette à plat ignore les rampes', () => {
    const lettres = { G: { piece: 'courbe-grande', sens: 1 }, L: { piece: 'droite-longue' }, M: { piece: 'rampe', sens: 1 }, N: { piece: 'rampe', sens: -1 } } as const
    const circuit = (code: string) => ({ id: '', nom: '', elements: [...code].map((x) => ({ ...lettres[x as keyof typeof lettres] })) })
    const plat = circuit('GGGGLLGGGGLL')
    const ponte = circuit('GGGGMNGGGGLL')
    expect(squelette(plat)).not.toBe(squelette(ponte))
    expect(squelette(ponte, true)).toBe(squelette(plat, true))
  })

  it('les 500 rails du propriétaire : aucun lot ne montre un circuit et sa copie avec une bosse', () => {
    const lots = seance(CAISSE_PROPRIETAIRE, 6)
    const cotes = (p: Proposition) => [Math.min(p.emprise.largeur, p.emprise.profondeur), Math.max(p.emprise.largeur, p.emprise.profondeur)]
    const copies: string[] = []
    const tout = lots.flat()
    for (let i = 0; i < tout.length; i++) {
      for (let j = i + 1; j < tout.length; j++) {
        const [a, b] = [tout[i]!, tout[j]!]
        if (squelette(a.circuit, true) !== squelette(b.circuit, true)) continue
        const [a0, a1] = cotes(a)
        const [b0, b1] = cotes(b)
        if (Math.abs(a0! - b0!) + Math.abs(a1! - b1!) < 150) copies.push(`${a.etiquette} (${a.rails}) / ${b.etiquette} (${b.rails})`)
      }
    }
    expect(copies).toEqual([])
  })
})

describe('la variété tient dans la durée', () => {
  const PATATES = ['galet', 'serpent', 'pont']

  it('coffret de 50 : quarante appuis sans jamais deux galets, deux serpents ou deux collines dans un lot', () => {
    const lots = seance(COFFRET_50, 40)
    for (const [i, lot] of lots.entries()) {
      for (const famille of PATATES) {
        expect(lot.filter((p) => p.famille === famille).length, `lot ${i + 1} : ${lot.map((p) => p.etiquette).join(' | ')}`).toBeLessThanOrEqual(1)
      }
      expect(new Set(lot.map((p) => p.famille)).size, `lot ${i + 1} : ${lot.map((p) => p.etiquette).join(' | ')}`).toBeGreaterThanOrEqual(5)
      expect(new Set(cles(lot)).size).toBe(lot.length)
    }
    // Quand il ne reste que des patates tirées au hasard, le tour est fait et l'écran le dit.
    expect(lots.findIndex((lot) => lot.some((p) => p.dejaVue))).toBeGreaterThan(3)
  }, 60_000)

  it('500 rails dans 120 cm sur 90 : vingt appuis, jamais de « n° 3 »', () => {
    const lots = seance(CAISSE_500, 20, { largeur: 1200, profondeur: 900 })
    for (const [i, lot] of lots.entries()) {
      expect(lot.map((p) => p.etiquette).filter((nom) => / n° [3-9]/.test(nom)), `lot ${i + 1}`).toEqual([])
      for (const famille of PATATES) expect(lot.filter((p) => p.famille === famille).length, `lot ${i + 1}`).toBeLessThanOrEqual(1)
    }
    expect(lots.some((lot) => lot.some((p) => p.dejaVue))).toBe(true)
  }, 60_000)

  it('500 rails : une même forme ne revient pas un lot sur deux', () => {
    const lots = seance(CAISSE_500, 10)
    const parNom = new Map<string, number>()
    for (const lot of lots) for (const p of lot) parNom.set(p.etiquette, (parNom.get(p.etiquette) ?? 0) + 1)
    const habitues = [...parNom].filter(([nom, n]) => n > 4 && nom !== 'Le petit tour').map(([nom, n]) => `${nom} × ${n}`)
    expect(habitues).toEqual([])
    // Deux lots de suite n'ont pas le même grand circuit ni la même forme à pont.
    for (let i = 2; i < lots.length; i++) {
      const grand = (lot: Proposition[]) => lot.reduce((a, b) => (b.rails > a.rails ? b : a)).famille
      expect([grand(lots[i - 2]!), grand(lots[i - 1]!)], `lot ${i + 1}`).not.toContain(grand(lots[i]!))
    }
  }, 60_000)
})

describe('mémoire gardée sur l’appareil', () => {
  it('la liste des circuits montrés est bornée', () => {
    const lots = seance(CAISSE_500, 3)
    const montres = lots.flat().map((p) => p.circuit.id)
    useMagasin.setState({ dejaVus: Array.from({ length: 400 }, (_, i) => `GGGGGGGG${'L'.repeat(i + 1)}`) })
    useMagasin.getState().definirPropositions(lots[2]!, 3)
    const { dejaVus } = useMagasin.getState()
    expect(dejaVus.length).toBe(300)
    expect(dejaVus.slice(-6)).toEqual(montres.slice(-6))
  })

  it('la graine, les circuits montrés et les familles récentes sont gardés', () => {
    const lot = seance(COFFRET_50, 1)[0]!
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!).state
    expect(garde.graine).toBe(1)
    expect(garde.dejaVus).toEqual(lot.map((p) => p.circuit.id))
    expect(garde.recentes).toEqual(lot.map((p) => p.famille))
  })

  it('des valeurs abîmées sont écartées à la lecture', () => {
    const lu = assainir({ graine: 7.5, dejaVus: ['GGGGGGGG', 'pas un circuit', 12, 'GGGGGGGG'], recentes: ['stade', 3] })
    expect(lu.graine).toBe(1)
    expect(lu.dejaVus).toEqual(['GGGGGGGG'])
    expect(lu.recentes).toEqual(['stade'])
    expect(assainir({ graine: 12 }).graine).toBe(12)
    // Les circuits montés n'ont pas de liste à part : ils sont lus avec les circuits gardés (tests/unit/montes.test.ts).
    expect(assainir({ faits: [{ cle: 'GGGGGGGG', nom: 'Rond', quand: 5 }] })).not.toHaveProperty('faits')
  })
})

describe('dire qu’un circuit est monté', () => {
  beforeEach(vider)

  it('se dit, se retire, et tient au dessin plutôt qu’au nom', () => {
    const [a] = seance(COFFRET_50, 1)[0]!
    expect(trouver(useMagasin.getState().favoris, a!.circuit)).toBeUndefined()
    useMagasin.getState().marquerMonte(a!.circuit)
    expect(trouver(useMagasin.getState().favoris, a!.circuit)?.monte?.fois).toBe(1)
    // Le même circuit reçu par lien, retourné et sous un autre nom, est reconnu.
    const retourne = { id: 'partage-x', nom: 'Autre', elements: [...a!.circuit.elements.slice(3), ...a!.circuit.elements.slice(0, 3)] }
    expect(trouver(useMagasin.getState().favoris, retourne)?.monte?.fois).toBe(1)
    // Une seule liste gardée sur l'appareil : le circuit monté est un circuit gardé, daté et compté.
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!).state
    expect(garde.favoris).toEqual([{ circuit: a!.circuit, ajoute: expect.any(Number), monte: { dernier: expect.any(Number), fois: 1 } }])
    expect(garde).not.toHaveProperty('faits')
    useMagasin.getState().retirerMonte(retourne)
    expect(useMagasin.getState().favoris).toEqual([{ circuit: a!.circuit, ajoute: expect.any(Number) }])
    expect(formesMontees(useMagasin.getState().favoris)).toEqual([])
  })

  it('un circuit monté n’est plus proposé tant qu’il en reste d’autres, et reste monté quand la caisse change', () => {
    const premier = seance(CAISSE_500, 1)[0]!
    vider()
    for (const p of premier) useMagasin.getState().marquerMonte(p.circuit)
    const { dejaVus, recentes, favoris } = useMagasin.getState()
    expect(dejaVus).toEqual([])
    expect(formesMontees(favoris)).toEqual(cles(premier))
    const lot = proposer(CAISSE_500, cat, { graine: 1, essais: 2500, nombre: 6, largeur: 40, dejaVus: [...dejaVus, ...formesMontees(favoris)], recentes })
    expect(lot.length).toBe(6)
    for (const p of lot) expect(cles(premier)).not.toContain(signature(p.circuit))
    expect(lot.some((p) => p.dejaVue)).toBe(false)
    useMagasin.getState().regler('droite-longue', 3)
    expect(formesMontees(useMagasin.getState().favoris).length).toBe(6)
  })

  it('gardé sans être monté, un circuit reste proposé', () => {
    const [a] = seance(COFFRET_50, 1)[0]!
    useMagasin.getState().basculerFavori(a!.circuit)
    expect(formesMontees(useMagasin.getState().favoris)).toEqual([])
  })
})

describe('encombrement affiché', () => {
  it('se lit dans le sens de la place saisie', () => {
    const place = { largeur: 2000, profondeur: 3000 }
    expect(orienter({ largeur: 3000, profondeur: 1850 }, place)).toEqual({ largeur: 1850, profondeur: 3000 })
    expect(orienter({ largeur: 1850, profondeur: 3000 }, place)).toEqual({ largeur: 1850, profondeur: 3000 })
    expect(orienter({ largeur: 3000, profondeur: 1850 }, null)).toEqual({ largeur: 3000, profondeur: 1850 })
    // Une place carrée, ou un circuit qui tient dans les deux sens : rien ne bouge.
    expect(orienter({ largeur: 900, profondeur: 400 }, place)).toEqual({ largeur: 900, profondeur: 400 })
  })
})
