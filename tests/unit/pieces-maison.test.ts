import { catalogueAncien } from './anciennes'
import { describe, expect, it } from 'vitest'
import { completer, versGestes } from '../../src/domaine/atelier'
import { avancerPartiel, compter, tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { ouPoserLeTunnel, placerDecor } from '../../src/domaine/decor'
import { degagement, habilleur, virtuelle } from '../../src/domaine/equivalences'
import { consigne } from '../../src/domaine/montage'
import { depuisFragment, encoder, versFragment } from '../../src/domaine/partage'
import { catalogue, COFFRETS, COTES_BRIO, COTES_DEFAUT, indexer, MESURES_A_CONFIRMER, totalVoie, type Inventaire } from '../../src/domaine/pieces'
import { assainir } from '../../src/domaine/sauvegarde'
import { proposer, signature } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'
import { consignes } from '../../src/ia/comptage'

// Des rails de 216 et 144 mm : deux droites de 108 y font une longue, deux de 72 une courte.
const pieces = catalogueAncien(COTES_BRIO)
const cat = indexer(pieces)
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
const G: Element = { piece: 'courbe-grande', sens: 1 }
const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const M: Element = { piece: 'rampe', sens: 1 }
const N: Element = { piece: 'rampe', sens: -1 }
const COFFRET_50 = COFFRETS.find((c) => c.id === 'lillabo-50')!.contenu
const options = { graine: 1, essais: 1200, nombre: 6, largeur: 40 }
const opt = { tol: TOLERANCE_DEFAUT, largeur: 40 }

const NOUVELLES = [
  'droite-108',
  'droite-72',
  'droite-54-trous',
  'droite-54-tenons',
  'aiguillage-gauche',
  'aiguillage-droit',
  'plaque-tournante',
  'passage-a-niveau',
  'pont-arcs',
  'grand-pont',
]

describe('les pièces de la maison : catalogue', () => {
  it('connaît les pièces photographiées, sans doublon, et garde les identifiants d’avant', () => {
    for (const id of NOUVELLES) expect(cat.has(id), id).toBe(true)
    for (const id of ['droite-longue', 'droite-courte', 'courbe-grande', 'courbe-petite', 'rampe', 'pilier', 'tunnel', 'gare', 'arbre', 'clochette-brio']) {
      expect(cat.has(id), id).toBe(true)
    }
    expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length)
    expect(new Set(pieces.map((p) => p.nom)).size).toBe(pieces.length)
    // La droite de 14,4 cm et celle de 21,6 cm existaient : une seule de chaque, une seule rampe, deux courbes.
    expect(pieces.filter((p) => p.genre === 'droite' && !p.habit && p.longueur === 144)).toHaveLength(1)
    expect(pieces.filter((p) => p.genre === 'droite' && !p.habit && p.longueur === 216)).toHaveLength(1)
    expect(pieces.filter((p) => p.genre === 'rampe')).toHaveLength(1)
    expect(pieces.filter((p) => p.genre === 'courbe')).toHaveLength(2)
  })

  it('ne nomme aucun fabricant : « Rail à clochette »', () => {
    expect(cat.get('clochette-brio')?.nom).toBe('Rail à clochette')
    for (const p of pieces) expect(p.nom).not.toMatch(/brio|ikea|lillabo/i)
  })

  it('lit toutes les mesures relevées sur photo au même endroit, et les dit « à confirmer »', () => {
    const ids = Object.keys(MESURES_A_CONFIRMER)
    const pieces = catalogue(COTES_BRIO)
    const cat = indexer(pieces)
    expect(ids.length).toBeGreaterThanOrEqual(12)
    for (const id of ids) {
      expect(cat.get(id)?.longueur, id).toBe(MESURES_A_CONFIRMER[id])
      expect(cat.get(id)?.aConfirmer, id).toBe(true)
    }
    // Rien d'autre n'est marqué « à confirmer », et aucune pièce nouvelle n'échappe à la liste.
    expect(pieces.filter((p) => p.aConfirmer).map((p) => p.id).sort()).toEqual([...ids].sort())
    for (const id of [...NOUVELLES, 'clochette-brio', 'tunnel']) expect(ids, id).toContain(id)
  })

  it('une mesure corrigée à la règle dans ce tableau se retrouve dans le catalogue', () => {
    const avant = MESURES_A_CONFIRMER['droite-72']!
    try {
      MESURES_A_CONFIRMER['droite-72'] = 70
      expect(indexer(catalogue(COTES_BRIO)).get('droite-72')?.longueur).toBe(70)
    } finally {
      MESURES_A_CONFIRMER['droite-72'] = avant
    }
  })

  it('compte comme rails les pièces que le train traverse, pas la plaque tournante, le grand pont ni le tunnel', () => {
    const inv: Inventaire = { 'droite-72': 2, 'passage-a-niveau': 1, 'clochette-brio': 1, 'plaque-tournante': 1, 'grand-pont': 1, tunnel: 1 }
    expect(totalVoie(inv, cat)).toBe(4)
  })

  it('décrit chaque pièce nouvelle pour le comptage par photo, sans nom de fabricant dans sa description', () => {
    const texte = consignes(pieces)
    for (const id of [...NOUVELLES, 'clochette-brio']) {
      const ligne = texte.split('\n').find((l) => l.startsWith(`- ${id} — `))
      expect(ligne, id).toBeDefined()
      // Une vraie description, pas le nom répété.
      expect(ligne!.length, id).toBeGreaterThan(`- ${id} — ${cat.get(id)!.nom} : ${cat.get(id)!.nom}`.length + 20)
    }
    expect(texte.split('\n').find((l) => l.startsWith('- clochette-brio'))).not.toMatch(/brio (?!—)|marque/i)
    // Une mesure relevée sur photo n'est pas donnée pour exacte.
    expect(texte.split('\n').find((l) => l.startsWith('- droite-72'))).toContain('environ 72 mm')
    expect(texte).not.toContain('(aiguillage,')
  })
})

describe('les pièces de la maison : la géométrie', () => {
  it('une pièce traversée tout droit avance de sa longueur, sans tourner ni monter', () => {
    for (const id of ['droite-108', 'droite-72', 'droite-54-trous', 'droite-54-tenons', 'aiguillage-gauche', 'aiguillage-droit', 'passage-a-niveau', 'clochette-brio', 'pont-arcs', 'grand-pont']) {
      const { fin } = tracer(circuit([{ piece: id }]), indexer(catalogue(COTES_BRIO)))
      expect(fin.x, id).toBeCloseTo(MESURES_A_CONFIRMER[id]!, 6)
      expect([fin.y, fin.z, fin.cap], id).toEqual([0, 0, 0])
    }
  })

  it('un ovale dont un côté est fait d’un passage à niveau et de deux très petites droites se referme', () => {
    const cote = [{ piece: 'passage-a-niveau' }, { piece: 'droite-72' }, { piece: 'clochette-brio' }]
    const ovale = circuit([G, G, G, G, ...cote, G, G, G, G, C, C])
    const inv = { 'courbe-grande': 8, 'droite-courte': 2, 'passage-a-niveau': 1, 'droite-72': 1, 'clochette-brio': 1 }
    expect(valider(ovale, cat, inv, opt).problemes).toEqual([])
    expect(consigne(ovale, cat, 4)).toBe('Passage à niveau : tout droit.')
  })
})

describe('les pièces de la maison avec des rails Ikea (droite courte de 146 mm)', () => {
  const ikea = indexer(catalogueAncien(COTES_DEFAUT))
  const habiller = (elements: Element[], inv: Inventaire) => habilleur(inv, ikea)(elements)

  it('le passage à niveau et deux très petites droites y remplacent encore une droite courte, et la boucle se referme', () => {
    const boucle = [G, G, G, G, C, C, G, G, G, G, C, C]
    const e = habiller(boucle, { 'courbe-grande': 8, 'droite-courte': 2, 'passage-a-niveau': 1, 'droite-72': 2 })!
    expect(compter(circuit(e))).toEqual({ 'courbe-grande': 8, 'droite-courte': 2, 'passage-a-niveau': 1, 'droite-72': 2 })
    expect(valider(circuit(e), ikea, {}, opt).problemes.filter((p) => p.code === 'ouvert')).toEqual([])
    // Et l'atelier les ramène aux droites de sa palette.
    expect(versGestes(e, ikea).filter((x) => x.piece === 'droite-courte')).toHaveLength(4)
  })

  it('deux droites de 10,8 cm n’y font pas une droite longue de 20,5 cm', () => {
    expect(habiller([G, G, G, G, L, G, G, G, G, L], { 'courbe-grande': 8, 'droite-longue': 1, 'droite-108': 2 })).toBeNull()
  })

  it('les idées de circuits emploient le passage à niveau', () => {
    const inv = { ...COFFRET_50, 'passage-a-niveau': 1, 'clochette-brio': 1, 'droite-72': 1 }
    const idees = proposer(inv, ikea, options)
    expect(idees.some((p) => compter(p.circuit)['passage-a-niveau'])).toBe(true)
    for (const p of idees) expect(valider(p.circuit, ikea, inv, opt).ok, p.etiquette).toBe(true)
  })
})

describe('les pièces de la maison : l’habillage des circuits', () => {
  const habiller = (elements: Element[], inv: Inventaire) => habilleur(inv, cat)(elements)
  const ovale = [G, G, G, G, C, C, G, G, G, G, C, C]
  const base = { 'courbe-grande': 8, 'droite-courte': 4 }
  const lettres = (els: Element[] | null) => (els ? encoder(circuit(els)) : null)

  it('sans pièce nouvelle dans la caisse, ne change rien', () => {
    expect(habiller(ovale, base)).toEqual(ovale)
  })

  it('pose le passage à niveau à la place d’une droite de même longueur, une seule fois', () => {
    const habille = habiller(ovale, { ...base, 'passage-a-niveau': 1 })!
    expect(compter(circuit(habille))).toEqual({ 'courbe-grande': 8, 'droite-courte': 3, 'passage-a-niveau': 1 })
    expect(valider(circuit(habille), cat, { ...base, 'passage-a-niveau': 1 }, opt).ok).toBe(true)
  })

  it('le rail à clochette prend avec lui une très petite droite : à deux, ils valent une droite courte', () => {
    const inv = { ...base, 'clochette-brio': 1, 'droite-72': 1 }
    const habille = habiller(ovale, inv)!
    expect(compter(circuit(habille))).toEqual({ 'courbe-grande': 8, 'droite-courte': 3, 'clochette-brio': 1, 'droite-72': 1 })
    expect(valider(circuit(habille), cat, inv, opt).ok).toBe(true)
    // Sans très petite droite pour l'accompagner, la clochette reste dans la caisse : le circuit ne se refermerait pas.
    expect(habiller(ovale, { ...base, 'clochette-brio': 1 })).toEqual(ovale)
  })

  it('remplace les droites qui manquent par des petites : deux de 7,2 cm pour une courte, deux de 10,8 cm pour une longue', () => {
    const inv = { 'courbe-grande': 8, 'droite-courte': 2, 'droite-72': 4 }
    const habille = habiller(ovale, inv)!
    expect(compter(circuit(habille))).toEqual({ 'courbe-grande': 8, 'droite-courte': 2, 'droite-72': 4 })
    expect(valider(circuit(habille), cat, inv, opt).ok).toBe(true)
    const long = [G, G, G, G, L, G, G, G, G, L]
    const inv2 = { 'courbe-grande': 8, 'droite-longue': 1, 'droite-108': 2 }
    expect(lettres(habiller(long, inv2))).toBe('GGGGLGGGGUU')
    expect(valider(circuit(habiller(long, inv2)!), cat, inv2, opt).ok).toBe(true)
  })

  it('rend null quand la caisse ne suffit pas, même avec les petites', () => {
    expect(habiller(ovale, { 'courbe-grande': 8, 'droite-courte': 2, 'droite-72': 3 })).toBeNull()
  })

  it('les deux mini-droites (deux trous, deux tenons) ne vont jamais l’une sans l’autre, et se suivent', () => {
    const long = [G, G, G, G, L, G, G, G, G, L]
    const inv = { 'courbe-grande': 8, 'droite-longue': 1, 'droite-108': 1, 'droite-54-trous': 1, 'droite-54-tenons': 1 }
    const habille = habiller(long, inv)!
    const noms = habille.map((e) => e.piece)
    expect(noms.indexOf('droite-54-tenons')).toBe(noms.indexOf('droite-54-trous') + 1)
    expect(valider(circuit(habille), cat, inv, opt).ok).toBe(true)
    // Une seule des deux : la boucle ne s'emboîterait pas, on ne s'en sert pas.
    expect(habiller(long, { 'courbe-grande': 8, 'droite-longue': 1, 'droite-108': 1, 'droite-54-trous': 2 })).toBeNull()
  })

  it('ne pose rien de nouveau en haut du pont ni contre une rampe', () => {
    // Un huit à pont : la droite entre les deux rampes reste une vraie droite longue.
    const D: Element = { piece: 'courbe-grande', sens: -1 }
    const boucle = (c: Element) => [c, c, C, c, c, C, c, c]
    const huit = [M, L, N, ...boucle(D), L, L, L, ...boucle(G)]
    const inv = { 'courbe-grande': 16, 'droite-longue': 4, 'droite-courte': 4, rampe: 2, pilier: 2, 'passage-a-niveau': 1, 'pont-arcs': 1, 'droite-108': 4 }
    const habille = habiller(huit, inv)!
    expect(habille.slice(0, 3)).toEqual([M, L, N])
    expect(habille.map((e) => e.piece)).toContain('passage-a-niveau')
    expect(valider(circuit(habille), cat, inv, opt).ok).toBe(true)
    // Sans vraie droite longue pour le haut du pont, on renonce : pas de joint en l'air sans pilier.
    expect(habiller([M, L, N, ...boucle(D), L, L, L, ...boucle(G)], { ...inv, 'droite-longue': 0, 'droite-108': 8 })).toBeNull()
  })

  it('un passage à niveau ou un aiguillage ne se pose que là où rien d’autre ne passe à côté', () => {
    // Les deux lignes droites d'un ovale : 36 cm d'écart, la place y est.
    expect(degagement(ovale, cat, 40)(4)).toBe(true)
    expect(degagement(ovale, cat, 40)(11)).toBe(true)
    // Sous un pont, non : le huit croise sa propre voie.
    const D: Element = { piece: 'courbe-grande', sens: -1 }
    const boucle = (c: Element) => [c, c, C, c, c, C, c, c]
    const huit = [M, L, N, ...boucle(D), L, L, L, ...boucle(G)]
    const sous = degagement(huit, cat, 40)
    expect(sous(12)).toBe(false)
    expect(sous(5)).toBe(true)
    // L'habillage suit cet avis : là où ce n'est pas dégagé, ni passage à niveau par plaisir, ni aiguillage par besoin.
    const inv = { 'courbe-grande': 8, 'droite-courte': 4, 'passage-a-niveau': 1 }
    expect(habilleur(inv, cat)(ovale, () => false)).toEqual(ovale)
    expect(habilleur({ 'courbe-grande': 8, 'droite-courte': 3, 'aiguillage-gauche': 1 }, cat)(ovale, () => false)).toBeNull()
    expect(habilleur({ 'courbe-grande': 8, 'droite-courte': 3, 'aiguillage-gauche': 1 }, cat)(ovale)).not.toBeNull()
  })

  it('la caisse vue par la fabrique de formes compte les droites qu’on peut composer', () => {
    const v = virtuelle({ 'droite-courte': 2, 'droite-longue': 1, 'droite-72': 5, 'droite-108': 2, 'passage-a-niveau': 1, 'droite-54-trous': 1, 'droite-54-tenons': 3, 'grand-pont': 1, 'plaque-tournante': 1 }, cat)
    // 2 vraies + 1 passage à niveau + 2 paires de 7,2 cm.
    expect(v['droite-courte']).toBe(5)
    // 1 vraie + (2 de 10,8 cm et une paire de mini-droites) / 2.
    expect(v['droite-longue']).toBe(2)
  })

  it('avec des mesures de rails qui ne tombent plus juste, les pièces nouvelles restent dans la caisse', () => {
    const cat205 = indexer(catalogueAncien({ ...COTES_BRIO, droiteLongue: 205, droiteCourte: 132 }))
    const inv = { ...base, 'passage-a-niveau': 1, 'droite-72': 2 }
    expect(habilleur(inv, cat205)(ovale)).toEqual(ovale)
    expect(virtuelle(inv, cat205)['droite-courte']).toBe(4)
  })
})

describe('les pièces de la maison : les idées de circuits', () => {
  const maison: Inventaire = {
    ...COFFRET_50,
    'droite-108': 2,
    'droite-72': 3,
    'droite-54-trous': 1,
    'droite-54-tenons': 1,
    'aiguillage-gauche': 1,
    'aiguillage-droit': 1,
    'plaque-tournante': 1,
    'passage-a-niveau': 1,
    'clochette-brio': 1,
    'pont-arcs': 1,
    'grand-pont': 1,
    tunnel: 1,
  }

  it('toutes les idées se referment, tiennent dans la caisse, et certaines emploient les pièces nouvelles', () => {
    const employees = new Set<string>()
    let total = 0
    for (let graine = 1; graine <= 5; graine++) {
      const lot = proposer(maison, cat, { ...options, graine })
      expect(lot.length).toBe(6)
      for (const p of lot) {
        total++
        const v = valider(p.circuit, cat, maison, opt)
        expect(v.problemes, `${p.etiquette} (graine ${graine})`).toEqual([])
        expect(tracer(p.circuit, cat).ecart.distance).toBeLessThanOrEqual(TOLERANCE_DEFAUT.distance + 1e-6)
        expect(p.rails).toBe(p.circuit.elements.length)
        expect(p.circuit.id).toBe(signature(p.circuit))
        expect(p.circuit.id).not.toContain('?')
        for (const e of p.circuit.elements) employees.add(e.piece)
        // Aucune pièce qui dépasse du rail n'est posée contre une autre voie ni sous le pont.
        const libre = degagement(p.circuit.elements, cat, 40)
        p.circuit.elements.forEach((e, i) => {
          if (cat.get(e.piece)?.habit) expect(libre(i), `${p.etiquette} (graine ${graine}), pièce ${i}`).toBe(true)
        })
        // Ni la plaque tournante ni le grand pont : leur mesure ne tombe sur aucune longueur de droite.
        expect(p.circuit.elements.some((e) => e.piece === 'plaque-tournante' || e.piece === 'grand-pont')).toBe(false)
      }
    }
    expect(total).toBe(30)
    for (const id of ['passage-a-niveau', 'pont-arcs', 'clochette-brio', 'aiguillage-gauche', 'aiguillage-droit']) expect(employees, id).toContain(id)
  })

  it('une caisse sans une seule droite courte ni longue trouve quand même des circuits à côtés droits', () => {
    const inv: Inventaire = { 'courbe-grande': 8, 'droite-72': 4, 'droite-108': 4 }
    const lot = proposer(inv, cat, options)
    expect(lot.some((p) => p.circuit.elements.some((e) => e.piece === 'droite-72' || e.piece === 'droite-108'))).toBe(true)
    for (const p of lot) expect(valider(p.circuit, cat, inv, opt).problemes).toEqual([])
  })

  it('sans pièce nouvelle, les idées sont exactement celles d’avant', () => {
    const avant = proposer(COFFRET_50, cat, options).map((p) => p.circuit.id)
    expect(avant.every((id) => /^[GDgdLCMN]+$/.test(id))).toBe(true)
    // La plaque tournante, le grand pont et le tunnel ne changent rien à la recherche.
    expect(proposer({ ...COFFRET_50, 'plaque-tournante': 1, 'grand-pont': 1, tunnel: 2 }, cat, options).map((p) => p.circuit.id)).toEqual(avant)
  })

  it('un circuit avec des pièces nouvelles se partage par lien et se relit à l’identique', () => {
    const lot = proposer(maison, cat, options)
    const avec = lot.find((p) => p.circuit.elements.some((e) => e.piece === 'passage-a-niveau'))!
    const relu = depuisFragment(versFragment(avec.circuit))!
    expect(relu.elements).toEqual(avec.circuit.elements.map((e) => (e.sens === undefined ? { piece: e.piece } : { piece: e.piece, sens: e.sens })))
  })

  it('un circuit en miroir échange l’aiguillage à gauche et l’aiguillage à droite : même signature', () => {
    const D: Element = { piece: 'courbe-grande', sens: -1 }
    const a = circuit([G, G, G, G, { piece: 'aiguillage-gauche' }, C, G, G, G, G, C, C])
    const b = circuit([D, D, D, D, { piece: 'aiguillage-droit' }, C, D, D, D, D, C, C])
    expect(signature(a)).toBe(signature(b))
  })

  it('la mémoire des circuits déjà montrés garde ceux qui ont des pièces nouvelles', () => {
    const lot = proposer(maison, cat, options)
    const cles = lot.map((p) => p.circuit.id)
    expect(cles.some((c) => /[^GDgdLCMN]/.test(c))).toBe(true)
    expect(assainir({ dejaVus: cles }).dejaVus).toEqual(cles)
    expect(assainir({ dejaVus: ['GGGG?GGGG', 'GGGG<GGGG'] }).dejaVus).toEqual([])
    // Et ils ne reviennent pas au lot suivant.
    const suite = proposer(maison, cat, { ...options, graine: 2, dejaVus: cles })
    for (const p of suite) expect(cles).not.toContain(p.circuit.id)
  })
})

describe('les pièces de la maison : l’atelier et le décor', () => {
  it('« Modifier ce circuit » ramène les pièces nouvelles aux droites de la palette, à longueur égale', () => {
    const els: Element[] = [G, G, G, G, { piece: 'passage-a-niveau' }, { piece: 'droite-72' }, { piece: 'clochette-brio' }, G, G, G, G, { piece: 'droite-108' }, { piece: 'droite-54-trous' }, { piece: 'droite-54-tenons' }, { piece: 'droite-72' }]
    const gestes = versGestes(els, cat)
    expect(encoder(circuit(gestes))).toBe('GGGGCCGGGGCC')
    expect(tracer(circuit(gestes), cat).ecart.distance).toBeLessThan(1)
    // Une longueur qui ne tombe sur aucune droite de la palette : la pièce est écartée, comme avant.
    expect(encoder(circuit(versGestes([G, { piece: 'droite-72' }, G], cat)))).toBe('GG')
  })

  it('« Finir tout seul » ne se sert que des pièces de la palette', () => {
    const caisse = { 'courbe-grande': 8, 'droite-72': 6, 'droite-54-trous': 4, 'passage-a-niveau': 2, 'droite-courte': 2 }
    const suite = completer([G, G, C], caisse, cat, { largeur: 40 })
    expect(suite).not.toBeNull()
    for (const e of suite ?? []) expect(['courbe-grande', 'courbe-petite', 'droite-longue', 'droite-courte', 'rampe']).toContain(e.piece)
  })

  it('le tunnel de la caisse se pose sur une droite au sol nue, jamais sur un passage à niveau', () => {
    const ovale = circuit([G, G, G, G, { piece: 'passage-a-niveau' }, G, G, G, G, C])
    const ou = ouPoserLeTunnel(ovale, cat)!
    const { poses } = tracer(ovale, cat)
    // Au milieu de la droite courte, la dernière pièce.
    const milieu = avancerPartiel(poses[9]!, C, cat, 0.5)
    expect([ou.x, ou.y]).toEqual([milieu.x, milieu.y])
    expect(ouPoserLeTunnel(circuit(Array<Element>(8).fill(G)), cat)).toBeNull()
    // Ni sur une droite plus courte que lui : le tunnel (environ 10 cm) déborderait sur les pièces voisines.
    const petit = circuit([G, G, G, G, { piece: 'droite-72' }, { piece: 'clochette-brio' }, G, G, G, G, { piece: 'passage-a-niveau' }])
    expect(ouPoserLeTunnel(petit, cat)).toBeNull()
    // Le pays en relief suit la même règle : son tunnel et sa gare évitent le passage à niveau.
    const tunnel = placerDecor(ovale, cat, 40).find((d) => d.genre === 'tunnel')!
    expect([tunnel.x, tunnel.y]).toEqual([ou.x, ou.y])
  })
})
