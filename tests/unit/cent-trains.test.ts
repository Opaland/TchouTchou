import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { parse } from 'yaml'
import journal from '../../CHANGELOG.md?raw'
import { derriereUneButte, viser } from '../../src/babylon/vie'
import { echantillonner, type Circuit } from '../../src/domaine/circuit'
import { placerDecor } from '../../src/domaine/decor'
import { suivreRetouche } from '../../src/domaine/decor-suit'
import { avancerVoyage, debutVoyage } from '../../src/domaine/gare'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer, longueurAffichee } from '../../src/domaine/pieces'
import { consigneRA } from '../../src/domaine/ra'
import { avantsSains, materielSain } from '../../src/domaine/sauvegarde'
import { creerServiceGare } from '../../src/domaine/service-gare'
import { contraste, FEUTRE } from '../../src/vues/couleurs'
import { Picto } from '../../src/vues/Picto'
import { direSpeciales, speciales } from '../../src/vues/speciales'

const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (lettres: string): Circuit => ({ id: lettres, nom: lettres, elements: decoder(lettres)! })

describe('la gare répond quand on la manque, ou qu’on y est déjà', () => {
  const [arret, tour, longueur] = [500, 2000, 140]
  it('arrêté juste après le quai, le train l’a manqué ; à l’autre bout du circuit, non', () => {
    const a = (d: number) => avancerVoyage(debutVoyage(), d, 0, arret, tour, longueur).depasse
    expect(a(arret + 130 + longueur + 50)).toBe(true)
    expect(a(arret + 130 + longueur + 450)).toBeUndefined()
    expect(a(arret - 300)).toBeUndefined()
    // À quai, on monte.
    expect(a(arret + 50)).toBeUndefined()
  })
  it('reparti, plus rien n’est manqué, et les voyageurs attendent toujours', () => {
    const manque = avancerVoyage(debutVoyage(), arret + 320, 0, arret, tour, longueur)
    expect(avancerVoyage(manque, arret + 330, 80, arret, tour, longueur)).toEqual(debutVoyage())
  })
  it('« Gare » à quai fait faire un tour entier, et le dit ; parti d’ailleurs, non', () => {
    const service = creerServiceGare(arret, tour, longueur)
    const image = (d: number, v: number) => {
      service.conduire(d, v, v > 0 ? 'doucement' : 'arret')
      service.constater(d, v, 0.05)
    }
    image(100, 100)
    service.demander()
    expect(service.etat).toMatchObject({ route: 'va' })
    expect(service.etat.tourEntier).toBeUndefined()
    service.liberer()
    image(arret, 100)
    image(arret, 0)
    service.demander()
    expect(service.etat).toMatchObject({ route: 'va', tourEntier: true })
    image(arret + 300, 100)
    expect(service.etat.tourEntier).toBe(true)
    service.liberer()
    expect(service.etat.tourEntier).toBeUndefined()
  })
})

it('des trains illisibles d’avant le changement ne remettent pas à zéro ceux d’aujourd’hui', () => {
  expect(materielSain({ locomotive: 'x', wagon: 2, voiture: 1 })).toBeNull()
  expect(materielSain({})).toBeNull()
  expect(materielSain({ locomotive: 1, wagon: 0, voiture: 2 })).toEqual({ locomotive: 1, wagon: 0, voiture: 2 })
  expect(avantsSains([{ inventaire: {}, materiel: { locomotive: null } }])[0]?.materiel).toBeNull()
})

it('la caméra s’ouvre avant qu’on parle du sol', () => {
  expect(consigneRA('ouvre', true)).toMatch(/caméra s’ouvre/)
  expect(consigneRA('cherche', true)).toMatch(/Toujours pas de sol/)
})

it('une plaque se mesure en largeur, un tunnel en longueur', () => {
  expect(longueurAffichee(cat.get('plaque-tournante')!)).toMatch(/^environ \d+ cm de large$/)
  expect(longueurAffichee(cat.get('tunnel')!)).toMatch(/^environ \d+ cm de long$/)
  expect(longueurAffichee(cat.get('droite-courte')!)).toMatch(/cm$/)
})

it('le plan nomme les pièces de la maison qu’il porte, y compris le passage posé en décorant', () => {
  const dites = (lettres: string, decors: { genre: 'passage' | 'gare' }[] = []) => speciales(circuit(lettres), cat, decors)
  expect(dites('LGGGGLGGGG')).toEqual([])
  expect(direSpeciales([])).toBe('')
  expect(dites('GGGGPKAGGGGC').map((s) => s.id)).toEqual(['passage-a-niveau', 'clochette-brio', 'pont-arcs'])
  expect(direSpeciales(dites('GGGGPKAGGGGC'))).toBe(', avec un passage à niveau, un rail à clochette et un petit pont à arcs')
  expect(direSpeciales(dites('LGGGGLGGGG', [{ genre: 'gare' }, { genre: 'passage' }]))).toBe(', avec un passage à niveau')
})

describe('les dessins des trains', () => {
  const dessin = (id: string) => renderToStaticMarkup(createElement(Picto, { id }))
  for (const [id, corps] of [['locomotive', '#12a5a0'], ['wagon', '#f4dc3a'], ['voiture', '#e86aa6'], ['plaque-tournante', '#7ccf9b']] as const) {
    it(`${id} : son corps est cerné d’un trait qui se voit sur le feutre`, () => {
      const trait = new RegExp(`fill="${corps}" stroke="(#[0-9a-f]{6})"`).exec(dessin(id))?.[1]
      expect(contraste(trait!, FEUTRE)).toBeGreaterThan(3)
    })
  }
  it('le wagon porte des caisses, pas des rondins : ses seuls ronds sont ses roues', () => {
    expect(dessin('wagon').match(/<circle/g)).toHaveLength(4)
  })
})

it('après une grosse retouche, gare et arbres suivent la voie ; une petite ne les bouge pas', () => {
  const ancien = circuit('LLLLGGGGLLLLGGGG')
  const loin = (c: Circuit, p: { x: number; y: number }) => Math.min(...echantillonner(c, cat, 20).map((q) => Math.hypot(q.x - p.x, q.y - p.y)))
  const bout = echantillonner(ancien, cat, 20).reduce((m, p) => (p.x > m.x ? p : m))
  const poses = [{ genre: 'gare' as const, x: Math.round(bout.x) + 90, y: Math.round(bout.y), variante: 0 }, { genre: 'arbre' as const, x: 200, y: -110, variante: 1 }]
  const neuf = circuit('GGGGGGGG')
  expect(loin(neuf, poses[0]!)).toBeGreaterThan(400)
  const suivis = suivreRetouche(poses, ancien, neuf, cat, COTES_DEFAUT.largeur)
  for (const [i, d] of suivis.entries()) expect(loin(neuf, d), d.genre).toBeLessThan(loin(ancien, poses[i]!) + 201)
  expect(loin(neuf, suivis[0]!)).toBeGreaterThan(60)
  expect(suivreRetouche(poses, ancien, circuit('LLLGGGGLLLGGGG'), cat, COTES_DEFAUT.largeur)[1]).toEqual(poses[1])
})

it('une gare derrière la butte d’un tunnel ne se touche pas ; d’en haut ou de côté, si', () => {
  const gare = { x: 0, y: 200, z: 40 }
  const butte = [{ x: 0, y: 0, cap: 0 }]
  const [ras, haut, cote] = [{ x: 0, y: -600, z: 45 }, { x: 0, y: -400, z: 900 }, { x: 700, y: 200, z: 45 }]
  expect(derriereUneButte(ras, gare, butte)).toBe(true)
  expect(derriereUneButte(haut, gare, butte)).toBe(false)
  expect(derriereUneButte(cote, gare, butte)).toBe(false)
  expect(derriereUneButte(ras, gare, [])).toBe(false)
  const touche = (oeil: typeof ras) => viser(0, 0, [{ niveau: 'quai', point: gare }], () => ({ x: 0, y: 0, rayon: 30 }), true, (p) => derriereUneButte(oeil, p, butte))
  expect([touche(ras), touche(haut)]).toEqual([null, 'gare'])
})

it('aucun arbre ni aucune maison devant le quai, vu de l’ouverture', () => {
  for (const lettres of ['LGGGGLGGGG', 'GGGGGGGG', 'GGGGCGGGGC', 'LLGGGGLLGGGG', 'GGGGGGGDDDDDDD', 'LCGGGGLCGGGG']) {
    const decor = placerDecor(circuit(lettres), cat, COTES_DEFAUT.largeur)
    const gare = decor.find((d) => d.genre === 'gare')!
    const devant = decor.filter((d) => (d.genre === 'arbre' || d.genre === 'maison') && Math.abs(d.x - gare.x) < 37 + d.rayon && d.y < gare.y && gare.y - d.y < 192)
    expect(devant, lettres).toEqual([])
  }
})

it('Dependabot : dix propositions ouvertes, pour que les majeures en échec ne bloquent pas les autres', () => {
  const { updates } = parse(readFileSync('.github/dependabot.yml', 'utf8')) as { updates: { 'package-ecosystem': string; 'open-pull-requests-limit'?: number }[] }
  expect(updates.find((u) => u['package-ecosystem'] === 'npm')?.['open-pull-requests-limit']).toBe(10)
})

describe('le journal', () => {
  const lignes = journal.split('\n')
  it('aucune ligne vide ne coupe une liste en deux', () => {
    const debut = lignes.indexOf('## Non publié')
    expect(lignes.flatMap((l, i) => (i > debut && l === '' && lignes[i + 1]?.startsWith('- ') && /^(- | {2})/.test(lignes[i - 1]!) ? [i + 1] : []))).toEqual([])
    expect(journal).not.toMatch(/\n\n\n/)
  })
  it('pas de majuscule après un point-virgule', () => {
    expect(journal.match(/ ; (Un|Une|Le|La|Les) /g)).toBeNull()
  })
  it('320 km/h est un ordre de grandeur, comme dans le code', () => {
    expect(journal.replace(/\s+/g, ' ')).toContain('(320) sont des ordres de grandeur choisis')
  })
})
