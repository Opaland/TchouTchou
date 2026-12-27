import { describe, expect, it } from 'vitest'
import { avancer, compter, emprise, ORIGINE, piliersRequis, tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, inventaireDepuisCoffrets, type Inventaire } from '../../src/domaine/pieces'
import { proposer, signature } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const opt = { tol: TOLERANCE_DEFAUT, largeur: 40 }
const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const M: Element = { piece: 'rampe', sens: 1 }
const N: Element = { piece: 'rampe', sens: -1 }
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })

const cercle = circuit(Array<Element>(8).fill(G))
const ovale = circuit([G, G, G, G, L, L, G, G, G, G, L, L])
// Deux boucles reliées par deux droites qui se croisent au centre.
const boucle = (c: Element) => [c, c, C, c, c, C, c, c]
const huitPlat = circuit([L, L, L, ...boucle(D), L, L, L, ...boucle(G)])
const huitPont = circuit([M, L, N, ...boucle(D), L, L, L, ...boucle(G)])
const stock = { 'courbe-grande': 16, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 }
/**
 * Les deux huits ci-dessus sont dessinés pour les cotes Brio (rayon 182, droites de 216 et 144) :
 * ils ne se referment qu'avec elles. La validation qu'ils éprouvent ne dépend pas des cotes.
 */
const catBrio = indexer(catalogue(COTES_BRIO))
/** Une caisse écrite en clair, avec un pont et ses deux piliers : ce que le solveur doit savoir employer. */
const CAISSE_AVEC_PONT: Inventaire = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 }

describe('catalogue', () => {
  it('contient les pièces Ikea et la clochette Brio', () => {
    for (const id of ['droite-longue', 'droite-courte', 'courbe-grande', 'courbe-petite', 'rampe', 'pilier', 'clochette-brio']) {
      expect(cat.has(id), id).toBe(true)
    }
    expect(cat.get('clochette-brio')?.marque).toBe('brio')
  })
  it('additionne les coffrets', () => {
    const un = inventaireDepuisCoffrets({ 'lillabo-50': 1 })
    const deux = inventaireDepuisCoffrets({ 'lillabo-50': 2 })
    expect(deux['courbe-grande']).toBe(2 * (un['courbe-grande'] ?? 0))
    expect(inventaireDepuisCoffrets({ 'lillabo-50': -3 })).toEqual({})
  })
})

describe('tracé', () => {
  it('avance tout droit de la longueur de la pièce', () => {
    expect(avancer(ORIGINE, L, cat)).toMatchObject({ x: 205, y: 0, cap: 0 })
  })
  it('referme un cercle de 8 courbes', () => {
    const { ecart } = tracer(cercle, cat)
    expect(ecart.distance).toBeLessThan(0.01)
    expect(ecart.angle).toBeLessThan(0.01)
  })
  it('referme un ovale et mesure son emprise', () => {
    expect(tracer(ovale, cat).ecart.distance).toBeLessThan(0.01)
    const e = emprise(ovale, cat, 40)
    // Deux droites de 205, un demi-tour de rayon 205 à chaque bout, et la largeur de la voie.
    expect(e.largeur).toBeCloseTo(410 + 410 + 40, 0)
    expect(e.profondeur).toBeCloseTo(410 + 40, 0)
  })
  it('revient au sol après une montée et une descente', () => {
    const { fin } = tracer(circuit([M, L, N]), cat)
    expect(fin.z).toBeCloseTo(0)
    expect(fin.x).toBeCloseTo(615)
    expect(piliersRequis(circuit([M, L, N]), cat)).toBe(2)
  })
  it('compte les pièces', () => {
    expect(compter(ovale)).toEqual({ 'courbe-grande': 8, 'droite-longue': 4 })
  })
})

describe('validation', () => {
  const codes = (c: Circuit, inv = stock, o: Parameters<typeof valider>[3] = opt) => valider(c, cat, inv, o).problemes.map((p) => p.code)
  it('accepte un ovale', () => expect(codes(ovale)).toEqual([]))
  it('signale une pièce manquante', () => {
    expect(codes(ovale, { ...stock, 'courbe-grande': 7 })).toEqual(['manque'])
  })
  const codesBrio = (c: Circuit, inv = stock) => valider(c, catBrio, inv, opt).problemes.map((p) => p.code)
  it('refuse un huit à plat', () => expect(codesBrio(huitPlat)).toEqual(['croisement']))
  it('accepte un huit avec un pont', () => expect(codesBrio(huitPont)).toEqual([]))
  it('exige les piliers du pont', () => {
    expect(codesBrio(huitPont, { ...stock, pilier: 1 })).toEqual(['piliers'])
  })
  it('refuse un pilier posé sur la voie du dessous : il y faut un tunnel', () => {
    // Avec un rayon égal à la longueur de la rampe, le pont se réduit à deux rampes
    // et la voie basse passe exactement sous leur jonction.
    const cotes = { ...COTES_DEFAUT, droiteLongue: 200, droiteCourte: 100, rayon: 200, rampe: 200 }
    const c2 = indexer(catalogue(cotes))
    const serre = circuit([M, N, D, D, D, D, D, D, C, C, C, C, G, G, G, G, G, G])
    // Un pilier plein ne se pose pas sur la voie : sans tunnel dans la caisse, c'est un manque, quel que soit le nombre de piliers.
    const r = valider(serre, c2, { ...stock, pilier: 3 }, opt)
    expect(r.problemes).toEqual([{ code: 'piliers', detail: 'Il manque 1 × Tunnel.' }])
    // La voie passe au milieu et en travers : le tunnel l'enjambe et porte le pont.
    expect(valider(serre, c2, { ...stock, pilier: 0, tunnel: 1 }, opt).problemes).toEqual([])
  })
  it('refuse un circuit ouvert', () => expect(codes(circuit([G, G, G, L]))).toContain('ouvert'))
  it('refuse un circuit trop grand pour la place', () => {
    expect(codes(ovale, stock, { ...opt, espace: { largeur: 500, profondeur: 500 } } as typeof opt)).toEqual(['trop-grand'])
    expect(codes(ovale, stock, { ...opt, espace: { largeur: 500, profondeur: 900 } } as typeof opt)).toEqual([])
  })
  it('accepte un circuit qui tient sans le tourner, et signale une rampe manquante', () => {
    // L'ovale fait 860 × 450 mm : il tient dans 900 × 500 tel quel, pas tourné.
    expect(codes(ovale, stock, { ...opt, espace: { largeur: 900, profondeur: 500 } })).toEqual([])
    expect(codes(ovale, stock, { ...opt, espace: { largeur: 500, profondeur: 500 } })).toEqual(['trop-grand'])
    expect(codesBrio(huitPont, { ...stock, rampe: 1 })).toEqual(['manque'])
  })
  it('refuse une courbe en hauteur et un circuit vide', () => {
    expect(codes(circuit([M, G, N]))).toContain('hauteur')
    expect(codes(circuit([]))).toEqual(['vide'])
  })
})

describe('solveur', () => {
  const inv = CAISSE_AVEC_PONT
  const reglages = { graine: 7, essais: 1500, nombre: 5, largeur: 40 }
  it('propose au moins 3 circuits valides et différents', () => {
    const p = proposer(inv, cat, reglages)
    expect(p.length).toBeGreaterThanOrEqual(3)
    for (const x of p) expect(valider(x.circuit, cat, inv, opt).problemes).toEqual([])
    expect(new Set(p.map((x) => signature(x.circuit))).size).toBe(p.length)
  })
  it('propose un pont quand le stock le permet', () => {
    expect(proposer(inv, cat, reglages).some((x) => x.avecPont)).toBe(true)
  })
  it('ne propose pas de pont sans rampes', () => {
    const p = proposer({ ...inv, rampe: 0 }, cat, reglages)
    expect(p.length).toBeGreaterThanOrEqual(3)
    expect(p.some((x) => x.avecPont)).toBe(false)
  })
  it('rend les mêmes circuits pour une même graine', () => {
    const a = proposer(inv, cat, reglages).map((x) => signature(x.circuit))
    expect(proposer(inv, cat, reglages).map((x) => signature(x.circuit))).toEqual(a)
  })
  it('ne propose rien avec trop peu de courbes ou un stock vide', () => {
    expect(proposer({ 'courbe-grande': 4, 'droite-longue': 6 }, cat, reglages)).toEqual([])
    expect(proposer({}, cat, reglages)).toEqual([])
  })
  // Des centaines de circuits à valider : sur une machine chargée, cinq secondes n'y suffisent pas.
  it('ne pose jamais un pilier sur une voie, quelles que soient les mesures', { timeout: 60_000 }, () => {
    for (const rayon of [182, 200, 216]) {
      const c2 = indexer(catalogue({ ...COTES_DEFAUT, droiteLongue: 200, droiteCourte: 100, rayon, rampe: 200 }))
      const caisse = CAISSE_AVEC_PONT
      for (const graine of [1, 2, 3]) {
        for (const p of proposer(caisse, c2, { graine, essais: 800, nombre: 6, largeur: 40 })) {
          expect(valider(p.circuit, c2, caisse, opt).problemes, `${rayon}/${graine}/${p.etiquette}`).toEqual([])
        }
      }
    }
  })
  it('reconnaît séparément le miroir, le sens inverse et les deux à la fois', () => {
    const g: Element = { piece: 'courbe-petite', sens: 1 }
    const d: Element = { piece: 'courbe-petite', sens: -1 }
    // Un tracé sans aucune symétrie : chaque variante n'est atteinte que par sa propre règle.
    const a = circuit([M, L, N, G, d, C, L, G, g, C])
    const miroir = circuit([M, L, N, D, g, C, L, D, d, C])
    const inverse = circuit([C, d, D, L, C, g, D, M, L, N])
    const inverseMiroir = circuit([C, g, G, L, C, d, G, M, L, N])
    expect(signature(miroir), 'miroir').toBe(signature(a))
    expect(signature(inverse), 'sens inverse').toBe(signature(a))
    expect(signature(inverseMiroir), 'inverse en miroir').toBe(signature(a))
    expect(signature(circuit([M, L, N, G, d, C, L, G, g, L]))).not.toBe(signature(a))
  })
  it('respecte la place disponible', () => {
    const espace = { largeur: 700, profondeur: 700 }
    const p = proposer(inv, cat, { ...reglages, espace })
    expect(p.length).toBeGreaterThan(0)
    for (const x of p) expect(Math.max(x.emprise.largeur, x.emprise.profondeur)).toBeLessThanOrEqual(700)
  })
  it('donne la même signature à un circuit retourné ou décalé', () => {
    const a = circuit([G, G, L, G, G, C, G, G, L, G, G, C])
    const b = circuit([D, D, C, D, D, L, D, D, C, D, D, L])
    expect(signature(a)).toBe(signature(b))
  })
})
