import { beforeEach, describe, expect, it } from 'vitest'
import { aEcarter, formesMontees } from '../../src/domaine/montes'
import { placer, type Piece } from '../../src/domaine/piece'
import { catalogue, COTES_DEFAUT, indexer, inventaireDepuisCoffrets, type Inventaire } from '../../src/domaine/pieces'
import { assainir, FAVORIS_MAX, type Favori } from '../../src/domaine/sauvegarde'
import { proposer, signature, type Proposition } from '../../src/domaine/solveur'
import { useMagasin } from '../../src/etat/magasin'

const cat = indexer(catalogue(COTES_DEFAUT))
const CAISSE_500 = inventaireDepuisCoffrets({ 'lillabo-50': 10 })
const COFFRET_50 = inventaireDepuisCoffrets({ 'lillabo-50': 1 })

/** Un salon de 3 m sur 2,5 m, un canapé contre un mur et une table au milieu. */
const SALON: Piece = {
  largeur: 3000,
  profondeur: 2500,
  meubles: [
    { id: 'm1', genre: 'canape', x: 0, y: 0, largeur: 2000, profondeur: 900 },
    { id: 'm2', genre: 'table', x: 1900, y: 1500, largeur: 800, profondeur: 600 },
  ],
}

function vider() {
  useMagasin.setState({ dejaVus: [], recentes: [], favoris: [], marquage: null, propositions: null, graine: 1, piece: null, pieceAvant: null })
}

/** Comme l'écran des idées, et par la même fonction : la pièce, ce qui a été montré et ce qui a été monté vont ensemble au solveur. */
function lot(inv: Inventaire, graine: number, piece?: Piece): Proposition[] {
  const { dejaVus, recentes, favoris } = useMagasin.getState()
  const p = proposer(inv, cat, { graine, essais: 2500, nombre: 6, largeur: 40, piece, dejaVus: aEcarter(dejaVus, favoris), recentes })
  useMagasin.getState().definirPropositions(p, graine)
  return p
}

beforeEach(vider)

describe('la pièce et la variété ensemble', () => {
  it('dans une pièce meublée, « D’autres idées » ne remontre rien et tout tient entre les meubles', { timeout: 120_000 }, () => {
    const vus = new Set<string>()
    for (let graine = 1; graine <= 4; graine++) {
      const p = lot(CAISSE_500, graine, SALON)
      expect(p.length, `lot ${graine}`).toBe(6)
      for (const x of p) {
        expect(placer(x.circuit, cat, SALON, 40), `${x.etiquette} tient dans le salon`).not.toBeNull()
        expect(x.dejaVue, `${x.etiquette} est une idée neuve`).toBeUndefined()
        expect(vus.has(signature(x.circuit)), `${x.etiquette} n'a pas déjà été montré`).toBe(false)
        vus.add(signature(x.circuit))
      }
      // Le plus grand ouvre le lot, dans la pièce aussi.
      expect(p[0]!.rails).toBe(Math.max(...p.map((x) => x.rails)))
    }
  })

  it('un circuit monté n’est plus proposé dans la pièce tant qu’il en reste d’autres', { timeout: 120_000 }, () => {
    const premier = lot(CAISSE_500, 1, SALON)
    vider()
    for (const x of premier) useMagasin.getState().marquerMonte(x.circuit)
    const montes = formesMontees(useMagasin.getState().favoris)
    expect(montes.length).toBe(6)
    const suivant = lot(CAISSE_500, 1, SALON)
    expect(suivant.length).toBe(6)
    for (const x of suivant) {
      expect(montes).not.toContain(signature(x.circuit))
      expect(placer(x.circuit, cat, SALON, 40)).not.toBeNull()
    }
  })

  it('dans une petite pièce, le lot reste plein et tout y tient', { timeout: 120_000 }, () => {
    const chambre: Piece = { largeur: 1300, profondeur: 1100, meubles: [] }
    for (let graine = 1; graine <= 3; graine++) {
      const p = proposer(CAISSE_500, cat, { graine, essais: 2500, nombre: 6, largeur: 40, piece: chambre })
      expect(p.length, `lot ${graine}`).toBe(6)
      for (const x of p) expect(placer(x.circuit, cat, chambre, 40)).not.toBeNull()
    }
    expect(proposer(COFFRET_50, cat, { graine: 1, essais: 2500, nombre: 6, largeur: 40, piece: chambre }).length).toBeGreaterThan(0)
  })

  it('quand la pièce a tout montré, les circuits reviennent marqués « Déjà vu », et tiennent toujours', { timeout: 120_000 }, () => {
    const coin: Piece = { largeur: 700, profondeur: 700, meubles: [] }
    const premier = lot(COFFRET_50, 1, coin)
    expect(premier.length).toBeGreaterThan(0)
    let revu: Proposition[] = []
    for (let graine = 2; graine <= 12 && !revu.some((x) => x.dejaVue); graine++) revu = lot(COFFRET_50, graine, coin)
    expect(revu.some((x) => x.dejaVue)).toBe(true)
    for (const x of revu) expect(placer(x.circuit, cat, coin, 40)).not.toBeNull()
  })
})

describe('ce que l’écran demande d’écarter', () => {
  const G = { piece: 'courbe-grande', sens: 1 as const }
  const rond = { id: 'rond', nom: 'Rond', elements: Array(8).fill(G) }
  const ovale = { id: 'ovale', nom: 'Ovale', elements: [G, G, G, G, { piece: 'droite-longue' }, G, G, G, G, { piece: 'droite-longue' }] }

  it('les circuits montés ferment la liste, même montrés avant tous les autres', () => {
    const favoris: Favori[] = [
      { circuit: ovale, ajoute: 1, monte: { dernier: 50, fois: 1 } },
      { circuit: rond, ajoute: 2, monte: { dernier: 20, fois: 1 } },
      { circuit: { ...ovale, id: 'garde', elements: [...ovale.elements.slice(0, 5), { piece: 'droite-courte' }, ...ovale.elements.slice(5), { piece: 'droite-courte' }] }, ajoute: 3 },
    ]
    const [r, o] = [signature(rond), signature(ovale)]
    // Le rond a été montré en tout premier : sans sa place en fin de liste, il reviendrait le premier.
    expect(aEcarter([r, 'x', 'y'], favoris)).toEqual([r, 'x', 'y', r, o])
    expect(aEcarter([], [])).toEqual([])
  })

  it('petite caisse, tout a été vu : le circuit monté revient en dernier, après tous les autres', () => {
    // Neuf circuits possibles, pas un de plus : deux lots suffisent à tout montrer.
    const petite: Inventaire = { 'courbe-grande': 8, 'droite-longue': 4, 'droite-courte': 2 }
    for (let graine = 1; graine <= 6; graine++) lot(petite, graine)
    const { dejaVus: vus, recentes } = useMagasin.getState()
    expect(vus).toHaveLength(9)
    // Celui qui attend depuis le plus longtemps reviendrait au prochain lot…
    const ancien = vus[0]!
    expect(lot(petite, 7).map((p) => p.circuit.id)).toContain(ancien)
    useMagasin.setState({ dejaVus: vus, recentes })
    // … sauf s'il a été monté : il laisse passer les huit autres.
    const circuit = { id: ancien, nom: 'Monté', elements: [...ancien].map((x) => ({ D: { piece: 'courbe-grande', sens: -1 as const }, L: { piece: 'droite-longue' }, C: { piece: 'droite-courte' } })[x]!) }
    expect(signature(circuit)).toBe(ancien)
    useMagasin.getState().marquerMonte(circuit)
    const suivant = lot(petite, 7)
    expect(suivant).toHaveLength(6)
    expect(suivant.every((p) => p.dejaVue)).toBe(true)
    expect(suivant.map((p) => p.circuit.id)).not.toContain(ancien)
  })
})

describe('l’atelier et la boîte pleine', () => {
  const G = { piece: 'courbe-grande', sens: 1 as const }
  const L = { piece: 'droite-longue' }
  /** Deux cents circuits tous différents : un ovale de plus en plus long. */
  const cote = (i: number) => [...Array((i % 20) + 1).fill(L), ...Array(Math.floor(i / 20)).fill({ piece: 'droite-courte' })]
  const pleine: Favori[] = Array.from({ length: FAVORIS_MAX }, (_, i) => ({
    circuit: { id: `c${i}`, nom: `Circuit ${i}`, elements: [G, G, G, G, ...cote(i), G, G, G, G, ...cote(i)] },
    ajoute: i,
  }))
  const rond = { elements: Array(8).fill(G), nom: 'Mon rond' }

  it('boîte pleine, « Garder ce circuit » le dit et ne perd rien : le circuit inventé reste dans l’atelier', () => {
    useMagasin.setState({ favoris: pleine, oublies: [], marquage: null, brouillon: rond, brouillonAvant: null, atelier: true, ouvert: null, onglet: 'favoris' })
    useMagasin.getState().garderBrouillon()
    const s = useMagasin.getState()
    // Un deux cent unième circuit ne serait pas relu au prochain démarrage : on ne fait pas semblant de le garder.
    expect(s.favoris).toHaveLength(FAVORIS_MAX)
    expect(assainir({ favoris: s.favoris }).favoris).toHaveLength(FAVORIS_MAX)
    expect(s.brouillon).toEqual(rond)
    expect(s.atelier).toBe(true)
    expect(s.ouvert).toBeNull()
    expect(s.marquage).toMatchObject({ id: 'atelier', sens: 'plein' })
    // Une place libérée, et le circuit se garde.
    useMagasin.setState({ favoris: pleine.slice(1) })
    useMagasin.getState().garderBrouillon()
    const apres = useMagasin.getState()
    expect(apres.favoris).toHaveLength(FAVORIS_MAX)
    expect(apres.favoris.at(-1)!.circuit.nom).toBe('Mon rond')
    expect(apres.brouillon).toBeNull()
    expect(apres.marquage).toBeNull()
    expect(apres.ouvert?.nom).toBe('Mon rond')
  })

  it('boîte pleine, le même circuit déjà gardé sous le même nom se rouvre quand même', () => {
    const deja: Favori = { circuit: { id: 'deja', nom: 'Mon rond', elements: Array(8).fill(G) }, ajoute: 1 }
    useMagasin.setState({ favoris: [deja, ...pleine.slice(1)], oublies: [], marquage: null, brouillon: rond, brouillonAvant: null, atelier: true, ouvert: null })
    useMagasin.getState().garderBrouillon()
    expect(useMagasin.getState().ouvert?.id).toBe('deja')
    expect(useMagasin.getState().favoris).toHaveLength(FAVORIS_MAX)
    expect(useMagasin.getState().atelier).toBe(false)
  })

  it('un circuit inventé de même forme qu’un circuit gardé ne fait pas un doublon : le circuit gardé se rouvre, et l’écran le dit', () => {
    const D = { piece: 'courbe-grande', sens: -1 as const }
    const garde: Favori = { circuit: { id: 'DDDDDDDD', nom: 'Le petit tour', elements: Array(8).fill(D) }, ajoute: 1, monte: { dernier: 5, fois: 2 } }
    const ovale: Favori = { circuit: { id: 'ovale', nom: 'Ovale', elements: [G, G, G, G, L, G, G, G, G, L] }, ajoute: 2 }
    // Le même rond, tourné dans l'autre sens et sous un autre nom.
    useMagasin.setState({ favoris: [ovale, garde], oublies: [], marquage: null, brouillon: { elements: Array(8).fill(G), nom: 'Rond gauche' }, brouillonAvant: null, atelier: true, ouvert: null, onglet: 'idees' })
    useMagasin.getState().garderBrouillon()
    const s = useMagasin.getState()
    expect(s.favoris).toEqual([ovale, garde])
    expect(s.ouvert).toBe(garde.circuit)
    expect(s.dejaGarde).toBe('DDDDDDDD')
    expect(s.atelier).toBe(false)
    expect(s.brouillon).toBeNull()
    expect(s.onglet).toBe('favoris')
    // L'avis s'en va quand on quitte la fiche.
    useMagasin.getState().ouvrir(null)
    expect(useMagasin.getState().dejaGarde).toBeNull()
    // Un circuit vraiment neuf, ou le même circuit rouvert sous son nom, n'a rien à dire.
    useMagasin.setState({ brouillon: { elements: [G, G, G, G, L, L, G, G, G, G, L, L], nom: 'Grand ovale' }, atelier: true })
    useMagasin.getState().garderBrouillon()
    expect(useMagasin.getState().favoris).toHaveLength(3)
    expect(useMagasin.getState().dejaGarde).toBeNull()
    useMagasin.setState({ brouillon: { elements: Array(8).fill(D), nom: 'Le petit tour' }, atelier: true })
    useMagasin.getState().garderBrouillon()
    expect(useMagasin.getState().favoris).toHaveLength(3)
    expect(useMagasin.getState().ouvert).toBe(garde.circuit)
    expect(useMagasin.getState().dejaGarde).toBeNull()
    // Boîte pleine, la forme déjà gardée se rouvre aussi : il n'y a rien à ranger.
    useMagasin.setState({ favoris: [garde, ...pleine.slice(1)], brouillon: { elements: Array(8).fill(G), nom: 'Rond gauche' }, atelier: true, ouvert: null, marquage: null })
    useMagasin.getState().garderBrouillon()
    expect(useMagasin.getState().favoris).toHaveLength(FAVORIS_MAX)
    expect(useMagasin.getState().ouvert).toBe(garde.circuit)
    expect(useMagasin.getState().marquage).toBeNull()
    useMagasin.setState({ dejaGarde: null })
  })

  it('quitter l’atelier ou y poser une pièce fait taire l’avis de boîte pleine', () => {
    const plein = { id: 'atelier', sens: 'plein' as const, avant: pleine, avantOublies: [], annule: false }
    for (const geste of [() => useMagasin.getState().fermerAtelier(), () => useMagasin.getState().poser([L]), () => useMagasin.getState().retirer(), () => useMagasin.getState().nommerBrouillon('Autre')]) {
      useMagasin.setState({ favoris: pleine, marquage: plein, brouillon: rond, atelier: true })
      geste()
      expect(useMagasin.getState().marquage).toBeNull()
    }
    useMagasin.setState({ favoris: [], marquage: null, brouillon: null, atelier: false })
  })
})
