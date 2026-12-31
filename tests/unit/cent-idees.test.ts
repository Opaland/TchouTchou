/** Les anciens constats bas du groupe « idées » : le moteur. */
import { describe, expect, it } from 'vitest'
import { estCeluiDeLaBoite } from '../../src/domaine/boite'
import { compter, emprise, type Circuit, type Element } from '../../src/domaine/circuit'
import { versGestes } from '../../src/domaine/atelier'
import { habilleur } from '../../src/domaine/equivalences'
import { decoder as lireLettres, encoder } from '../../src/domaine/partage'
import { catalogue, COFFRETS, COTES_BRIO, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { ajouterPonts, compterPonts, direPonts } from '../../src/domaine/ponts'
import { expliquer, poserPareil, proposer, retenir, signature, type Memoire, type OptionsSolveur, type Proposition } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'
import { catalogueAncien } from './anciennes'
import { CAISSE_20, CAISSE_50, caisses50 } from './caisses'

const cat = indexer(catalogue(COTES_DEFAUT))
const opt: OptionsSolveur = { graine: 1, essais: 2500, nombre: 6, largeur: 40 }
const circuit = (code: string): Circuit => ({ id: '', nom: '', elements: lireLettres(code)! })
const bon = (c: Circuit, inv: Inventaire) => valider(c, cat, inv, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok

/** Combien de rails restent à plat entre un pont et le suivant. */
function plats(elements: Element[]): number[] {
  const n = elements.length
  return elements.flatMap((e, i) => {
    if (e.piece !== 'rampe' || e.sens !== -1) return []
    let k = 1
    while (elements[(i + k) % n]!.piece !== 'rampe') k++
    return [k - 1]
  })
}
/** Une caisse de deux cents rails, avec de quoi faire six ponts. */
const PONTS: Inventaire = { 'courbe-grande': 64, 'courbe-petite': 20, 'droite-longue': 50, 'droite-courte': 30, rampe: 12, pilier: 10, tunnel: 20 }

describe('les ponts d’un très grand circuit', () => {
  it('gardent du plat entre eux quand d’autres lignes droites sont libres (issue 864)', () => {
    for (const graine of [1, 2, 3]) {
      const [premier] = proposer(PONTS, cat, { ...opt, graine, grand: true, voulu: { rampe: 12 } })
      expect(compter(premier!.circuit)['rampe']).toBe(12)
      // Deux à quatre rails seulement avant.
      expect(Math.min(...plats(premier!.circuit.elements))).toBeGreaterThanOrEqual(8)
    }
  })
  it('se serrent quand il en faut trop pour les écarter', () => {
    const stade = circuit('LLLLLLLLGGGGLLLLLLLLGGGG').elements
    const inv = { 'droite-longue': 20, 'courbe-grande': 8, rampe: 16, pilier: 6 }
    const avec = ajouterPonts(stade, inv, cat, { rampe: 12 })!
    expect(compter({ id: '', nom: '', elements: avec })['rampe']).toBe(12)
    expect(bon({ id: '', nom: '', elements: avec }, inv)).toBe(true)
  })
  it('sont comptés : ceux qui enjambent la voie, et les bosses (issue 863)', () => {
    expect(compterPonts(circuit('LLGGGGGGMNDDDDDD'), cat, 40)).toEqual({ enjambent: 1, bosses: 0 })
    expect(compterPonts(circuit('MNLGGGGMNLGGGG'), cat, 40)).toEqual({ enjambent: 0, bosses: 2 })
    expect(compterPonts(circuit('LGGGGLGGGG'), cat, 40)).toEqual({ enjambent: 0, bosses: 0 })
    // Le géant à ponts : ses deux ponts passent sur la voie, les autres sont des bosses.
    const [p] = proposer(PONTS, cat, { ...opt, grand: true, voulu: { rampe: 12 } })
    expect(compterPonts(p!.circuit, cat, 40)).toEqual({ enjambent: 2, bosses: 4 })
  })
  it('se disent en une phrase, sauf un pont seul', () => {
    expect(direPonts({ enjambent: 1, bosses: 0 })).toBeNull()
    expect(direPonts({ enjambent: 2, bosses: 3 })).toBe('2 ponts enjambent la voie, 3 sont des bosses : rien ne passe dessous.')
    expect(direPonts({ enjambent: 1, bosses: 1 })).toBe('1 pont enjambe la voie, 1 est une bosse : rien ne passe dessous.')
    expect(direPonts({ enjambent: 0, bosses: 2 })).toBe('Les 2 ponts sont des bosses : rien ne passe dessous.')
    expect(direPonts({ enjambent: 2, bosses: 0 })).toBe('Les 2 ponts enjambent la voie.')
  })
  it('soixante rampes et quarante-huit tunnels : la réponse vient en secondes, pas en minutes (issue 865)', () => {
    const inv = { ...caisses50(10), rampe: 60, pilier: 40, tunnel: 48 }
    // L'étalon est la même recherche avec moins de tunnels, sur la même machine : 92 fois plus long avant, 9 fois après.
    const duree = (voulu: Record<string, number>) => {
      const debut = performance.now()
      proposer(inv, cat, { ...opt, grand: true, voulu })
      return performance.now() - debut
    }
    duree({ rampe: 20 })
    const etalon = Math.min(duree({ rampe: 20, tunnel: 20 }), duree({ rampe: 20, tunnel: 20 }))
    expect(duree({ rampe: 60, tunnel: 48 }) / etalon).toBeLessThan(35)
  }, 300_000)
})

describe('le même circuit d’un lot à l’autre', () => {
  const lots = (inv: Inventaire, fois: number) => {
    let memoire: Memoire = { dejaVus: [], recentes: [] }
    return Array.from({ length: fois }, (_, i) => {
      const lot = proposer(inv, cat, { ...opt, graine: i + 1, ...memoire })
      memoire = retenir(memoire, lot)
      return lot
    })
  }
  it('garde les mêmes mesures au sol (issue 218)', () => {
    const mesures = new Map<string, Set<string>>()
    for (const p of lots(CAISSE_20, 8).flat()) {
      const la = mesures.get(p.circuit.id) ?? new Set<string>()
      mesures.set(p.circuit.id, la.add(`${Math.round(p.emprise.largeur)} × ${Math.round(p.emprise.profondeur)}`))
    }
    expect([...mesures].filter(([, m]) => m.size > 1)).toEqual([])
    expect(mesures.size).toBeGreaterThan(5)
  })
  it('se pose pareil quel que soit son départ, son sens et son côté, sans prendre plus de place', () => {
    const cote = (elements: Element[]) => {
      const e = emprise({ id: '', nom: '', elements }, cat, 40)
      return `${Math.round(e.largeur)} × ${Math.round(e.profondeur)}`
    }
    for (const code of ['CDDDLDCDDDLD', 'CDDLDDCDDLDD', 'CCDLGLdLLGCgGdGGCgCCDLGLdMNGCgGdGGCg']) {
      const vus = new Set<string>()
      for (let i = 0; i < code.length; i++) vus.add(cote(poserPareil(lireLettres(code.slice(i) + code.slice(0, i))!, cat, 40)))
      expect([...vus], code).toHaveLength(1)
      expect(signature({ id: '', nom: '', elements: poserPareil(lireLettres(code)!, cat, 40) })).toBe(signature(circuit(code)))
    }
    expect(cote(poserPareil(lireLettres('CCDLGLdLLGCgGdGGCgCCDLGLdMNGCgGdGGCg')!, cat, 40))).toBe('2260 × 853')
  })
  it('deux du même nom se distinguent par leurs rails ou leur taille, pas par un numéro qui change (issue 400)', () => {
    const parNom = new Map<string, Set<string>>()
    const tous = [...lots(CAISSE_20, 8), ...lots(CAISSE_50, 12)]
    for (const lot of tous) {
      expect(new Set(lot.map((p) => p.etiquette)).size).toBe(lot.length)
      for (const p of lot) {
        expect(p.etiquette).not.toMatch(/n° \d/)
        const rails = / de (\d+) rails$/.exec(p.etiquette)
        if (rails) expect(Number(rails[1])).toBe(p.rails)
        if (/ de \d/.test(p.etiquette)) parNom.set(p.etiquette, (parNom.get(p.etiquette) ?? new Set()).add(p.circuit.id))
      }
    }
    expect(parNom.size).toBeGreaterThan(0)
  })
})

describe('le plus grand circuit possible, quand tous ont été vus', () => {
  it('fait revenir les plus anciennement montrés (issue 665)', () => {
    const piece = { largeur: 3500, profondeur: 3000, meubles: [] }
    let memoire: Memoire = { dejaVus: [], recentes: [] }
    const lots: Proposition[][] = []
    for (let i = 0; i < 13; i++) {
      const lot = proposer(caisses50(4), cat, { ...opt, grand: true, piece, ...memoire })
      memoire = retenir(memoire, lot)
      lots.push(lot)
    }
    const revus = lots.slice(-4).flat().filter((p) => p.dejaVue).map((p) => p.circuit.id)
    expect(revus.length).toBeGreaterThan(6)
    // Avant, les trois mêmes à chaque appui, et rien qu'eux.
    expect(new Set(revus).size).toBeGreaterThanOrEqual(6)
  }, 60_000)
})

describe('le circuit de la boîte', () => {
  it('se reconnaît, avec le coffret de 20 comme avec celui de 45 (issue 401)', () => {
    for (const id of ['lillabo-20', 'lillabo-45']) {
      const inv = COFFRETS.find((c) => c.id === id)!.contenu
      let memoire: Memoire = { dejaVus: [], recentes: [] }
      const tous = Array.from({ length: 4 }, (_, i) => {
        const lot = proposer(inv, cat, { ...opt, graine: i + 1, ...memoire })
        memoire = retenir(memoire, lot)
        return lot
      }).flat()
      const siens = tous.filter((p) => estCeluiDeLaBoite(p.circuit))
      expect(siens.length, id).toBeGreaterThan(0)
      expect(new Set(siens.map((p) => p.etiquette))).toEqual(new Set(['Le papillon']))
    }
    // Quel que soit le rail de départ ; mais pas un autre huit.
    expect(estCeluiDeLaBoite(circuit('GGMNDDDDDDLLGGGG'))).toBe(true)
    expect(estCeluiDeLaBoite(circuit('DDDDDDLLGLGGGGLGMN'))).toBe(false)
  })
})

describe('« Je veux… » quand rien ne convient', () => {
  const inv = { ...PONTS, rampe: 60, pilier: 60 }
  it('sans la case, dit qu’un très grand circuit aurait toute la demande (issue 861)', () => {
    const voulu = { rampe: 40 }
    expect(proposer(inv, cat, { ...opt, voulu })).toHaveLength(0)
    expect(expliquer(inv, cat, { ...opt, voulu })).toMatchObject({ cause: 'demande', grand: true })
    expect(proposer(inv, cat, { ...opt, voulu, grand: true }).length).toBeGreaterThan(0)
  })
  it('avec la case, le plus proche compte les très grands circuits (issue 861)', () => {
    const o = { ...opt, grand: true, voulu: { rampe: 60 } }
    expect(proposer(inv, cat, o)).toHaveLength(0)
    const { cause, proche, grand } = expliquer(inv, cat, o)
    expect([cause, grand]).toEqual(['demande', undefined])
    // Douze avant : les formes ordinaires n'en portent pas davantage.
    expect(proche['rampe']).toBeGreaterThanOrEqual(30)
    expect(proposer(inv, cat, { ...o, voulu: proche }).length).toBeGreaterThan(0)
  })
  it('une droite demandée ne cède pas sa place à une autre pièce demandée (issue 386)', () => {
    // Des mesures où un passage à niveau a tout juste la longueur d'une droite courte.
    const justes = indexer(catalogueAncien(COTES_BRIO))
    const ovale = circuit('CGGGGCGGGG').elements
    const inv = { 'courbe-grande': 8, 'droite-courte': 2, 'passage-a-niveau': 1 }
    const pieces = (voulu: Record<string, number>) => compter({ id: '', nom: '', elements: habilleur(inv, justes, voulu)(ovale)! })
    expect(pieces({ 'passage-a-niveau': 1 })).toMatchObject({ 'droite-courte': 1, 'passage-a-niveau': 1 })
    expect(pieces({ 'droite-courte': 2, 'passage-a-niveau': 1 })['droite-courte']).toBe(2)
  })
  it('une demande vide n’est jamais accusée (issue 386)', () => {
    const trop = { largeur: 300, profondeur: 300, meubles: [] }
    expect(expliquer(CAISSE_20, cat, { ...opt, voulu: {}, piece: trop })).toEqual({ cause: 'taille', proche: {} })
    expect(expliquer({ 'courbe-grande': 2 }, cat, { ...opt, voulu: {} })).toEqual({ cause: 'caisse', proche: {} })
    expect(expliquer(CAISSE_20, cat, { ...opt, voulu: {} }).cause).not.toBe('demande')
  })
})

describe('retoucher un circuit aux rails recalés', () => {
  it('ne perd aucune ligne droite, et le circuit reste fermé (issue 349)', () => {
    const recale = indexer(catalogue({ ...COTES_DEFAUT, droiteCourte: 145 }))
    const inv: Inventaire = { ...CAISSE_50, 'droite-72': 4, 'droite-108': 4, 'droite-54-trous': 2, 'droite-54-tenons': 2 }
    for (let graine = 1; graine <= 6; graine++) {
      for (const { circuit: c } of proposer(inv, recale, { ...opt, graine })) expect(encoder({ ...c, elements: versGestes(c.elements) })).toBe(encoder(c))
    }
  })
})
