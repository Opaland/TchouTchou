/**
 * Des lignes qu'aucun test ne gardait (issue 1040) : chacun de ces tests a été vu rouge avec la ligne changée.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { raccords } from '../../src/domaine/atelier'
import { bilan } from '../../src/domaine/bilan'
import { longueurDeVoie, type Circuit } from '../../src/domaine/circuit'
import { creerAlea } from '../../src/domaine/alea'
import { RIEN } from '../../src/domaine/coloriage'
import { branches } from '../../src/domaine/decor'
import { planche } from '../../src/domaine/etiquettes'
import { missions } from '../../src/domaine/missions'
import { retourner } from '../../src/domaine/miroir'
import { ranger } from '../../src/domaine/notes'
import { BANDE, planNumerote, type Numero } from '../../src/domaine/numeros'
import { phrasesDesParents } from '../../src/domaine/parents'
import { decoder, encoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { placerSurprise, RAYON } from '../../src/domaine/surprises'
import { tourDe } from '../../src/domaine/tour'
import { appuisPoses } from '../../src/domaine/validation'
import { useMagasin } from '../../src/etat/magasin'

const cat = indexer(catalogue(COTES_DEFAUT))
const rails = (code: string) => decoder(code)!
const circuit = (code: string, id = code, nom = code): Circuit => ({ id, nom, elements: rails(code) })

it('une surprise ne se pose pas sur la voie qui s’écarte d’un aiguillage', () => {
  const c = circuit('yCGGGGyCGGGG')
  const deviees = branches(c, cat)
  let venues = 0
  for (let graine = 0; graine < 12; graine++) {
    const s = placerSurprise('ours', c, cat, 40, [], [], creerAlea(graine))
    if (!s) continue
    venues++
    expect(Math.min(...deviees.map((p) => Math.hypot(p.x - s.x, p.y - s.y)))).toBeGreaterThanOrEqual(RAYON + 40)
  }
  expect(venues).toBeGreaterThan(6)
})

describe('ouvrir et retourner un circuit gardé', () => {
  const EN_L = 'LLLLGGLLLGGLGGDDLGGLGG'
  /** Le même circuit, écrit à partir d'un autre rail. */
  const TOURNE = EN_L.slice(3) + EN_L.slice(0, 3)
  const miroirDe = (code: string) => encoder(retourner(circuit(code)))
  const etat = () => useMagasin.getState()
  const ouvert = () => encoder(etat().ouvert!)
  const montage = (code: string) => ({ circuit: code, etape: 8, absentes: [] })
  beforeEach(() => {
    window.history.replaceState(null, '', '/')
    useMagasin.setState({ favoris: [], ouvert: null, marquage: null, oublies: [], montage: null, rangement: null, defis: false, collection: false })
  })

  it('commencé sous l’écriture de l’idée, il s’ouvre sous elle, même gardé retourné', () => {
    useMagasin.setState({ favoris: [{ circuit: circuit(miroirDe(EN_L)), ajoute: 5 }], montage: montage(EN_L) })
    etat().ouvrir(circuit(EN_L, 'idee'))
    expect(ouvert()).toBe(EN_L)
  })

  it('commencé sous l’écriture du circuit gardé, il s’ouvre sous elle ; sans montage, comme sa carte', () => {
    useMagasin.setState({ favoris: [{ circuit: circuit(EN_L), ajoute: 5 }] })
    etat().ouvrir(circuit(TOURNE, 'idee'))
    expect(ouvert()).toBe(TOURNE)
    useMagasin.setState({ montage: montage(EN_L) })
    etat().ouvrir(circuit(TOURNE, 'idee'))
    expect(ouvert()).toBe(EN_L)
  })

  it.each(['defis', 'collection'] as const)('depuis « %s », il garde son titre et son sens', (ecran) => {
    useMagasin.setState({ favoris: [{ circuit: circuit(miroirDe(EN_L), 'mien', 'Le mien'), ajoute: 5 }], [ecran]: true })
    etat().ouvrir(circuit(EN_L, 'vignette', 'Numéro 7'))
    expect(etat().ouvert).toEqual(circuit(EN_L, 'vignette', 'Numéro 7'))
    // Témoin : ouvert d'ailleurs, il prend le nom et le sens du circuit gardé.
    useMagasin.setState({ [ecran]: false })
    etat().ouvrir(circuit(EN_L, 'vignette', 'Numéro 7'))
    expect(etat().ouvert!.nom).toBe('Le mien')
    expect(ouvert()).toBe(miroirDe(EN_L))
  })

  it('« Miroir » : gardé, l’adresse du lien est oubliée ; pas gardé, elle se retourne aussi', () => {
    const lien = `#circuit=${EN_L}&nom=Essai`
    window.history.replaceState(null, '', `/${lien}`)
    useMagasin.setState({ ouvert: circuit(EN_L) })
    etat().retournerOuvert()
    expect(window.location.hash).toContain(`circuit=${miroirDe(EN_L)}&`)
    window.history.replaceState(null, '', `/${lien}`)
    useMagasin.setState({ favoris: [{ circuit: circuit(EN_L), ajoute: 5 }], ouvert: circuit(EN_L) })
    etat().retournerOuvert()
    expect(window.location.hash).toBe('')
  })

  it('« Miroir » : un circuit gardé en plein montage, déjà du côté où l’on retourne l’autre, ne bouge pas', () => {
    const garde = { circuit: circuit(miroirDe(EN_L)), ajoute: 5 }
    useMagasin.setState({ favoris: [garde], ouvert: circuit(TOURNE, 'idee'), montage: montage(miroirDe(EN_L)) })
    etat().retournerOuvert()
    expect(ouvert()).toBe(miroirDe(TOURNE))
    expect(etat().favoris).toEqual([garde])
    expect(etat().montage).toEqual(montage(miroirDe(EN_L)))
  })
})

describe('les missions', () => {
  const toutes = missions(['gare', 'tunnel', 'rampe', 'clochette-brio', 'aiguillage-droit'], { locomotive: 1, wagon: 9, voiture: 2 })
  it('n’accrochent jamais plus de trois wagons, même quand la famille en a neuf', () => {
    const accroches = toutes.map((m) => m[0]!.images.filter((i) => i === 'wagon').length)
    expect(Math.max(...accroches)).toBe(3)
  })
  it('sont mélangées : deux qui se suivent commencent rarement pareil', () => {
    const debuts = toutes.map((m) => m[0]!.texte)
    // Cinq façons de commencer, trois missions chacune : rangées, dix se suivraient.
    expect(new Set(debuts).size).toBe(5)
    expect(debuts.filter((d, i) => d === debuts[i - 1]).length).toBeLessThanOrEqual(3)
  })
})

it('« Boucher le trou » : la réponse la plus courte d’abord, même trouvée en dernier avec les petites droites de la maison', () => {
  const caisse: Inventaire = { 'courbe-grande': 12, 'courbe-petite': 6, 'droite-longue': 3, 'droite-courte': 3, 'droite-108': 4, 'droite-72': 4, 'droite-54-trous': 2, 'droite-54-tenons': 2, 'droite-240': 2 }
  const r = raccords(rails('GGLGG'), caisse, cat, { largeur: 40 })
  if (r.etat !== 'trouves') throw new Error(r.etat)
  expect(r.suites.map((s) => s.length)).toEqual([5, 6, 7])
})

describe('ranger les idées', () => {
  const noms = (l: Circuit[], tri: Parameters<typeof ranger>[1]) => ranger(l, tri, (c) => c, cat).map((c) => c.nom)
  it('deux longueurs égales au calcul près gardent leur ordre d’arrivée', () => {
    const [a, b] = [circuit('CGGGGCGGGG'), circuit('GGGGCGGGGC')]
    // Témoin : les deux sommes diffèrent, d'un rien.
    const ecart = Math.abs(longueurDeVoie(a, cat) - longueurDeVoie(b, cat))
    expect(ecart).toBeGreaterThan(0)
    expect(ecart).toBeLessThan(1e-6)
    for (const tri of ['long', 'court'] as const) {
      expect(noms([a, b], tri)).toEqual([a.nom, b.nom])
      expect(noms([b, a], tri)).toEqual([b.nom, a.nom])
    }
  })
  it('aussi calmes l’un que l’autre, le plus court passe devant', () => {
    const [long, court] = [circuit('LLLGGGGLLLGGGG'), circuit('LGGGGLGGGG')]
    expect(noms([long, court], 'calme')).toEqual([court.nom, long.nom])
    expect(noms([court, long], 'calme')).toEqual([court.nom, long.nom])
  })
})

describe('le coin des parents', () => {
  const phrases = (code: string, c = cat) => phrasesDesParents(circuit(code), c).map((p) => p.phrase)
  it('ne demande quelle droite est la plus longue que si l’écart se voit : deux centimètres', () => {
    const avec = (droiteCourte: number) => phrases('GGGGLCGGGGLC', indexer(catalogue({ ...COTES_DEFAUT, droiteLongue: 205, droiteCourte })))
    expect(avec(185)).toContain('Laquelle est la plus longue ?')
    expect(avec(186)).not.toContain('Laquelle est la plus longue ?')
  })
  it('dans un croisement, ne demande pas quelle pièce fermera : la voie repasse sur les Y', () => {
    const question = 'Quelle pièce viendra se poser juste derrière lui, tout à la fin ?'
    expect(phrases('XWLLDDDDDDLLwxLLGGGGGGLL')).not.toContain(question)
    expect(phrases('LLDDDDDDLLLLGGGGGGLL')).toContain(question)
  })
})

it('la planche d’étiquettes : deux voisines ont la même hauteur, un seul coup de ciseaux', () => {
  const [feuille] = planche({ arbre: 1, pilier: 1 }, cat, 40)
  const [a, b] = feuille!
  expect(a!.y).toBe(b!.y)
  expect(a!.hauteur).toBe(b!.hauteur)
  // Témoin : seules, elles n'ont pas la même.
  const seule = (id: string) => planche({ [id]: 1 }, cat, 40)[0]![0]!.hauteur
  expect(seule('arbre')).toBeLessThan(seule('pilier'))
  expect(a!.hauteur).toBe(seule('pilier'))
})

describe('le cadran, avec des courbes mesurées à la maison', () => {
  const maison = indexer(catalogue({ ...COTES_DEFAUT, angleGrande: 44, anglePetite: 23 }))
  it('compte en demi-huitièmes ronds', () => {
    expect(tourDe(rails('GGG'), maison)).toEqual({ gauche: 3, droite: 0, net: 3 })
    expect(tourDe(rails('ggg'), maison).gauche).toBe(1.5)
  })
  it('un rien de trop à droite vaut zéro, pas « moins zéro »', () => {
    expect(Object.is(tourDe(rails('Gdd'), maison).net, 0)).toBe(true)
  })
})

describe('les numéros du plan imprimé', () => {
  const HUIT = circuit('CCDDCDDCDDMCCNGGCGGCGGLL')
  const plan = (c: Circuit, inv: Inventaire, sens: number, largeur: number, hauteur: number) => {
    const p = planNumerote(c, cat, inv, 40, RIEN, sens, { largeur, hauteur })
    expect(p.lisible).toBe(true)
    return p
  }
  const surFeuille = (p: { x: number; y: number }, sens: number) => {
    const [c, s] = [Math.cos((sens * Math.PI) / 180), Math.sin((sens * Math.PI) / 180)]
    return { x: p.x * c + p.y * s, y: p.x * s - p.y * c }
  }
  const dans = (p: { x: number; y: number }, m: Numero) => Math.abs(p.x - m.x) < m.l / 2 && Math.abs(p.y - m.y) < m.h / 2
  const seTouchent = (a: Pick<Numero, 'x' | 'y' | 'l' | 'h'>, b: Pick<Numero, 'x' | 'y' | 'l' | 'h'>) => Math.abs(a.x - b.x) < (a.l + b.l) / 2 - 1e-6 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 1e-6

  it('le huit, tourné de 37 degrés à côté de la liste : aucun numéro sur un autre', () => {
    const { numeros } = plan(HUIT, { tunnel: 2 }, 37, 186, 105)
    numeros.forEach((a, i) => numeros.slice(i + 1).forEach((b) => expect(seTouchent(a, b), `${a.n} et ${b.n}`).toBe(false)))
  })

  it.each([
    ['le huit', HUIT, 0, 90, 60],
    ['un long circuit à aiguillages', circuit('CLCCLGGCdGdCLCCLGGCdGdCLCYLGGYdGdYLyyLGGydGd'), 37, 90, 60],
  ] as const)('%s : aucun trait de rappel ne passe sur un numéro', (_, c, sens, l, h) => {
    const { numeros } = plan(c, { tunnel: 2 }, sens, l, h)
    const traces = numeros.filter((m) => m.rappel)
    expect(traces.length).toBeGreaterThan(0)
    for (const a of traces)
      for (const b of numeros) {
        if (a === b) continue
        const points = Array.from({ length: 199 }, (_, i) => ({ x: a.rappel!.x + ((a.x - a.rappel!.x) * (i + 1)) / 200, y: a.rappel!.y + ((a.y - a.rappel!.y) * (i + 1)) / 200 }))
        expect(points.some((p) => dans(p, b)), `le trait du ${a.n} sur le ${b.n}`).toBe(false)
      }
  })

  it('la bande du bas reste à l’échelle : aucun numéro n’y descend', () => {
    const p = plan(circuit('GGGGMNGGGGLL'), { pilier: 9 }, 180, 186, 105)
    for (const m of p.numeros) expect(m.y + m.h / 2, `le ${m.n}`).toBeLessThanOrEqual(p.boite.maxY - BANDE * p.echelle)
  })

  it.each([['LGGGGMNGGGGLLL', 90, 70, 200], ['DDDDLLDDDDMN', 90, 70, 200]] as const)('%s, tourné de %i degrés sur %i × %i mm : aucun numéro ne sort par le côté', (code, sens, l, h) => {
    const p = plan(circuit(code), { pilier: 9 }, sens, l, h)
    for (const m of p.numeros) {
      expect(m.x - m.l / 2, `le ${m.n}`).toBeGreaterThanOrEqual(p.boite.minX)
      expect(m.x + m.l / 2, `le ${m.n}`).toBeLessThanOrEqual(p.boite.maxX)
    }
  })

  it('aucun numéro sur la voie qui s’écarte de l’aiguillage d’un autre', () => {
    const c = circuit('LLLCCCgggggGgCCCLLLDDDDLLCCCGGGGCCCLLDDGGGGCddddLLLCCCgggggGgCCCLLLDDDDLLCYYGGGGYyyLLDDGGGGydddd')
    const { numeros } = plan(c, { tunnel: 2 }, 37, 186, 105)
    const deviees = branches(c, cat).map((p) => ({ ...surFeuille(p, 37), rang: p.element }))
    for (const m of numeros) expect(deviees.filter((p) => ![0, 1, c.elements.length - 1].includes(Math.abs(p.rang - m.rang)) && dans(p, m)), `le ${m.n}`).toEqual([])
  })

  it('un tunnel qui porte le pont se voit : les numéros des rails s’en écartent', () => {
    // Le huit repasse sous son pont : un tunnel l'y porte toujours.
    const inv = { pilier: 9 }
    const sousLePont = appuisPoses(HUIT, cat, inv).filter((a) => a.par === 'tunnel').map((a) => ({ ...surFeuille(a, 0), l: 100, h: 100 }))
    expect(sousLePont.length).toBeGreaterThan(0)
    for (const m of plan(HUIT, inv, 0, 90, 60).numeros) if (!m.appui) expect(sousLePont.some((t) => seTouchent(t, m)), `le ${m.n}`).toBe(false)
  })
})

describe('le bilan de la caisse', () => {
  const de = (inv: Inventaire) => bilan(inv, cat, { essais: 1500, largeur: 40 })
  it('deux rampes sans pilier : deux piliers les réveillent', () => {
    expect(de({ 'courbe-grande': 8, 'droite-longue': 2, rampe: 2 }).blocage).toEqual({ ajout: { pilier: 2 }, rails: 12, reveille: 2 })
  })
  it('un Y sans son partenaire : c’est lui qui le réveille', () => {
    expect(de({ 'courbe-grande': 12, 'droite-courte': 3, 'courbe-petite': 1, 'aiguillage-y': 1, 'grand-pont': 1, 'aiguillage-gauche': 1 }).blocage).toEqual({ ajout: { 'aiguillage-y-boutons': 1 }, rails: 18, reveille: 1 })
  })
  it('quand deux pièces de plus suffisent, il n’en demande pas quatre', () => {
    expect(de({ 'courbe-grande': 7, 'courbe-petite': 1 }).blocage).toEqual({ ajout: { 'courbe-petite': 2 }, rails: 9, reveille: 7 })
  })
  it('quand huit en réveillent plus que quatre, il en demande huit', () => {
    expect(de({ 'courbe-grande': 15, 'courbe-petite': 3, 'droite-courte': 3, 'passage-a-niveau': 2, 'droite-240': 1 }).blocage).toEqual({ ajout: { 'droite-longue': 8 }, rails: 29, reveille: 3 })
  })
  it('trois petites courbes : pas toutes, mais deux trouvent leur place quand on les demande', () => {
    const { dorment } = de({ 'courbe-grande': 12, 'droite-longue': 5, 'droite-courte': 1, 'courbe-petite': 3, 'grand-pont': 1 })
    expect(dorment.find((d) => d.id === 'courbe-petite')).toEqual({ id: 'courbe-petite', ai: 3, sert: 2 })
  })
})
