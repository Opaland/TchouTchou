import { describe, expect, it } from 'vitest'
import { creerAlea } from '../../src/domaine/alea'
import { bilan, completer, possibilites, PALETTE } from '../../src/domaine/atelier'
import { etage, longueurTotale, piliersRequis, PLAFOND, tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { filDuHaut, morceaux } from '../../src/domaine/coloriage'
import { consigne, consigneAppui } from '../../src/domaine/montage'
import { planNumerote } from '../../src/domaine/numeros'
import { depuisFragment, encoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { couches, NIVEAUX, niveaux } from '../../src/domaine/relief'
import { appuisPoses, appuisRequis, direAppuis, supports, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'
import { refusDeJouer } from '../../src/jeu/domaine/libre'
import { niveauLibre } from '../../src/jeu/domaine/niveaux'
import { creerPartie } from '../../src/jeu/domaine/partie'

const cat = indexer(catalogue(COTES_DEFAUT))
const opt = { tol: TOLERANCE_DEFAUT, largeur: 40 }
const G: Element = { piece: 'courbe-grande', sens: 1 }
const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const M: Element = { piece: 'rampe', sens: 1 }
const N: Element = { piece: 'rampe', sens: -1 }
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
const rep = (e: Element, n: number) => Array<Element>(n).fill(e)
/** Un ovale dont les deux grands côtés sont `cote` : il se referme quoi qu'on y monte, pourvu qu'on redescende autant. */
const ovale = (cote: Element[]) => [...cote, ...rep(G, 4), ...cote, ...rep(G, 4)]
const stock: Inventaire = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 20, 'droite-courte': 20, rampe: 24, pilier: 80 }
const DEUX = ovale([M, M, L, N, N])
const TROIS = ovale([M, M, M, L, N, N, N])
const codes = (elements: Element[], inv = stock) => valider(circuit(elements), cat, inv, opt).problemes.map((p) => p.code)

describe('la hauteur en étages', () => {
  it('compte les étages du sol, et s’arrête à trois', () => {
    const { poses } = tracer(circuit([M, M, M, N, N, N]), cat)
    expect(poses.map((p) => etage(p.z, cat))).toEqual([0, 1, 2, 3, 2, 1])
    expect(PLAFOND).toBe(3)
  })

  it('accepte deux et trois montées de suite, puis autant de descentes', () => {
    expect(codes(DEUX)).toEqual([])
    expect(codes(TROIS)).toEqual([])
  })

  it('refuse un quatrième étage, une descente sous le sol et une courbe en l’air', () => {
    expect(codes(ovale([M, M, M, M, N, N, N, N]))).toContain('hauteur')
    expect(codes(ovale([N, M]))).toContain('hauteur')
    expect(codes([M, M, G, N, N])).toContain('hauteur')
  })

  it('refuse le circuit qui ne redescend pas d’autant', () => {
    expect(codes(ovale([M, M, L, N]))).not.toEqual([])
    expect(tracer(circuit([M, M, L, N]), cat).ecart.hauteur).toBe(64)
  })

  it('juge juste des hauteurs tirées au hasard', () => {
    const alea = creerAlea(242)
    let bons = 0
    let trop = 0
    for (let essai = 0; essai < 300; essai++) {
      // Des rampes et des droites au hasard, puis de quoi revenir au sol.
      const cote: Element[] = []
      let h = 0
      let max = 0
      let min = 0
      for (let i = 0; i < 8; i++) {
        const tirage = Math.floor(alea() * 3)
        cote.push(tirage === 0 ? M : tirage === 1 ? N : L)
        h += tirage === 0 ? 1 : tirage === 1 ? -1 : 0
        max = Math.max(max, h)
        min = Math.min(min, h)
      }
      for (; h > 0; h--) cote.push(N)
      for (; h < 0; h++) cote.push(M)
      const juste = min >= 0 && max <= PLAFOND
      if (juste) bons++
      else trop++
      expect(codes(ovale(cote), { ...stock, rampe: 99, pilier: 999, 'droite-longue': 99 }).includes('hauteur'), encoder(circuit(cote))).toBe(!juste)
    }
    expect(bons).toBeGreaterThan(30)
    expect(trop).toBeGreaterThan(30)
  })

  it('se relit dans un lien partagé, et l’ancien pont se lit comme avant', () => {
    expect(depuisFragment(`#circuit=${encoder(circuit(TROIS))}`)?.elements).toEqual(TROIS)
    const ancien = ovale([M, L, N])
    expect(codes(ancien)).toEqual([])
    expect(piliersRequis(circuit(ancien), cat)).toBe(4)
  })
})

describe('les appuis à plusieurs étages', () => {
  // Par côté : joints aux étages 1, 2, 2, 1 — autant de piliers empilés.
  it('empile un pilier par étage', () => {
    expect(piliersRequis(circuit(DEUX), cat)).toBe(12)
    expect(appuisPoses(circuit(DEUX), cat, stock).map((a) => a.etages)).toEqual([1, 2, 2, 1, 1, 2, 2, 1])
    expect(appuisRequis(circuit(DEUX), cat, stock)).toEqual({ pilier: 12 })
    expect(direAppuis(circuit(DEUX), cat)).toBe('12 piliers')
    expect(codes(DEUX, { ...stock, pilier: 11 })).toEqual(['piliers'])
  })

  it('n’emploie le tunnel à la place d’un pilier qu’au premier étage', () => {
    const appuis = appuisPoses(circuit(DEUX), cat, { ...stock, pilier: 10, tunnel: 4 })
    const tunnels = appuis.filter((a) => a.par === 'tunnel')
    expect(tunnels.map((a) => a.etages)).toEqual([1, 1])
    expect(appuisRequis(circuit(DEUX), cat, { ...stock, pilier: 10, tunnel: 4 })).toEqual({ pilier: 10, tunnel: 2 })
  })

  it('ne pose ni pilier ni tunnel au deuxième étage au-dessus d’une voie', () => {
    // La voie du bas repasse sous le joint du milieu du pont, à l'étage 2.
    const dessous = [M, M, L, L, N, N, ...rep(G, 4), L, L, G, G, C, C]
    const joint = supports(circuit(dessous), cat, 40).find((s) => s.rang === 3)!
    expect(joint.etages).toBe(2)
    expect(joint.genre).toBe('gene')
  })
})

describe('l’atelier à étages', () => {
  const choix = (debut: Element[], inv: Inventaire, e: Element, apres?: number) =>
    possibilites(debut, inv, cat, false, PALETTE, apres).find((p) => p.element.piece === e.piece && (p.element.sens ?? 1) === (e.sens ?? 1))!

  it('laisse monter au premier et au deuxième étage, pas au-delà du troisième', () => {
    expect(choix([M], stock, M).possible).toBe(true)
    expect(choix([M, M], stock, M).possible).toBe(true)
    expect(choix([M, M, M], stock, M).raison).toBe('Pas plus de 3 étages')
    expect(choix([M, M], stock, G).raison).toBe('Pas de virage en haut du pont')
    expect(choix([M, M], stock, N).possible).toBe(true)
    expect(choix([M, M], stock, L).possible).toBe(true)
  })

  it('garde de quoi redescendre', () => {
    expect(choix([M], { ...stock, rampe: 3 }, M).raison).toBe('Il reste 1 étage à descendre')
    expect(choix([M], { ...stock, rampe: 4 }, M).possible).toBe(true)
    expect(choix([M, M], { ...stock, rampe: 5 }, M).raison).toBe('Il reste 2 étages à descendre')
    expect(choix([], { ...stock, rampe: 1 }, M).raison).toBe('Il faut 2 rampes pour faire un pont')
  })

  it('compte les piliers à empiler jusqu’au retour au sol', () => {
    // Monter au deuxième étage puis redescendre : 1 + 2 + 1 piliers.
    expect(choix([M], { ...stock, pilier: 3 }, M).raison).toBe('Il n’y a pas assez de piliers')
    expect(choix([M], { ...stock, pilier: 4 }, M).possible).toBe(true)
    // Une droite à l'étage 2 en demande deux, et la descente un : deux joints à 2, puis un à 1.
    expect(choix([M, M], { ...stock, pilier: 5 }, L).raison).toBe('Il ne reste plus de pilier')
    expect(choix([M, M], { ...stock, pilier: 6 }, L).possible).toBe(true)
  })

  it('refuse au milieu la rampe qui ferait passer la suite au-dessus du plafond', () => {
    expect(choix([M, M, M, N, N, N], stock, M, -1).raison).toBe('Pas plus de 3 étages')
  })

  it('dit la boucle ouverte tant qu’on n’est pas redescendu', () => {
    expect(bilan([M, M], cat, 40)).toMatchObject({ etat: 'ouvert', enHaut: true })
    expect(bilan(DEUX, cat, 40)).toEqual({ etat: 'ferme' })
  })

  it('finit tout seul depuis le deuxième étage', () => {
    const debut = [M, M, L]
    const suite = completer(debut, stock, cat, { largeur: 40 })
    expect(suite).not.toBeNull()
    expect(valider(circuit([...debut, ...suite!]), cat, stock, opt).problemes).toEqual([])
  })
})

describe('le guide et le plan à étages', () => {
  it('dit combien de piliers empiler', () => {
    const c = circuit(DEUX)
    expect(consigneAppui(c, cat, 0, stock)).toBe('Un pilier : le rail suivant ira dessus.')
    expect(consigneAppui(c, cat, 1, stock)).toBe('2 piliers l’un sur l’autre : le rail suivant ira dessus.')
  })

  it('dit l’étage des rails et des rampes', () => {
    const c = circuit(DEUX)
    expect(consigne(c, cat, 2)).toBe('Droite longue : au 2e étage.')
    expect(consigne(c, cat, 3)).toBe('Rampe de pont : elle descend d’un étage.')
    expect(consigne(c, cat, 4)).toBe('Rampe de pont : elle descend jusqu’au sol.')
  })

  it('donne une couleur à chaque étage', () => {
    expect(niveaux(circuit([M, L, M, L, M, L, N, N, N]), cat)).toEqual(['pente', 'haut', 'pente', 'haut2', 'pente', 'haut3', 'pente', 'pente', 'pente'])
    expect(new Set(Object.values(NIVEAUX).map((n) => n.couleur)).size).toBe(5)
  })

  it('peint les étages du plus bas au plus haut, avec un trait blanc par étage', () => {
    const c = circuit([M, L, M, L, M, L, N, N, N])
    expect(couches(c, cat)).toEqual([1, 2, 3, 4, 5, 6, 5, 3, 1])
    const peints = morceaux(c, cat, 40).filter((m) => m.quoi === 'voie' && m.niveau !== 'sol')
    const rangs = peints.map((m) => couches(c, cat)[m.rang!]!)
    expect(rangs).toEqual([...rangs].sort((a, b) => a - b))
    expect(peints.filter((m) => m.niveau !== 'pente').map((m) => filDuHaut(m).length)).toEqual([1, 2, 3])
  })

  it('garde sur le plan à imprimer le nombre de piliers de chaque pile', () => {
    const c = circuit(DEUX)
    const piliers = appuisPoses(c, cat, stock)
    const plan = planNumerote(c, cat, stock, 40, { portent: [], abris: [], passages: [], figures: [], piliers }, 0, { largeur: 180, hauteur: 100 })
    expect(plan.piliers.map((p) => p.etages)).toEqual([1, 2, 2, 1, 1, 2, 2, 1])
  })
})

describe('les étages dans « Chef de gare »', () => {
  it.each([[2, DEUX], [3, TROIS]] as const)('un circuit à %i étages se pilote, et le train monte tout en haut', (haut, elements) => {
    const c = circuit(elements)
    expect(refusDeJouer(c, cat)).toBeNull()
    const partie = creerPartie(niveauLibre(c, false, longueurTotale(c, cat)), cat)
    const points = [...partie.reseau.segments.values()].flatMap((s) => s.points)
    expect(Math.max(...points.map((p) => etage(p.z, cat)))).toBe(haut)
  })
})
