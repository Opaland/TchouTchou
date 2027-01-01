import { describe, expect, it } from 'vitest'
import { compter, emprise, nombreDeRails, tracer, type Circuit } from '../../src/domaine/circuit'
import { decoder, encoder } from '../../src/domaine/partage'
import { proposer } from '../../src/domaine/solveur'
import { signature } from '../../src/domaine/signature'
import { placer } from '../../src/domaine/piece'
import { caisses50 } from './caisses'
import { catalogue, COFFRET_ESSAI, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { chercherTransformation, superposer, transformer } from '../../src/domaine/transforme'

const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (code: string, id = code): Circuit => ({ id, nom: id, elements: decoder(code)! })
const CAISSE: Inventaire = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, 'aiguillage-gauche': 2, rampe: 4, pilier: 4, tunnel: 1 }
const OVALE = 'GGGGLGGGGL'
const LONG = 'GGGGLLGGGGLL'

const changer = (a: string, b: string[], inv = CAISSE) => transformer(circuit(a), b.map((x) => circuit(x)), inv, cat)

describe('superposer deux circuits', () => {
  it('le même circuit, parti d’un autre rail : tous les rails restent', () => {
    expect(superposer(decoder(OVALE)!, decoder('GLGGGGLGGG')!, cat).paires).toHaveLength(10)
  })

  it('un ovale plus long garde un bout entier : quatre courbes et les deux droites qui les bordent', () => {
    expect(superposer(decoder(OVALE)!, decoder(LONG)!, cat).paires).toHaveLength(6)
  })

  it('les boutons comptent : un rail pris dans l’autre sens n’est pas resté en place', () => {
    expect(superposer(decoder('GGGGGGGG')!, decoder('DDDDDDDD')!, cat).paires).toHaveLength(0)
  })

  it('chaque paire est bien au même endroit, une fois le circuit posé', () => {
    const { origine, paires } = superposer(decoder(OVALE)!, decoder(LONG)!, cat)
    const a = tracer(circuit(OVALE), cat).poses
    const b = tracer(circuit(LONG), cat, origine).poses
    for (const [i, j] of paires) {
      expect(Math.hypot(a[i]!.x - b[j]!.x, a[i]!.y - b[j]!.y)).toBeLessThan(30)
    }
  })

  it('un seul rail à garder au milieu d’un long circuit est trouvé, où qu’il soit', () => {
    const petite = { piece: 'courbe-petite', sens: 1 } as const
    for (let rang = 0; rang < 36; rang++) {
      const long = decoder('L'.repeat(36))!
      long[rang] = petite
      expect(superposer([petite], long, cat).paires, `rang ${rang}`).toEqual([[0, rang]])
    }
  })

  it('un grand circuit reste calculé vite', () => {
    const grand = decoder('GGGG' + 'L'.repeat(140) + 'GGGG' + 'L'.repeat(140))!
    const depart = performance.now()
    expect(superposer(grand, grand, cat).paires).toHaveLength(grand.length)
    expect(performance.now() - depart).toBeLessThan(2000)
  })
})

describe('dans « Ma pièce », à l’endroit où le circuit est posé (issue 1082)', () => {
  // Une pièce juste assez grande pour l'ovale, posé en son milieu : l'ovale allongé n'y tient pas à cet endroit.
  const chercher = (marge: number) => {
    const posee = placer(circuit(OVALE), cat, { largeur: 5000, profondeur: 5000, meubles: [] }, COTES_DEFAUT.largeur, [0])!
    const e = emprise(circuit(OVALE), cat, COTES_DEFAUT.largeur)
    const piece = { largeur: e.largeur + 2 * marge, profondeur: e.profondeur + 2 * marge, meubles: [] }
    const ici = { ...posee, x: posee.x - (5000 - piece.largeur) / 2, y: posee.y - (5000 - piece.profondeur) / 2 }
    return transformer(circuit(OVALE), [circuit(LONG)], CAISSE, cat, CAISSE, [], { piece, largeurVoie: COTES_DEFAUT.largeur, pose: ici })
  }

  it('ne propose pas un circuit qui, à cet endroit, sortirait de la pièce', () => {
    expect(chercher(20)).toBeNull()
  })

  it('le propose quand il y a la place autour', () => {
    expect(chercher(600)!.gardes).toHaveLength(6)
  })
})

describe('choisir l’autre circuit', () => {
  it('prend celui qui garde le plus de rails', () => {
    const t = changer(OVALE, ['gggggggg', LONG])!
    expect(encoder(t.circuit)).toBe(LONG)
    expect(t.gardes).toHaveLength(6)
    expect(t.enlever).toHaveLength(4)
    expect(t.poser).toHaveLength(6)
  })

  it('ne propose pas le même circuit, même retourné ou parti d’ailleurs', () => {
    expect(changer(OVALE, [OVALE, 'DDDDLDDDDL', 'LGGGGLGGGG'])).toBeNull()
  })

  it('ne propose pas non plus le même dessin fait d’autres rails : l’enfant ne verrait aucune différence', () => {
    // Le même rond, avec deux petites courbes à la place d'une grande.
    expect(changer('GGGGGGGG', ['GGGGGGgggg'])).toBeNull()
  })

  it('retourne la proposition en miroir quand elle garde ainsi plus de rails', () => {
    const t = changer(OVALE, ['DDDDLLDDDDLL'])!
    expect(t.gardes).toHaveLength(6)
  })

  it('ne demande jamais un rail que la caisse n’a pas', () => {
    // En miroir, il faudrait un aiguillage à droite.
    const t = changer(OVALE, ['GGGGYLLGGGGLLL'])
    expect(t!.circuit.elements.some((e) => e.piece === 'aiguillage-droit')).toBe(false)
    expect(changer(OVALE, [LONG], { 'courbe-grande': 8, 'droite-longue': 2 })).toBeNull()
  })

  it('donne les gestes : d’abord enlever, puis poser, chaque rail une fois', () => {
    const t = changer(OVALE, [LONG])!
    expect(t.pas.map((p) => p.genre)).toEqual([...Array(4).fill('enlever'), ...Array(6).fill('poser')])
    expect(t.pas.map((p) => p.rang)).toEqual([...t.enlever, ...t.poser])
  })

  it('les rails se posent à la suite de ceux qui restent', () => {
    const t = changer(OVALE, [LONG])!
    const n = t.circuit.elements.length
    const places = new Set(t.restes)
    for (const j of t.poser) {
      expect(places.has((j + n - 1) % n) || places.has((j + 1) % n)).toBe(true)
      places.add(j)
    }
  })

  it('dit aussi quels piliers poser et enlever', () => {
    const pont = 'GGGGMLNGGGGLLL'
    const plat = 'GGGGLLLGGGGLLL'
    const monter = changer(plat, [pont])!
    const piliers = monter.pas.filter((p) => p.appui)
    expect(piliers.length).toBeGreaterThan(0)
    expect(piliers.every((p) => p.genre === 'poser')).toBe(true)
    // Chaque pilier vient juste avant un des rails qui s'y posent.
    for (const p of piliers) expect(monter.pas[monter.pas.indexOf(p) + 1]).toMatchObject({ genre: 'poser' })
    const demonter = changer(pont, [plat])!
    expect(demonter.pas.filter((p) => p.appui).map((p) => p.genre)).toEqual(piliers.map(() => 'enlever'))
  })
})

describe('chercher la transformation dans la caisse', () => {
  const inv = caisses50(1)
  const options = { graine: 1, essais: 2500, nombre: 1, largeur: COTES_DEFAUT.largeur }
  const [depart] = proposer(inv, cat, { ...options, nombre: 6 })

  it('propose un circuit d’une autre forme, à peu près de la même taille, qui garde des rails', () => {
    const t = chercherTransformation(depart!.circuit, inv, cat, options)!
    expect(signature(t.circuit)).not.toBe(signature(depart!.circuit))
    expect(t.gardes.length).toBeGreaterThanOrEqual(3)
    expect(Math.abs(nombreDeRails(t.circuit.elements) - depart!.rails)).toBeLessThanOrEqual(Math.max(4, depart!.rails / 4))
  })

  it('ne rend jamais un circuit écarté par la famille', () => {
    const premier = chercherTransformation(depart!.circuit, inv, cat, options)!
    const banni = signature(premier.circuit)
    const t = chercherTransformation(depart!.circuit, inv, cat, { ...options, ecartes: [banni] })
    expect(t && signature(t.circuit)).not.toBe(banni)
  })

  it('un rail introuvable au montage n’est ni laissé en place, ni à enlever, ni recompté dans la caisse', () => {
    const entier = chercherTransformation(depart!.circuit, inv, cat, options)!
    const trou = entier.gardes[0]!
    const piece = depart!.circuit.elements[trou]!.piece
    // La caisse n'a que ce qui est sur le tapis, et ce qui manque n'y est pas.
    const maigre = { ...inv, [piece]: compter(depart!.circuit)[piece]! - 1 }
    const t = chercherTransformation(depart!.circuit, maigre, cat, options, maigre, [trou])!
    expect(t.gardes).not.toContain(trou)
    expect(t.enlever).not.toContain(trou)
    expect(t.gardes.length + t.enlever.length).toBe(nombreDeRails(depart!.circuit.elements) - 1)
    expect(compter(t.circuit)[piece] ?? 0).toBeLessThanOrEqual(maigre[piece]!)
  })

  it('se passe de la taille quand aucun circuit de cette taille ne convient', () => {
    const t = chercherTransformation(circuit('GGGGGGGG'), { 'courbe-grande': 8, 'droite-longue': 8 }, cat, options)
    expect(t?.circuit.elements.length).toBeGreaterThan(8)
  })
})

describe('un pont reçu par lien, sans caisse saisie', () => {
  it('enlève le tunnel que le guide a fait poser, pas un pilier', () => {
    const options = { graine: 1, essais: 2500, nombre: 1, largeur: COTES_DEFAUT.largeur }
    const t = chercherTransformation(circuit('LLGGGGMNGGGG'), {}, cat, options, COFFRET_ESSAI.contenu)!
    expect(t.pas.filter((p) => p.appui).map((p) => `${p.genre} ${p.piece}`)).toEqual(['enlever tunnel'])
  })
})
