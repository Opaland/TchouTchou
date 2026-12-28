import { describe, expect, it } from 'vitest'
import { CAISSE_50, CAISSE_500, caisses50 } from './caisses'
import { compter } from '../../src/domaine/circuit'
import { placer, type Piece } from '../../src/domaine/piece'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, totalVoie, type Inventaire } from '../../src/domaine/pieces'
import { MAX_PIECES } from '../../src/domaine/partage'
import { assainir } from '../../src/domaine/sauvegarde'
import { laisseDeCote, proposer, signature, type OptionsSolveur } from '../../src/domaine/solveur'
import { supports, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const grand = (inv: Inventaire, plus: Partial<OptionsSolveur> = {}, c = cat) =>
  proposer(inv, c, { graine: 1, essais: 2500, nombre: 6, largeur: 40, grand: true, ...plus })
const valide = (inv: Inventaire, lot: ReturnType<typeof grand>, c = cat) =>
  lot.every((p) => valider(p.circuit, c, inv, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok)

// Environ 160 et 500 rails.
const CAISSE_190 = caisses50(4)

describe('le plus grand circuit possible', () => {
  it.each([
    ['190 rails', CAISSE_190],
    ['480 rails', CAISSE_500],
  ])('%s : le premier emploie au moins les trois quarts de la caisse, et tous se montent', (_, inv) => {
    const lot = grand(inv)
    expect(lot.length).toBe(3)
    expect(lot[0]!.rails).toBeGreaterThanOrEqual(0.75 * totalVoie(inv, cat))
    expect(lot[0]!.rails).toBeLessThanOrEqual(MAX_PIECES)
    expect(valide(inv, lot)).toBe(true)
    // Aucun ne prend plus que la caisse ne contient.
    for (const p of lot) for (const [id, n] of Object.entries(compter(p.circuit))) expect(n, id).toBeLessThanOrEqual(inv[id] ?? 0)
    // Un géant a droit à 7 m, pas davantage.
    for (const p of lot) expect(Math.max(p.emprise.largeur, p.emprise.profondeur)).toBeLessThanOrEqual(7000)
  })

  it.each([
    ['Ikea', COTES_DEFAUT],
    ['Brio', COTES_BRIO],
  ])('avec 500 rails (%s), dépasse 400 pièces et ne laisse presque rien dans la caisse', (_, cotes) => {
    const c = indexer(catalogue(cotes))
    const inv = { ...CAISSE_500, 'droite-longue': 120 }
    expect(totalVoie(inv, c)).toBe(500)
    const lot = grand(inv, {}, c)
    expect(lot[0]!.rails).toBeGreaterThanOrEqual(475)
    expect(valide(inv, lot, c)).toBe(true)
  })

  it('n’élargit au-delà de 6 m que si le géant y gagne des rails', () => {
    for (const p of grand(CAISSE_190)) expect(Math.max(p.emprise.largeur, p.emprise.profondeur)).toBeLessThanOrEqual(6000)
  })

  it('dans une pièce dessinée, le plafond relevé ne fait rien perdre : les géants bridés restent essayés', () => {
    const inv = { ...CAISSE_500, 'droite-longue': 120 }
    const lot = grand(inv, { piece: { largeur: 6000, profondeur: 6000, meubles: [] } })
    // Avec le seul plafond de 600 pièces, on n'en trouvait que 356 ici.
    expect(lot[0]!.rails).toBeGreaterThanOrEqual(400)
  })

  it('sait faire passer la voie sur elle-même par un pont', () => {
    const avecPont = grand(CAISSE_190).find((p) => p.avecPont)!
    // Deux ponts à tunnel ou à piliers, et une voie qui passe bien dessous : à 4 jonctions en hauteur.
    expect(supports(avecPont.circuit, cat, 40).length).toBe(4)
    const aPlat = { ...avecPont.circuit, elements: avecPont.circuit.elements.map((e) => (e.piece === 'rampe' ? { piece: 'droite-longue' } : e)) }
    expect(valider(aPlat, cat, {}, { tol: TOLERANCE_DEFAUT, largeur: 40 }).problemes.map((p) => p.code)).toContain('croisement')
  })

  it('sans pont dans la caisse, reste à plat et garde les trois quarts', () => {
    const plate = Object.fromEntries(Object.entries(CAISSE_190).filter(([id]) => !['rampe', 'pilier', 'tunnel'].includes(id)))
    const lot = grand(plate)
    expect(lot.every((p) => !p.avecPont)).toBe(true)
    expect(lot.map((p) => p.famille)).toEqual(['geant', 'geant', 'geant'])
    expect(lot[0]!.rails).toBeGreaterThanOrEqual(0.75 * totalVoie(plate, cat))
    expect(valide(plate, lot)).toBe(true)
  })

  it('tient dans la pièce dessinée, meuble évité', () => {
    const piece: Piece = { largeur: 5000, profondeur: 4000, meubles: [{ id: 'm1', genre: 'autre', x: 0, y: 0, largeur: 500, profondeur: 500 }] }
    const lot = grand(CAISSE_190, { piece })
    expect(lot.map((p) => p.famille)).toContain('geant')
    for (const p of lot) expect(placer(p.circuit, cat, piece, 40)).not.toBeNull()
    expect(lot[0]!.rails).toBeGreaterThan(totalVoie(CAISSE_190, cat) / 2)
  })

  it('se referme avec d’autres mesures de rails', () => {
    const brio = indexer(catalogue(COTES_BRIO))
    const lot = grand(CAISSE_190, {}, brio)
    expect(lot[0]!.famille).toBe('geant')
    expect(lot[0]!.rails).toBeGreaterThanOrEqual(0.75 * totalVoie(CAISSE_190, brio))
    expect(valide(CAISSE_190, lot, brio)).toBe(true)
  })

  it('« D’autres idées » en donne d’autres, et un circuit écarté ne revient pas', () => {
    const premier = grand(CAISSE_500)
    const cles = premier.map((p) => signature(p.circuit))
    const suite = grand(CAISSE_500, { graine: 2, dejaVus: cles })
    expect(suite.length).toBeGreaterThan(0)
    expect(suite.some((p) => cles.includes(signature(p.circuit)))).toBe(false)
    expect(grand(CAISSE_500, { ecartes: cles }).some((p) => cles.includes(signature(p.circuit)))).toBe(false)
  })

  it('respecte « Je veux… »', () => {
    const lot = grand(CAISSE_190, { voulu: { 'courbe-petite': 20, tunnel: 2 } })
    expect(lot.length).toBeGreaterThan(0)
    for (const p of lot) expect(compter(p.circuit)['courbe-petite']).toBeGreaterThanOrEqual(20)
  })

  it('avec une petite caisse, donne les plus grands qu’on sache faire, le plus grand en tête', () => {
    const lot = grand(CAISSE_50)
    const ordinaire = proposer(CAISSE_50, cat, { graine: 1, essais: 2500, nombre: 6, largeur: 40 })
    expect(lot[0]!.rails).toBeGreaterThanOrEqual(ordinaire[0]!.rails)
    expect(lot.map((p) => p.rails)).toEqual([...lot.map((p) => p.rails)].sort((a, b) => b - a))
  })

  it('au-delà de ce qu’un circuit peut porter, le géant n’est pas « bridé »', () => {
    const enorme = caisses50(21)
    expect(0.75 * totalVoie(enorme, cat)).toBeGreaterThan(MAX_PIECES)
    const lot = grand(enorme)
    // Les géants suffisent : les formes ordinaires ne s'en mêlent pas.
    expect(lot.map((p) => p.famille)).toEqual(['geant', 'geant', 'geant'])
    expect(laisseDeCote(lot.map((p) => p.rails), totalVoie(enorme, cat))).toBe(false)
    expect(laisseDeCote([200, 360], 480)).toBe(false)
    expect(laisseDeCote([200], 480)).toBe(true)
    expect(laisseDeCote([449], 1000)).toBe(true)
  })

  it('la demande se garde sur l’appareil', () => {
    expect(assainir({ grand: true }).grand).toBe(true)
    expect(assainir({ grand: 'oui' }).grand).toBe(false)
    expect(assainir({}).grand).toBe(false)
  })
})
