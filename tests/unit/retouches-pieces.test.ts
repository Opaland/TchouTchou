import { catalogueAncien } from './anciennes'
import { describe, expect, it } from 'vitest'
import { aPiecesRefaites, droitesManquantes, versGestes } from '../../src/domaine/atelier'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { consigne } from '../../src/domaine/montage'
import { catalogue, COTES_DEFAUT, indexer, longueurAffichee, RANGEMENT } from '../../src/domaine/pieces'
import { assainir } from '../../src/domaine/sauvegarde'
import { aSortir, restantes } from '../../src/domaine/validation'
import { BOIS, contraste, ENCRE, FEUTRE, BITUME, HABITS, TUNNEL } from '../../src/vues/couleurs'
import { brancheAiguillage } from '../../src/vues/formes'
import { typo } from '../../src/vues/typo'

/** Les retouches du lot « Les pièces de la maison », après les revues. */

const pieces = catalogue(COTES_DEFAUT)
const cat = indexer(pieces)
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
const G: Element = { piece: 'courbe-grande', sens: 1 }
const C: Element = { piece: 'droite-courte' }
const longueur = (id: string) => longueurAffichee(cat.get(id)!)

describe('les longueurs de « Mes rails »', () => {
  it('une mesure relevée sur photo se donne au centimètre, avec « environ »', () => {
    expect(longueur('droite-108')).toBe('environ 10 cm')
    expect(longueur('droite-72')).toBe('environ 5 cm')
    expect(longueur('droite-54-trous')).toBe('environ 5 cm')
    expect(longueur('plaque-tournante')).toBe('environ 15 cm')
    expect(longueur('grand-pont')).toBe('environ 24 cm')
  })

  it('aiguillage et petit pont annoncent le même nombre, à un centimètre de la droite courte', () => {
    // 146 mm pour la droite Ikea, 144 relevés sur photo pour les autres : l'arrondi les sépare, « environ » le dit.
    expect(longueur('droite-courte')).toBe('15 cm')
    for (const id of ['aiguillage-gauche', 'aiguillage-droit', 'pont-arcs']) expect(longueur(id), id).toBe('environ 14 cm')
    expect(longueur('passage-a-niveau')).toBe('environ 10 cm')
  })

  it('une longueur sûre reste comme avant, et une courbe ou un arbre n’en ont pas', () => {
    expect(longueur('droite-longue')).toBe('21 cm')
    for (const id of ['courbe-grande', 'rampe', 'pilier', 'gare', 'arbre']) expect(longueur(id), id).toBeNull()
  })

  it('aucune longueur n’a de chiffre après la virgule', () => {
    for (const p of pieces) expect(longueurAffichee(p) ?? '', p.id).not.toMatch(/,/)
  })

  it('« environ » ne reste jamais seul en fin de ligne', () => {
    expect(typo('environ 14 cm')).toBe('environ\u00a014\u00a0cm')
    expect(typo('Encore environ 3 pièces')).toBe('Encore environ\u00a03\u00a0pièces')
    // Sans nombre derrière, rien ne change.
    expect(typo('C’est environ pareil.')).toBe('C’est environ pareil.')
  })
})

describe('les noms des pièces', () => {
  it('les deux mini-droites se disent avec des mots de parent, sans « tenon », et gardent leurs identifiants', () => {
    expect(cat.get('droite-54-trous')?.nom).toBe('Mini-droite à deux creux')
    expect(cat.get('droite-54-tenons')?.nom).toBe('Mini-droite à deux boutons')
    for (const p of pieces) expect(p.nom, p.id).not.toMatch(/tenon|trous/i)
  })
})

describe('le rangement de « Mes rails »', () => {
  it('cinq rayons, dans cet ordre', () => {
    expect(RANGEMENT.map((r) => r.nom)).toEqual(['Droites', 'Courbes', 'Ponts et tunnel', 'Pièces spéciales', 'Décor'])
  })

  it('chaque pièce du catalogue est dans un rayon, et un seul', () => {
    const ranges = RANGEMENT.flatMap((r) => r.pieces)
    expect([...ranges].sort()).toEqual(pieces.map((p) => p.id).sort())
    expect(new Set(ranges).size).toBe(ranges.length)
  })

  it('la rampe et le pilier sont rangés avec les ponts et le tunnel', () => {
    const ponts = RANGEMENT.find((r) => r.nom === 'Ponts et tunnel')!.pieces
    expect(ponts).toEqual(['rampe', 'pilier', 'pont-arcs', 'grand-pont', 'tunnel'])
    expect(RANGEMENT.find((r) => r.nom === 'Droites')!.pieces.every((id) => cat.get(id)?.genre === 'droite' && !cat.get(id)?.habit)).toBe(true)
  })
})

describe('les couleurs du plan', () => {
  const SEUIL = 3

  it('le calcul de contraste est celui des règles d’accessibilité', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contraste('#ffffff', '#ffffff')).toBeCloseTo(1, 5)
    expect(contraste('#777777', '#ffffff')).toBeCloseTo(4.48, 1)
  })

  it('arcs des ponts, route du passage à niveau, clochette et tunnel : un liseré à 3 contre 1 sur le feutre et sur le bois', () => {
    expect(FEUTRE).toBe('#3f9a6f')
    for (const [habit, t] of Object.entries(HABITS)) {
      expect(contraste(t.lisere, FEUTRE), `${habit} sur le feutre`).toBeGreaterThanOrEqual(SEUIL)
      expect(contraste(t.lisere, BOIS), `${habit} sur le bois`).toBeGreaterThanOrEqual(SEUIL)
      // Et le liseré se détache de ce qu'il entoure.
      expect(contraste(t.lisere, t.fond), `${habit} : liseré et fond`).toBeGreaterThanOrEqual(SEUIL)
    }
    expect(Object.keys(HABITS).sort()).toEqual(['clochette', 'grand-pont', 'passage', 'plaque', 'pont-arcs', 'tunnel'])
    expect(HABITS.passage.lisere).toBe(ENCRE)
  })

  it('le tunnel n’a pas la couleur de la route du passage à niveau, ni celle d’une autre pièce', () => {
    expect(HABITS.tunnel.fond).toBe(TUNNEL)
    expect(HABITS.passage.fond).toBe(BITUME)
    const fonds = Object.values(HABITS).map((t) => t.fond)
    expect(new Set(fonds).size).toBe(fonds.length)
    // Assez loin du gris pour ne pas être pris pour lui : ce n'est pas un gris.
    const [r, v, b] = [1, 3, 5].map((i) => parseInt(TUNNEL.slice(i, i + 2), 16)) as [number, number, number]
    expect(Math.max(r, v, b) - Math.min(r, v, b)).toBeGreaterThan(60)
  })
})

describe('la branche d’un aiguillage', () => {
  it('finit par une coupe nette, fermée d’un liseré, et dégagée du rail tout droit', () => {
    for (const cote of [-1, 1] as const) {
      const b = brancheAiguillage(144, 182, 40, cote)
      // Le bois s'arrête avant le bord : la coupe a son liseré, comme le bout d'un rail.
      expect(b.angleBois).toBeLessThan(b.angle)
      // Les deux coins de la coupe sont hors du rail tout droit : on voit un bout carré, pas une pointe.
      for (const coin of b.coins) expect(Math.abs(coin.y), `côté ${cote}`).toBeGreaterThan(40 / 2 + 6)
      expect(Math.sign(b.fin.y)).toBe(cote)
      // Coupe d'équerre : les deux coins sont à la même distance du bout, de part et d'autre.
      const [a, c] = b.coins
      expect(Math.hypot(a.x - b.fin.x, a.y - b.fin.y)).toBeCloseTo(Math.hypot(c.x - b.fin.x, c.y - b.fin.y), 5)
    }
  })
})

describe('le guide de montage', () => {
  it('un aiguillage : le train passe tout droit, et la phrase dit de quel côté reste la branche', () => {
    const c = circuit([G, G, G, G, { piece: 'aiguillage-gauche' }, G, G, G, G, { piece: 'aiguillage-droit' }])
    expect(consigne(c, cat, 4)).toBe('Aiguillage : le train passe tout droit. La branche reste libre, du côté gauche.')
    expect(consigne(c, cat, 9)).toBe('Aiguillage : le train passe tout droit. La branche reste libre, du côté droit.')
    for (const i of [4, 9]) expect(consigne(c, cat, i)).not.toMatch(/à (gauche|droite) : tout droit/)
  })

  it('les autres droites gardent leur consigne', () => {
    const c = circuit([G, G, G, G, { piece: 'passage-a-niveau' }, G, G, G, G, C])
    expect(consigne(c, cat, 4)).toBe('Passage à niveau : tout droit.')
    expect(consigne(c, cat, 9)).toBe('Droite courte : tout droit.')
  })
})

describe('le tunnel sur la fiche', () => {
  const ovale = circuit([G, G, G, G, C, G, G, G, G, C])
  const rond = circuit([G, G, G, G, G, G, G, G])

  it('le plan le montre : il est à sortir, et ne reste pas dans la caisse', () => {
    const caisse = { 'courbe-grande': 8, 'droite-courte': 2, tunnel: 1, arbre: 2 }
    expect(aSortir(ovale, cat, caisse)).toEqual({ 'courbe-grande': 8, 'droite-courte': 2, tunnel: 1 })
    expect(restantes(ovale, cat, caisse)).toEqual({ arbre: 2 })
  })

  it('un seul tunnel se pose : le deuxième reste dans la caisse', () => {
    expect(restantes(ovale, cat, { 'courbe-grande': 8, 'droite-courte': 2, tunnel: 2 })).toEqual({ tunnel: 1 })
  })

  it('pas de droite où le poser, ou pas de tunnel dans la caisse : rien ne change', () => {
    expect(aSortir(rond, cat, { 'courbe-grande': 8, tunnel: 1 })).toEqual({ 'courbe-grande': 8 })
    expect(restantes(rond, cat, { 'courbe-grande': 8, tunnel: 1 })).toEqual({ tunnel: 1 })
    expect(aSortir(ovale, cat, { 'courbe-grande': 8, 'droite-courte': 2 })).toEqual({ 'courbe-grande': 8, 'droite-courte': 2 })
    expect(aSortir(ovale, cat, {})).toEqual({ 'courbe-grande': 8, 'droite-courte': 2 })
  })

  it('les piliers d’un pont sont à sortir, comme avant', () => {
    const pont = circuit([{ piece: 'rampe', sens: 1 }, { piece: 'droite-longue' }, { piece: 'rampe', sens: -1 }])
    expect(aSortir(pont, cat, {})['pilier']).toBeGreaterThan(0)
  })
})

describe('« Modifier ce circuit » sur une idée habillée', () => {
  const habille: Element[] = [G, G, G, G, { piece: 'passage-a-niveau' }, { piece: 'droite-72' }, { piece: 'droite-72' }, G, G, G, G, C, C]

  it('sait dire que des pièces spéciales sont devenues des droites ordinaires', () => {
    expect(aPiecesRefaites(habille, cat)).toBe(true)
    expect(aPiecesRefaites([G, G, G, G, C, G, G, G, G, C], cat)).toBe(false)
    // Un tunnel ou un arbre glissés dans un lien ne sont pas des rails : ils ne comptent pas.
    expect(aPiecesRefaites([G, { piece: 'tunnel' }, { piece: 'arbre' }, C], cat)).toBe(false)
  })

  it('compte les droites que la caisse n’a pas', () => {
    const cat = indexer(catalogueAncien(COTES_DEFAUT))
    const gestes = versGestes(habille, cat)
    expect(gestes.filter((e) => e.piece === 'droite-courte')).toHaveLength(4)
    expect(droitesManquantes(gestes, { 'courbe-grande': 8, 'droite-courte': 2, 'passage-a-niveau': 1, 'droite-72': 2 })).toEqual({ longues: 0, courtes: 2, phrase: 'Il manque 2 droites courtes dans la caisse.' })
    expect(droitesManquantes(gestes, { 'courbe-grande': 8, 'droite-courte': 3 }).phrase).toBe('Il manque 1 droite courte dans la caisse.')
    expect(droitesManquantes(gestes, { 'courbe-grande': 8, 'droite-courte': 4 })).toEqual({ longues: 0, courtes: 0, phrase: null })
  })

  it('droites longues et courtes manquent ensemble : une seule phrase', () => {
    const L: Element = { piece: 'droite-longue' }
    expect(droitesManquantes([L, L, L, C, C], { 'droite-longue': 1, 'droite-courte': 1 }).phrase).toBe('Il manque 2 droites longues et 1 droite courte dans la caisse.')
  })

  it('le brouillon garde sur l’appareil le souvenir d’avoir été refait', () => {
    const lu = assainir({ brouillon: { elements: [{ piece: 'droite-courte' }], nom: 'x', refait: true } })
    expect(lu.brouillon?.refait).toBe(true)
    expect(assainir({ brouillon: { elements: [{ piece: 'droite-courte' }], nom: 'x', refait: 'oui' } }).brouillon?.refait).toBeUndefined()
  })
})
