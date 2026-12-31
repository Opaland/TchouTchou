import { describe, expect, it } from 'vitest'
import { avancerPartiel, compter, dejaPoses, nombreDeRails, tracer, type Circuit } from '../../src/domaine/circuit'
import { RIEN } from '../../src/domaine/coloriage'
import { boiteDe } from '../../src/domaine/contours'
import { barreEchelle, etapesDeMontage, planNumerote, tropFin, VOIE_MIN } from '../../src/domaine/numeros'
import { compterPas } from '../../src/domaine/montage'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { appuisPoses } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })
const HUIT = circuit('CCDDCDDCDDMCCNGGCGGCGGLL')
const CROISEMENT = circuit('XWLCCCCDDDDDLCGLewxLCCCCGGGGGLCDLE')
const TOUT = circuit('GGYPKHFGGOeEGGyUTAAGGVU')
/** Soixante-huit rails, trois mètres de long : celui de l'issue 30. */
const GRAND = circuit(`${'L'.repeat(9)}gggg${'C'.repeat(17)}gggg${'L'.repeat(9)}gggg${'C'.repeat(17)}gggg`)
const CAISSE: Inventaire = { tunnel: 1, pilier: 2 }
const PAGE = { largeur: 186, hauteur: 238 }

describe('les numéros du plan imprimé', () => {
  it.each([['le huit et son pont', HUIT], ['le croisement', CROISEMENT], ['toutes les pièces', TOUT]])('%s : ceux du guide de montage, de 1 au dernier', (_, c) => {
    const etapes = etapesDeMontage(c, cat, CAISSE)
    const appuis = appuisPoses(c, cat, CAISSE).length
    expect(etapes.map((e) => e.n)).toEqual(Array.from({ length: nombreDeRails(c.elements) + appuis }, (_, i) => i + 1))
    expect(etapes.filter((e) => e.appui)).toHaveLength(appuis)
    for (const e of etapes) {
      expect(dejaPoses(c.elements).has(e.rang)).toBe(false)
      expect(e.n).toBe(compterPas(c, cat, CAISSE, e.rang, !e.appui).numero)
    }
  })

  it('l’appui du pont a son numéro juste avant celui du rail qui le précède dans le guide', () => {
    const etapes = etapesDeMontage(HUIT, cat, CAISSE)
    const i = etapes.findIndex((e) => e.appui)
    // La rampe qui monte est la onzième lettre.
    expect(etapes.slice(i, i + 2).map((e) => [e.n, e.rang])).toEqual([[11, 10], [12, 10]])
  })

  it.each([['le huit', HUIT], ['le croisement', CROISEMENT], ['toutes les pièces', TOUT], ['soixante-huit rails', GRAND]])('%s : sur sa feuille, aucun numéro n’en recouvre un autre, tous dans le cadre', (_, c) => {
    const p = planNumerote(c, cat, CAISSE, 40, RIEN, 0, PAGE)
    expect(p.lisible).toBe(true)
    p.numeros.forEach((a, i) => {
      expect(a.x - a.l / 2).toBeGreaterThanOrEqual(p.boite.minX)
      expect(a.x + a.l / 2).toBeLessThanOrEqual(p.boite.maxX)
      expect(a.y - a.h / 2).toBeGreaterThanOrEqual(p.boite.minY)
      expect(a.y + a.h / 2).toBeLessThanOrEqual(p.boite.maxY)
      for (const b of p.numeros.slice(i + 1)) expect(Math.abs(a.x - b.x) >= (a.l + b.l) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2).toBe(true)
    })
    // Au moins cinq points d'imprimerie, et une voie qu'on voit.
    expect(p.corps / p.echelle).toBeGreaterThanOrEqual(1.7)
    expect(p.voie / p.echelle).toBeGreaterThan(VOIE_MIN * 0.9)
  })

  it.each([['le huit', HUIT], ['le croisement', CROISEMENT], ['toutes les pièces', TOUT], ['le rond', circuit('GGGGGGGG')]])('%s : le cadre serre le dessin et ses numéros, sans bande blanche ; les chiffres font plus de 8 points', (_, c) => {
    const p = planNumerote(c, cat, CAISSE, 40, RIEN, 0, { largeur: 186, hauteur: 105 })
    const d = boiteDe(p.morceaux.flatMap((m) => [...m.dessous, ...m.rail, ...m.dessus]))
    const blanc = (a: number, b: number) => Math.abs(a - b) / p.echelle
    // Un numéro peut dépasser du rail de deux ou trois millimètres ; en bas, il y a aussi l'échelle.
    for (const [a, b] of [[p.boite.minX, d.minX], [p.boite.maxX, d.maxX], [p.boite.minY, d.minY]] as const) expect(blanc(a, b)).toBeLessThan(5)
    expect(blanc(p.boite.maxY, d.maxY)).toBeLessThan(5 + 7)
    expect(((p.corps / p.echelle) * 72) / 25.4).toBeGreaterThan(8)
  })

  it('compter les étapes d’un circuit deux fois plus long ne demande pas quatre fois plus de lectures', () => {
    const lectures = (fois: number) => {
      let n = 0
      const compte = new Map(cat)
      compte.get = (id) => (n++, cat.get(id))
      etapesDeMontage(circuit(HUIT.id.repeat(fois)), compte, CAISSE)
      return n
    }
    expect(lectures(12) / lectures(6)).toBeLessThan(2.5)
  })

  it('un grand circuit a droit à sa feuille, le huit partage celle de la liste', () => {
    const partagee = (c: Circuit) => planNumerote(c, cat, CAISSE, 40, RIEN, 0, { largeur: 186, hauteur: 105 }, false)
    expect(tropFin(partagee(HUIT), 40)).toBe(false)
    expect(tropFin(partagee(GRAND), 40)).toBe(true)
    expect(nombreDeRails(GRAND.elements)).toBe(68)
    // Sur sa feuille, sa voie passe des deux millimètres de l'issue à plus de trois.
    const seul = planNumerote(GRAND, cat, CAISSE, 40, RIEN, 0, PAGE)
    expect(seul.voie / seul.echelle).toBeGreaterThan(3)
  })

  it('la barre d’échelle est ronde et tient sur la feuille', () => {
    for (const k of [3, 6, 12, 24]) {
      const b = barreEchelle(k, 186)
      expect([2000, 1000, 500, 200, 100, 50]).toContain(b)
      expect(b / k).toBeLessThan(186 * 0.35)
      expect(b / k).toBeGreaterThan(15)
    }
  })

  it('le plus grand des circuits se numérote sans faire attendre', () => {
    const c = circuit(`${'L'.repeat(70)}GG${'L'.repeat(70)}GG${'L'.repeat(70)}GG${'L'.repeat(70)}GG`)
    expect(compter(c)['droite-longue']).toBe(280)
    // Le temps de calcul, pas celui de l'horloge : sur une machine chargée, attendre son tour ne compte pas (issue 1044).
    const debut = process.cpuUsage()
    planNumerote(c, cat, CAISSE, 40, RIEN, 0, PAGE)
    const { user, system } = process.cpuUsage(debut)
    expect((user + system) / 1000).toBeLessThan(3000)
  })

  /** Les axes de tous les rails sur la feuille, tous les cinq millimètres environ, lus à part du placement. */
  const axes = (c: Circuit, sens: number) => {
    const { poses } = tracer(c, cat)
    const [co, si] = [Math.cos((sens * Math.PI) / 180), Math.sin((sens * Math.PI) / 180)]
    return c.elements.flatMap((el, rang) => Array.from({ length: 41 }, (_, i) => {
      const p = avancerPartiel(poses[rang]!, el, cat, i / 40)
      return { rang, x: p.x * co + p.y * si, y: p.x * si - p.y * co }
    }))
  }
  const LONG_PONT = circuit('CCDDLLCDDCDDMCLLCNGGCGGCGGLL')
  describe.each([['le huit', HUIT], ['le huit allongé', LONG_PONT], ['le croisement', CROISEMENT], ['toutes les pièces', TOUT], ['soixante-huit rails', GRAND]])('%s', (_, c) => {
    it.each([[0, 105], [90, 105], [37, 238], [0, 238]])('tourné de %i degrés, sur %i mm : aucun numéro ne désigne le rail d’un autre', (sens, hauteur) => {
      const p = planNumerote(c, cat, CAISSE, 40, RIEN, sens, { largeur: 186, hauteur })
      // Illisible à côté de la liste, le grand circuit a sa feuille : ce plan-là ne s'imprime pas.
      if (hauteur === 105 && c === GRAND && !p.lisible) return
      expect(p.lisible).toBe(true)
      const tous = axes(c, sens)
      const deja = dejaPoses(c.elements)
      const n = c.elements.length
      expect(p.numeros).toHaveLength(etapesDeMontage(c, cat, CAISSE).length)
      for (const m of p.numeros) {
        const couverts = tous.filter((a) => Math.abs(a.x - m.x) < m.l / 2 && Math.abs(a.y - m.y) < m.h / 2)
        if (m.appui) {
          expect(couverts, `l’appui ${m.n}`).toEqual([])
          expect(m.rappel, `l’appui ${m.n} a son trait`).toBeDefined()
          continue
        }
        // Un Y repris au second passage est la même pièce que celui du premier.
        const etrangers = couverts.filter((a) => !deja.has(a.rang) && a.rang !== m.rang && ![1, n - 1].includes(Math.abs(a.rang - m.rang)))
        expect(etrangers, `le rail ${m.n}`).toEqual([])
        const surSaPiece = m.rappel ?? m
        expect(Math.min(...tous.filter((a) => a.rang === m.rang).map((a) => Math.hypot(a.x - surSaPiece.x, a.y - surSaPiece.y))), `le rail ${m.n} sur sa pièce`).toBeLessThan(20)
      }
    })
  })
})
