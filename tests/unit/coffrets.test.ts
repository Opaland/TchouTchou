import { catalogueAncien } from './anciennes'
import { describe, expect, it } from 'vitest'
import { bilan, completer } from '../../src/domaine/atelier'
import { tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { C, D, DESCEND, g, G, L, MONTE } from '../../src/domaine/formes'
import { catalogue, COFFRETS, COTES_BRIO, COTES_DEFAUT, dansLOrdre, indexer, totalVoie, type Inventaire } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { CAISSE_50 } from './caisses'
import { compterPas, consigne, consigneAppui } from '../../src/domaine/montage'
import { contient, demandables } from '../../src/domaine/demande'
import { appuisPoses, appuisRequis, aSortir, direAppuis, manquantes, supports, TOLERANCE_DEFAUT, tunnelsPoses, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const opt = { tol: TOLERANCE_DEFAUT, largeur: COTES_DEFAUT.largeur }
const fois = (e: Element, n: number) => Array<Element>(n).fill(e)
const circuit = (elements: Element[]): Circuit => ({ id: 'essai', nom: 'essai', elements })

/** Le circuit imprimé sur la boîte du train de base : un huit, le pont posé sur le tunnel. */
const HUIT_DE_LA_BOITE = circuit([L, L, ...fois(G, 6), MONTE, DESCEND, ...fois(D, 6)])
const BASE = COFFRETS.find((c) => c.id === 'lillabo-20')!.contenu

describe('le coffret de 20 pièces', () => {
  it('contient ce que montre la boîte : douze courbes, deux droites, deux rampes, un tunnel qui porte le pont', () => {
    expect(BASE).toMatchObject({ 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 })
    expect(BASE['pilier'] ?? 0).toBe(0)
    expect(BASE['droite-courte'] ?? 0).toBe(0)
  })

  it('le huit de la boîte se referme avec les cotes de départ', () => {
    const { ecart } = tracer(HUIT_DE_LA_BOITE, cat)
    expect(ecart.distance).toBeLessThan(1)
    expect(ecart.angle).toBeLessThan(0.1)
  })

  it('le huit de la boîte est un circuit valable avec le coffret', () => {
    expect(valider(HUIT_DE_LA_BOITE, cat, BASE, opt)).toEqual({ ok: true, problemes: [] })
  })

  it('le solveur propose le huit de la boîte, « Le papillon », à qui n’a que ce coffret', () => {
    const familles = new Set<string>()
    for (let graine = 1; graine <= 3; graine++) {
      for (const p of proposer(BASE, cat, { graine, essais: 2500, nombre: 6, largeur: 40 })) familles.add(p.famille)
    }
    expect([...familles]).toContain('papillon')
  })
})

describe('le tunnel qui porte le pont', () => {
  it('un pilier plein ne peut pas se poser sur la voie : le huit de la boîte demande le tunnel', () => {
    const sansTunnel: Inventaire = { ...BASE, tunnel: 0, pilier: 3 }
    expect(manquantes(HUIT_DE_LA_BOITE, cat, sansTunnel)).toEqual({ tunnel: 1 })
    expect(valider(HUIT_DE_LA_BOITE, cat, sansTunnel, opt).ok).toBe(false)
  })

  it('sait quel appui enjambe une voie', () => {
    expect(supports(HUIT_DE_LA_BOITE, cat, 40).map((s) => s.genre)).toEqual(['tunnel'])
  })

  it('un tunnel en trop sert de pilier ordinaire', () => {
    // Un pont droit au-dessus de rien : la jonction du haut veut un appui, peu importe lequel.
    const ovale = circuit([MONTE, DESCEND, ...fois(G, 4), L, L, ...fois(G, 4)])
    expect(supports(ovale, cat, 40).map((s) => s.genre)).toEqual(['pilier'])
    expect(manquantes(ovale, cat, { 'courbe-grande': 8, 'droite-longue': 2, rampe: 2, tunnel: 1 })).toEqual({})
    expect(manquantes(ovale, cat, { 'courbe-grande': 8, 'droite-longue': 2, rampe: 2 })).toEqual({ pilier: 1 })
  })

  it('une voie qui passe sous le bord de l’appui, à 3 cm de son milieu, gêne : aucun tunnel ne tient là', () => {
    // Le même huit, allongé : le sommet du pont tombe 28 mm à côté de l'axe de la voie du dessous
    // (trois droites courtes d'un côté, deux longues de l'autre : 438 − 410).
    const decale = circuit([L, L, G, G, C, C, C, ...fois(G, 4), L, L, MONTE, DESCEND, C, C, C, ...fois(D, 4), L, L, D, D])
    expect(tracer(decale, cat).ecart.distance).toBeLessThan(1)
    expect(supports(decale, cat, 40).map((s) => s.genre)).toEqual(['gene'])
    // Tunnels et piliers à volonté n'y changent rien : ce n'est pas un manque, c'est une gêne.
    const riche: Inventaire = { 'courbe-grande': 12, 'droite-longue': 6, 'droite-courte': 6, rampe: 2, tunnel: 3, pilier: 3 }
    expect(manquantes(decale, cat, riche)).toEqual({})
    expect(valider(decale, cat, riche, opt).problemes.map((p) => p.code)).toEqual(['pilier-gene'])
  })

  it('une voie qui passe de biais sous l’appui gêne aussi, même bien au milieu', () => {
    // Un bout de voie, pas un circuit : huit droites, un demi-tour, puis le pont qui revient
    // couper la première ligne à 22,5°. Le sommet tombe à 2 mm de son axe.
    const biais = circuit([...fois(L, 8), ...fois(G, 4), g, ...fois(L, 4), MONTE, DESCEND])
    const [appui] = supports(biais, cat, 40)
    expect(Math.abs(appui!.y)).toBeLessThan(12)
    expect(appui!.cap).toBeCloseTo(202.5)
    expect(supports(biais, cat, 40).map((s) => s.genre)).toEqual(['gene'])
  })
})

describe('ce que l’écran dit des appuis du pont', () => {
  const PONT_SIMPLE = circuit([MONTE, L, DESCEND, ...fois(G, 4), L, L, L, ...fois(G, 4)])

  it('le huit de la boîte tient sur « 1 tunnel », pas sur un pilier', () => {
    expect(direAppuis(HUIT_DE_LA_BOITE, cat)).toBe('1 tunnel')
  })

  it('un pont que rien ne croise tient sur des piliers', () => {
    expect(direAppuis(PONT_SIMPLE, cat)).toBe('2 piliers')
    expect(direAppuis(circuit(fois(G, 8)), cat)).toBe('')
  })

  const etape = (c: Circuit, sens: number) => c.elements.findIndex((e) => e.piece === 'rampe' && (e.sens ?? 1) === sens)

  it('le guide donne à l’appui son étape, juste avant la pièce qui va s’y poser', () => {
    const monte = etape(HUIT_DE_LA_BOITE, 1)
    expect(consigneAppui(HUIT_DE_LA_BOITE, cat, monte, BASE)).toBe('Le tunnel : pose-le sur la voie. Le pont ira dessus.')
    expect(consigne(HUIT_DE_LA_BOITE, cat, monte)).toBe('Rampe de pont : elle monte.')
    expect(consigne(HUIT_DE_LA_BOITE, cat, etape(HUIT_DE_LA_BOITE, -1))).toBe('Rampe de pont : elle descend jusqu’au sol.')
    const piliers: Inventaire = { ...BASE, pilier: 2 }
    expect(consigneAppui(PONT_SIMPLE, cat, 0, piliers)).toBe('Un pilier : le rail suivant ira dessus.')
    expect(consigne(PONT_SIMPLE, cat, 1)).toBe('Droite longue : en haut.')
    expect(consigneAppui(PONT_SIMPLE, cat, 2, piliers)).toBe('')
  })

  it('le compteur du guide compte les appuis : autant d’étapes que de pièces à sortir', () => {
    const piliers: Inventaire = { ...BASE, pilier: 2 }
    const total = PONT_SIMPLE.elements.length + 2
    expect(compterPas(PONT_SIMPLE, cat, piliers, 0)).toEqual({ numero: 1, total })
    // Le pilier posé, la rampe est la deuxième pièce.
    expect(compterPas(PONT_SIMPLE, cat, piliers, 0, true)).toEqual({ numero: 2, total })
    expect(compterPas(PONT_SIMPLE, cat, piliers, 1)).toEqual({ numero: 3, total })
    expect(compterPas(PONT_SIMPLE, cat, piliers, 2)).toEqual({ numero: 5, total })
    // « Appui posé » sur un rail qui n'en a pas ne compte rien.
    expect(compterPas(PONT_SIMPLE, cat, piliers, 2, true)).toEqual({ numero: 5, total })
  })

  it('sans pilier dans la caisse, le guide ne réclame pas un pilier : le tunnel en tient lieu', () => {
    // Un circuit que le coffret de vingt pièces propose dès la première série.
    const pont = circuit([L, L, ...fois(G, 4), MONTE, DESCEND, ...fois(G, 4)])
    expect(appuisPoses(pont, cat, BASE).map((a) => a.par)).toEqual(['tunnel'])
    expect(consigneAppui(pont, cat, etape(pont, 1), BASE)).toBe('Le tunnel : le rail suivant ira dessus.')
    for (let i = 0; i < pont.elements.length; i++) expect(consigneAppui(pont, cat, i, BASE)).not.toContain('pilier')
  })

  it('ce que la liste compte et ce que le plan dessine sont la même répartition', () => {
    for (const inv of [{}, BASE, { ...BASE, pilier: 1 }, { ...BASE, pilier: 1, tunnel: 3 }, { ...BASE, pilier: 2 }] as Inventaire[]) {
      for (const c of [HUIT_DE_LA_BOITE, PONT_SIMPLE]) {
        const dessines: Inventaire = {}
        for (const { par } of appuisPoses(c, cat, inv)) dessines[par] = (dessines[par] ?? 0) + 1
        expect(dessines).toEqual(appuisRequis(c, cat, inv))
      }
    }
    expect(appuisRequis(PONT_SIMPLE, cat, { pilier: 1, tunnel: 1 })).toEqual({ pilier: 1, tunnel: 1 })
    // Les piliers de la caisse suffisent : on ne prend pas le tunnel.
    expect(appuisRequis(PONT_SIMPLE, cat, { pilier: 2, tunnel: 1 })).toEqual({ pilier: 2 })
  })
})

describe('l’atelier devant un pont qui enjambe une voie', () => {
  it('sans tunnel dans la caisse, il dit où il en faut un au lieu de déclarer la boucle fermée', () => {
    expect(bilan(HUIT_DE_LA_BOITE.elements, cat, 40, undefined, 1)).toEqual({ etat: 'ferme' })
    const { x, y } = supports(HUIT_DE_LA_BOITE, cat, 40)[0]!
    expect(bilan(HUIT_DE_LA_BOITE.elements, cat, 40, undefined, 0)).toEqual({ etat: 'tunnel', ou: { x, y } })
  })
})

describe('un tunnel ne sert qu’une fois', () => {
  it('celui qui porte le pont n’est pas aussi posé sur une droite', () => {
    expect(aSortir(HUIT_DE_LA_BOITE, cat, BASE)['tunnel']).toBe(1)
    expect(tunnelsPoses(HUIT_DE_LA_BOITE, cat, BASE)).toBe(0)
    expect(contient(HUIT_DE_LA_BOITE, cat, 'tunnel', 1)).toBe(1)
  })

  it('deux tunnels demandés : l’un sous le pont, l’autre sur une droite', () => {
    const inv = { ...CAISSE_50, tunnel: 2 }
    const croises = [1, 2, 3, 4]
      .flatMap((graine) => proposer(inv, cat, { graine, essais: 2500, nombre: 6, largeur: 40, voulu: { tunnel: 2 } }))
      .filter((p) => supports(p.circuit, cat, 40).some((s) => s.genre === 'tunnel'))
    expect(croises.length).toBeGreaterThan(0)
    for (const { circuit: c, etiquette, restantes } of croises) {
      expect(aSortir(c, cat, inv, 2)['tunnel'], etiquette).toBe(2)
      expect(tunnelsPoses(c, cat, inv, 2), etiquette).toBe(1)
      expect(restantes['tunnel'] ?? 0, etiquette).toBe(0)
      expect(contient(c, cat, 'tunnel', 2), etiquette).toBe(2)
    }
  })
})

describe('« Finir tout seul » et « Je veux… » avec de vrais rails', () => {
  it('sans le tunnel qu’il faut sous le pont, « Finir tout seul » renonce au lieu d’ajouter des pièces', () => {
    const debut = HUIT_DE_LA_BOITE.elements.slice(0, 10)
    const inv: Inventaire = { ...BASE, pilier: 2, tunnel: 0 }
    expect(completer(debut, inv, cat, { largeur: 40 })).toBeNull()
    expect(completer(debut, BASE, cat, { largeur: 40 })).toHaveLength(6)
  })

  it('« Je veux… » ne propose pas une droite qu’aucun circuit n’emploie avec ces cotes', () => {
    const inv: Inventaire = { ...CAISSE_50, 'droite-108': 2, 'droite-54-trous': 2, 'droite-54-tenons': 2, 'droite-72': 2, 'passage-a-niveau': 1 }
    const sortes = demandables(inv, indexer(catalogueAncien(COTES_DEFAUT)))
    for (const id of ['droite-108', 'droite-54-trous', 'droite-54-tenons']) expect(sortes).not.toContain(id)
    for (const id of ['droite-longue', 'droite-courte', 'droite-72', 'passage-a-niveau']) expect(sortes).toContain(id)
    // Avec des rails Brio, elles servent toutes.
    expect(demandables(inv, indexer(catalogueAncien(COTES_BRIO)))).toEqual(expect.arrayContaining(['droite-108', 'droite-54-trous', 'droite-54-tenons']))
  })
})

describe('les cas serrés du tunnel', () => {
  const genres = (e: Element[]) => supports(circuit(e), cat, 40).map((s) => s.genre)
  const GRAND = circuit([L, C, C, L, G, G, C, G, G, C, G, G, MONTE, C, C, DESCEND, D, D, C, D, D, C, D, D])

  it('à 14 mm du milieu de la voie, l’appui gêne : la joue serait sur le rail', () => {
    expect(genres([...fois(L, 8), G, G, L, C, G, G, G, g, L, C, C, MONTE, DESCEND])).toEqual(['gene'])
  })

  it('à 45°, la voie du dessous passe trop en biais ; à 67,5°, elle passe', () => {
    expect(genres([...fois(L, 8), ...fois(G, 5), MONTE, C, C, DESCEND])).toEqual(['pilier', 'pilier', 'gene'])
    expect(genres([...fois(L, 8), G, G, C, C, G, G, G, g, L, L, MONTE, DESCEND])).toEqual(['tunnel'])
  })

  it('au-dessus d’une rampe, rien ne porte : le tunnel ne tient que sur une voie posée au sol', () => {
    expect(genres([MONTE, ...fois(G, 6), L, L]).at(-1)).toBe('gene')
  })

  it('un seul tunnel ne sert pas à deux endroits : il va au croisement, des piliers font le reste', () => {
    expect(appuisRequis(GRAND, cat, { tunnel: 1 })).toEqual({ tunnel: 1, pilier: 2 })
    expect(consigneAppui(GRAND, cat, 13, { tunnel: 1 })).toBe('Le tunnel : pose-le sur la voie. Le pont ira dessus.')
  })

  it('les appuis se disent d’après la caisse', () => {
    expect(direAppuis(circuit([MONTE, DESCEND, ...fois(G, 4), L, L, ...fois(G, 4)]), cat, { tunnel: 1 })).toBe('1 tunnel')
  })
})

describe('le contenu des coffrets, tel que relevé dans docs/COFFRETS.md', () => {
  it.each([
    ['lillabo-20', { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 }],
    ['lillabo-45', { 'courbe-grande': 12, 'droite-longue': 4, rampe: 2, tunnel: 1, gare: 1, arbre: 6 }],
    ['lillabo-50', {
      'droite-240': 5, 'droite-longue': 5, 'droite-courte': 5, 'droite-108': 5,
      'droite-72': 2, 'droite-54-trous': 2, 'droite-54-tenons': 2,
      'courbe-grande': 10, 'courbe-petite': 10, 'aiguillage-y': 2, 'aiguillage-y-boutons': 2,
    }],
    ['lillabo-10', { 'courbe-grande': 4, 'droite-longue': 2, 'droite-courte': 2, 'aiguillage-y': 1, 'aiguillage-y-boutons': 1 }],
    ['lillabo-pont', { rampe: 2, 'droite-longue': 1, pilier: 2 }],
  ])('%s', (id, contenu) => {
    expect(COFFRETS.find((c) => c.id === id)!.contenu).toEqual(contenu)
  })

  // Ces deux boîtes ne contiennent que des rails : le nombre écrit dessus doit être celui que la caisse reçoit.
  it.each([['lillabo-50', 50], ['lillabo-10', 10]])('%s met %i rails dans la caisse', (id, nombre) => {
    expect(totalVoie(COFFRETS.find((c) => c.id === id)!.contenu, cat)).toBe(nombre)
  })
})

it('les pièces à sortir suivent l’ordre de « Mes rails », et une pièce inconnue vient à la fin', () => {
  expect(dansLOrdre({ inconnue: 1, tunnel: 1, 'courbe-petite': 2, rampe: 2, 'droite-courte': 1, 'droite-240': 3 }).map(([id]) => id)).toEqual(['droite-240', 'droite-courte', 'courbe-petite', 'rampe', 'tunnel', 'inconnue'])
})
