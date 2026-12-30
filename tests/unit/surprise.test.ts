import { describe, expect, it } from 'vitest'
import { placer } from '../../src/domaine/piece'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { proposer, type OptionsSolveur } from '../../src/domaine/solveur'
import { circuitDuJour, surprendre } from '../../src/domaine/surprise'
import { useMagasin } from '../../src/etat/magasin'
import { CAISSE_20, CAISSE_50 } from './caisses'

const cat = indexer(catalogue(COTES_DEFAUT))
const largeur = COTES_DEFAUT.largeur
/** Midi, à l'heure de l'appareil, `n` jours après le 30 décembre 2026. */
const jour = (n: number, h = 12, min = 0) => new Date(2026, 11, 30 + n, h, min).getTime()
const duJour = (n: number, o = {}, inv: Inventaire = CAISSE_50) => circuitDuJour(inv, cat, { largeur, ...o }, jour(n))?.circuit.id
/** Le premier jour d'un tirage, compté depuis le 30 décembre 2026. */
const debut = 28 * Math.ceil(Date.UTC(2026, 11, 30) / 86_400_000 / 28) - Date.UTC(2026, 11, 30) / 86_400_000
const ROND: Inventaire = { 'courbe-grande': 8 }

describe('le circuit du jour', () => {
  it('le même de minuit à minuit, à l’heure de l’appareil', () => {
    for (const n of [0, 1, 5]) {
      const [matin, soir] = [jour(n, 0, 0), jour(n, 23, 59)].map((t) => circuitDuJour(CAISSE_50, cat, { largeur }, t))
      expect(matin).not.toBeNull()
      expect(soir).toEqual(matin)
    }
  })
  it('un autre chaque lendemain, pendant cinq semaines', () => {
    const suite = Array.from({ length: 35 }, (_, n) => duJour(n, {}, CAISSE_20))
    suite.forEach((c, n) => n > 0 && expect(c, `jour ${n}`).not.toBe(suite[n - 1]))
  })
  it('un autre aussi quand le tirage change, tous les vingt-huit jours', () => {
    // Une petite caisse a huit circuits : sans regarder la veille, deux tirages se suivraient souvent sur le même.
    for (let k = 0; k < 12; k++) expect(duJour(debut + 28 * k, {}, CAISSE_20), `tirage ${k}`).not.toBe(duJour(debut + 28 * k - 1, {}, CAISSE_20))
  })
  it('il tient dans la pièce', () => {
    const piece = { largeur: 1000, profondeur: 900, meubles: [] }
    for (let n = 0; n < 10; n++) {
      const p = circuitDuJour(CAISSE_50, cat, { largeur, piece }, jour(n))!
      expect(placer(p.circuit, cat, piece, largeur)).not.toBeNull()
    }
  })
  it('écarté, il est remplacé pour la journée ; écarter un autre circuit ne le change pas', () => {
    const avant = Array.from({ length: 11 }, (_, n) => duJour(n, {}, CAISSE_20)!)
    for (let n = 1; n < 10; n++) {
      const remplacant = duJour(n, { ecartes: [avant[n]!] }, CAISSE_20)
      expect(remplacant).toBeDefined()
      expect([avant[n - 1], avant[n], avant[n + 1]]).not.toContain(remplacant)
    }
    expect(duJour(3, { ecartes: [avant[4]!] }, CAISSE_20)).toBe(avant[3])
  })
  it('presque tout est écarté : le remplaçant n’est ni celui de la veille ni celui du lendemain', () => {
    const lot = Array.from({ length: 28 }, (_, n) => duJour(debut + n, {}, CAISSE_20)!)
    const [hier, , demain, autre] = lot.slice(1)
    expect(new Set(lot.slice(1, 5)).size).toBe(4)
    const ecartes = lot.filter((c) => ![hier, demain, autre].includes(c))
    expect([1, 2, 3].map((n) => duJour(debut + n, { ecartes }, CAISSE_20))).toEqual([hier, autre, demain])
  })
  it('il ne reste que deux circuits, écartés ou petite caisse : ils alternent, jamais deux jours de suite le même', () => {
    const lot = [...new Set(Array.from({ length: 28 }, (_, n) => duJour(debut + n, {}, CAISSE_20)!))]
    const OVALE: Inventaire = { 'courbe-grande': 8, 'droite-longue': 4 }
    const ovales = [...new Set(Array.from({ length: 28 }, (_, n) => duJour(debut + n, {}, OVALE)!))]
    const cas: Array<[Inventaire, string[]]> = [
      ...[0, 2, 4].map((i): [Inventaire, string[]] => [CAISSE_20, lot.filter((_, k) => k !== i && k !== i + 1)]),
      [OVALE, ovales.slice(2)],
    ]
    for (const [inv, ecartes] of cas) {
      const suite = Array.from({ length: 60 }, (_, n) => duJour(n, { ecartes }, inv))
      expect(new Set(suite).size).toBe(2)
      suite.forEach((c, n) => n > 0 && expect(c, `jour ${n}`).not.toBe(suite[n - 1]))
    }
  })
  it('ni « Je veux… » ni ce qui a déjà été montré ne le changent', () => {
    const seul = duJour(2)!
    expect(duJour(2, { voulu: { tunnel: 1 }, taille: 30, dejaVus: [seul], montes: [seul], graine: 99 })).toBe(seul)
  })
  it('un seul circuit possible : c’est lui tous les jours ; écarté, ou caisse trop petite, il n’y en a pas', () => {
    const seul = duJour(0, {}, ROND)!
    expect(duJour(1, {}, ROND)).toBe(seul)
    expect(circuitDuJour(ROND, cat, { largeur, ecartes: [seul] }, jour(0))).toBeNull()
    expect(circuitDuJour({ 'courbe-grande': 4 }, cat, { largeur }, jour(0))).toBeNull()
  })
})

describe('« Surprends-moi »', () => {
  const opt: OptionsSolveur = { graine: 1, essais: 2500, nombre: 6, largeur }
  it('jamais deux fois le même, tant qu’il en reste : chaque surprise compte comme montrée', () => {
    useMagasin.setState({ dejaVus: [], recentes: [] })
    const vus: string[] = []
    for (let graine = 1; graine <= 25; graine++) {
      const { dejaVus, recentes, noterMontre } = useMagasin.getState()
      const p = surprendre(CAISSE_50, cat, { ...opt, graine, dejaVus, recentes })!
      expect(vus).not.toContain(p.circuit.id)
      vus.push(p.circuit.id)
      noterMontre(p, false)
    }
    expect(useMagasin.getState().dejaVus).toEqual(vus)
  })
  it('quand des circuits déjà vus reviennent dans le tirage, un nouveau passe devant ; tout vu, un ancien revient', () => {
    let melanges = 0
    for (let graine = 1; graine < 12; graine++) {
      const dejaVus = proposer(CAISSE_20, cat, { ...opt, graine }).slice(0, 4).map((p) => p.circuit.id)
      const lot = proposer(CAISSE_20, cat, { ...opt, graine, dejaVus })
      if (!lot.some((p) => p.dejaVue) || lot.every((p) => p.dejaVue)) continue
      melanges++
      expect(surprendre(CAISSE_20, cat, { ...opt, graine, dejaVus })!.dejaVue, `graine ${graine}`).toBeUndefined()
    }
    expect(melanges).toBeGreaterThan(4)
    expect(surprendre({ 'courbe-grande': 8 }, cat, { ...opt, dejaVus: ['DDDDDDDD'] })?.dejaVue).toBe(true)
  })
  it('la surprise du coffret d’essai ne déteint pas sur la vraie caisse', () => {
    useMagasin.setState({ dejaVus: [], recentes: [], memoireEssai: { dejaVus: [], recentes: [] } })
    useMagasin.getState().noterMontre(surprendre(CAISSE_50, cat, opt)!, true)
    expect(useMagasin.getState().dejaVus).toEqual([])
    expect(useMagasin.getState().memoireEssai.dejaVus).toHaveLength(1)
  })
  it('caisse trop petite : rien, sans plantage', () => {
    expect(surprendre({ 'courbe-grande': 4 }, cat, opt)).toBeNull()
  })
})
