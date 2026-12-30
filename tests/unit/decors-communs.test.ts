import { afterAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { Circuit } from '../../src/domaine/circuit'
import type { Decor, GenreDecor } from '../../src/domaine/decor'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { mondeFiche } from '../../src/jeu/domaine/monde-fiche'
import { contenuFiche } from '../../src/jeu/rendu/fiche'
import { boule, CUBE, demiAnneau, tronc, type Gabarit } from '../../src/babylon/atelier'
import { creerCoffret } from '../../src/trois/coffret'
import { creerPays } from '../../src/trois/decor'
import avant from './decors-avant.json'
import { empreinte } from './empreinte'
import { releverTrois } from './releve'

const cat = indexer(catalogue(COTES_DEFAUT))
const moteur = new NullEngine()
afterAll(() => moteur.dispose())
const circuit = (code: string): Circuit => ({ id: code, nom: 'essai', elements: decoder(code)! })
const HUIT = circuit('MLNDDCDDCDDCCCLGGCGGCGG')
const GRAND = circuit('GGGGYyPKAMNLLLGGGGOFHQVVVL')

const un = (genre: GenreDecor, variante: number, x = 0, y = 0, cap = 30): Decor => ({ genre, x, y, cap, rayon: 40, variante })
/** Un de chaque, dans chacune de ses variantes. */
const CHACUN: Decor[] = [
  un('gare', 0), un('ferme', 0), un('moulin', 0), un('etang', 0), un('tunnel', 0),
  ...[0, 1, 2, 3, 4, 8, 13].map((v) => un('maison', v)),
  ...[0, 1, 2, 44, 45, 46].map((v) => un('arbre', v)),
  ...[0, 1, 7].map((v) => un('fleurs', v)),
  ...[0, 1].map((v) => un('animal', v)),
]
const PAYS = CHACUN.filter((d, i) => CHACUN.findIndex((e) => e.genre === d.genre) === i).map((d, i) => ({ ...d, x: i * 137 - 500, y: 300 - i * 71, cap: i * 40 }))

/** Tout ce que la vue d'aujourd'hui et le jeu montrent de décors et de jouets, résumé. */
function releves(): Record<string, string> {
  const r: Record<string, string> = {}
  const seul = (d: Decor[]) => creerPays(d, new THREE.Vector3(20, 0, -30), 800)
  const montrer = (groupe: THREE.Object3D) => empreinte(releverTrois(groupe))
  r.vide = montrer(seul([]).groupe)
  for (const d of CHACUN) r[`${d.genre} ${d.variante}`] = montrer(seul([d]).groupe)
  // Le pays entier, qui vit : on touche chaque coin, les voyageurs montent, la nuit tombe.
  for (const calme of [false, true]) {
    const pays = creerPays(PAYS, new THREE.Vector3(20, 0, -30), 800, calme)
    const etape = (nom: string) => (r[`pays${calme ? ' calme' : ''}, ${nom}`] = `${montrer(pays.groupe)} || ${JSON.stringify(pays.mouvements())} ${pays.voyageursVisibles()} ${pays.voyageursEnMontee()} ${pays.signalVisible()}`)
    let t = 0
    const vivre = (secondes: number) => {
      if (calme) return
      for (let i = 0; i < secondes * 20; i++) pays.animer((t += 0.05), 0.05)
    }
    pays.definirVoyageurs(2, true)
    etape('au départ')
    vivre(2.7)
    etape('le petit bond')
    for (const coin of ['ferme', 'moulin', 'etang'] as const) pays.reagir(coin, 60)
    vivre(0.3)
    etape('touché')
    pays.definirVoyageurs(0)
    vivre(0.7)
    pays.definirNuit(true)
    etape('ils montent, la nuit')
    vivre(5)
    pays.definirVoyageurs(3)
    vivre(0.4)
    pays.definirNuit(false)
    etape('trois autres')
    r[`repères${calme ? ' calme' : ''}`] = pays.reperes.map((p) => `${p.niveau} ${p.point.toArray().map((v) => v.toFixed(1)).join()}`).join(' | ')
  }
  for (const [nom, c] of [['huit', HUIT], ['grand', GRAND]] as const) {
    const m = mondeFiche(c, cat, COTES_DEFAUT.largeur, { origine: c, decors: [{ genre: 'animal', x: 300, y: 200, variante: 1 }], caisse: { pilier: 4, tunnel: 2 }, tunnels: 1, materiel: { locomotive: 1, wagon: 2, voiture: 1 }, modele: 'diesel', melodie: null })
    const coffret = creerCoffret(c, cat, 40, m.pays)
    r[`jouets du ${nom}`] = montrer(coffret.groupe)
    coffret.definirNuit(true)
    r[`jouets du ${nom}, la nuit`] = montrer(coffret.groupe)
    r[`repères des jouets du ${nom}`] = coffret.reperes.map((p) => `${p.niveau} ${p.point.toArray().map((v) => v.toFixed(1)).join()}`).join(' | ')
    const contenu = contenuFiche(new Scene(moteur), c, cat, COTES_DEFAUT.largeur, m)
    r[`jeu, ${nom}`] = contenu.maillages.map((o) => {
      const [p, n, k] = [VertexBuffer.PositionKind, VertexBuffer.NormalKind, VertexBuffer.ColorKind].map((v) => o.getVerticesData(v)) as [number[], number[], number[] | null]
      const teintes = Array.from({ length: p.length / 9 }, (_, i) => (k ? [0, 1, 2].map((c) => Math.round(k[i * 12 + c]! * 1000)).join() : ''))
      const { ombre } = o.metadata as { ombre: boolean }
      // La scène du jeu est en centimètres.
      return `${(o.material as PBRMaterial).name} ${empreinte([{ positions: Array.from(p, (v) => v * 10), normales: [...n], teintes, ombre }])}`
    }).sort().join(' || ')
    r[`choses du jeu, ${nom}`] = contenu.choses().map((s) => `${s.sorte} ${s.x.toFixed(1)} ${s.y.toFixed(1)} ${s.sommets}`).sort().join(' | ')
  }
  return r
}

/** Les mots pareils, les nombres au cent-millième près : les additions ne se font pas dans le même ordre. */
function pareil(vu: string, attendu: string, nom: string) {
  const mots = (s: string) => s.split(/([ ,|"{}:[\]]+)/)
  const [a, b] = [mots(vu), mots(attendu)]
  expect(a.length, nom).toBe(b.length)
  a.forEach((m, i) => {
    const [x, y] = [Number(m), Number(b[i])]
    if (m === b[i] || (Number.isFinite(x) && Math.abs(x - y) <= Math.max(1, Math.abs(y) * 1e-5))) return
    expect(`${a.slice(Math.max(0, i - 6), i).join('')}${m}`, nom).toBe(`${b.slice(Math.max(0, i - 6), i).join('')}${b[i]}`)
  })
}

/** Relevé sur les décors et les jouets dessinés par three.js, la veille du portage : teinte, triangles, aire et place. */
describe('les décors et les jouets, écrits une seule fois', () => {
  const vus = releves()
  for (const [nom, attendu] of Object.entries(avant as Record<string, string>)) {
    it(`${nom} : rien n’a changé à l’écran`, () => pareil(vus[nom]!, attendu, nom))
  }
  it('aucun relevé n’est oublié', () => expect(Object.keys(vus)).toEqual(Object.keys(avant)))
})

it('les formes de l’atelier sont celles d’avant, sommet par sommet, avec leurs normales', () => {
  const paires: [string, Gabarit, THREE.BufferGeometry][] = [
    ['boule', boule(7, 5), new THREE.SphereGeometry(1, 7, 5)],
    ['cône', tronc(0, 10), new THREE.ConeGeometry(1, 1, 10)],
    ['cône ouvert', tronc(0, 8, true), new THREE.ConeGeometry(1, 1, 8, 1, true)],
    ['fût', tronc(0.72, 12), new THREE.CylinderGeometry(0.72, 1, 1, 12)],
    ['demi-anneau', demiAnneau(80, 13, 7, 14), new THREE.TorusGeometry(80, 13, 7, 14, Math.PI)],
    ['cube', CUBE, new THREE.BoxGeometry(1, 1, 1)],
  ]
  /** Les triangles, dans n'importe quel ordre, chacun à partir de son plus petit sommet. */
  const triangles = (positions: ArrayLike<number>, normales: ArrayLike<number>) => {
    const sommet = (i: number) => [positions, normales].flatMap((l) => [0, 1, 2].map((k) => Math.round(l[i * 3 + k]! * 1e4) + 0)).join()
    return Array.from({ length: positions.length / 9 }, (_, i) => {
      const t = [0, 1, 2].map((k) => sommet(i * 3 + k))
      const debut = t.indexOf([...t].sort()[0]!)
      return [...t.slice(debut), ...t.slice(0, debut)].join(' / ')
    }).sort()
  }
  for (const [nom, forme, trois] of paires) {
    const g = trois.toNonIndexed()
    const vus = triangles(forme.positions, forme.normales)
    const attendus = triangles(g.getAttribute('position').array, g.getAttribute('normal').array)
    // Un carré peut se couper dans un sens ou dans l'autre : à plat, rien ne le montre.
    if (nom === 'cube') expect(vus.length).toBe(attendus.length)
    else expect(vus, nom).toEqual(attendus)
  }
})
