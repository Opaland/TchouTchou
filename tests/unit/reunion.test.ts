import { beforeEach, describe, expect, it } from 'vitest'
import { formesMontees } from '../../src/domaine/montes'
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

/** Comme l'écran des idées : la pièce, ce qui a été montré et ce qui a été monté vont ensemble au solveur. */
function lot(inv: Inventaire, graine: number, piece: Piece): Proposition[] {
  const { dejaVus, recentes, favoris } = useMagasin.getState()
  const p = proposer(inv, cat, { graine, essais: 2500, nombre: 6, largeur: 40, piece, dejaVus: [...dejaVus, ...formesMontees(favoris)], recentes })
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
