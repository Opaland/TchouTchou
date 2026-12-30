import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { lointain } from '../../src/babylon/decors'
import { creerPaysage, estomper, type OptionsPaysage } from '../../src/babylon/paysage'
import { sautVu, viser } from '../../src/babylon/vie'
import { coinsDesPieces, piecesPosees } from '../../src/babylon/voie'
import type { Circuit } from '../../src/domaine/circuit'
import { placerCoffret } from '../../src/domaine/coffret'
import { placerDecor, type Decor } from '../../src/domaine/decor'
import { situerAvec } from '../../src/domaine/decor-pose'
import { G, L } from '../../src/domaine/formes'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { lineaire, U } from '../../src/jeu/rendu/outils'
import { creerCoffret } from '../../src/trois/coffret'
import { creerPays } from '../../src/trois/decor'
import { empreinte, type Vrac } from './empreinte'
import { releverTrois } from './releve'

const cat = indexer(catalogue(COTES_DEFAUT))
const moteur = new NullEngine()
beforeAll(() => void (window.devicePixelRatio = 1))
afterAll(() => moteur.dispose())

const OVALE: Circuit = { id: 'o', nom: 'o', elements: [L, G, G, G, G, L, G, G, G, G] }
const decor: Decor[] = [
  ...placerDecor(OVALE, cat, 40),
  { genre: 'animal', x: -260, y: 340, cap: 45, rayon: 40, variante: 1 },
]
const jouets = placerCoffret(OVALE, cat, 40, decor)
const OPTIONS: OptionsPaysage = { decor, jouets, centre: { x: 120, y: 205 }, taille: 600, nuit: false, calme: false }
const monter = (o: Partial<OptionsPaysage> = {}) => creerPaysage(new Scene(moteur), { ...OPTIONS, ...o })

const cle = (c: readonly number[]) => c.slice(0, 3).map((v) => v.toFixed(3)).join()

/** Ce que Babylon montre, remis en millimètres dans le repère de three.js. `palette` : la teinte de chaque couleur écrite. */
function relever(maillages: readonly Mesh[], palette: ReadonlyMap<string, string>): Vrac[] {
  return maillages.filter((m) => m.isEnabled()).map((m) => {
    const monde = m.computeWorldMatrix(true)
    const [p, n, c] = [VertexBuffer.PositionKind, VertexBuffer.NormalKind, VertexBuffer.ColorKind].map((k) => m.getVerticesData(k)) as [number[], number[], number[] | null]
    const lot = { positions: [] as number[], normales: [] as number[], teintes: [] as string[], ombre: (m.metadata as { ombre: boolean }).ombre }
    for (let i = 0; i < p.length; i += 3) {
      const v = Vector3.TransformCoordinates(Vector3.FromArray(p, i), monde)
      const w = Vector3.TransformNormal(Vector3.FromArray(n, i), monde).normalize()
      lot.positions.push(v.x / U, v.y / U, -v.z / U)
      lot.normales.push(w.x, w.y, -w.z)
      const ecrite = cle(c ? c.slice((i / 3) * 4, (i / 3) * 4 + 3) : (m.material as PBRMaterial).albedoColor.asArray())
      if (i % 9 === 0) lot.teintes.push(palette.get(ecrite) ?? ecrite)
    }
    return lot
  })
}

/** Une somme que chaque sommet change à sa façon : l'empreinte ne voit pas dans quel sens tournent quatre ailes en croix. */
const trace = (lots: readonly Vrac[]) => lots.reduce((s, { positions: p }) => {
  for (let i = 0; i < p.length; i += 3) s += Math.sin(p[i]! * 0.031 + p[i + 1]! * 0.07 + p[i + 2]! * 0.043)
  return s
}, 0)

describe('le paysage de la nouvelle vue', () => {
  it('montre, triangle pour triangle et à la même place, tout ce que montre la vue d’aujourd’hui, à chaque instant', () => {
    const ancien = creerPays(decor, new THREE.Vector3(120, 0, -205), 600)
    ancien.groupe.add(creerCoffret(OVALE, cat, 40, decor).groupe)
    const neuf = monter()
    // Le soleil est à part : ici il recule avec le ciel.
    const attendus = () => releverTrois(ancien.groupe).filter((l) => l.teintes[0] !== '#ffe27a')
    const palette = new Map(attendus().flatMap((l) => l.teintes).map((t) => [cle(lineaire(t).asArray()), t]))
    // Le lointain a ses teintes, un peu éteintes.
    for (const { matiere } of lointain(600)) palette.set(cle(estomper(lineaire(matiere.couleur), false).asArray()), matiere.couleur)
    expect(new Set(decor.map((d) => d.genre))).toEqual(new Set(['gare', 'ferme', 'moulin', 'etang', 'tunnel', 'maison', 'arbre', 'fleurs', 'animal']))
    const comparer = (quand: string) => {
      const lire = (l: Vrac[]) => empreinte(l).split(' | ').map((t) => t.split(' '))
      const [vus, voulus] = [relever(neuf.maillages, palette), attendus()]
      expect(Math.abs(trace(vus) - trace(voulus)), `${quand}, sommet par sommet`).toBeLessThan(0.5)
      const [a, b] = [lire(vus), lire(voulus)]
      expect(a.map((l) => l.slice(0, 2)), quand).toEqual(b.map((l) => l.slice(0, 2)))
      a.forEach((l, i) => [2, 3].forEach((k) => expect(Math.abs(Number(l[k]) - Number(b[i]![k])), `${quand}, ${l[0]}, ${l[k]} pour ${b[i]![k]}`).toBeLessThanOrEqual(Math.max(2, Math.abs(Number(b[i]![k])) * 1e-5))))
    }
    comparer('à l’ouverture')
    let t = 0
    const vivre = (secondes: number) => {
      for (let i = 0; i < secondes * 20; i++) {
        ancien.animer((t += 0.05), 0.05)
        neuf.animer(0.05)
      }
    }
    vivre(2.7)
    comparer('au petit bond des bêtes')
    for (const coin of ['ferme', 'moulin', 'etang'] as const) {
      ancien.reagir(coin, 60)
      neuf.vie.reagir(coin, 60)
    }
    vivre(0.3)
    comparer('touché')
    ancien.definirVoyageurs(0)
    neuf.vie.definirVoyageurs(0)
    vivre(0.7)
    expect(neuf.vie.voyageursEnMontee()).toBeGreaterThan(0)
    comparer('quand les voyageurs montent')
    vivre(3)
    expect(neuf.vie.voyageursVisibles()).toBe(0)
    comparer('quai vide')
  })

  it('la vache posée par l’enfant saute quand on la touche, seule : le troupeau de la ferme ne bouge pas', () => {
    const p = monter()
    const hauteur = (nom: string) => {
      const m = p.maillages.find((m) => m.name === nom)!
      m.computeWorldMatrix(true)
      return m.getAbsolutePosition().y
    }
    p.vie.reagir('vache', 60)
    for (let i = 0; i < 6; i++) p.animer(0.05)
    expect(hauteur('vaches')).toBeGreaterThan(20 * U)
    expect(hauteur('betes')).toBe(0)
    expect(p.vie.mouvements().betes, 'la sonde le dit').toBeGreaterThan(20)
    for (let i = 0; i < 40; i++) p.animer(0.05)
    expect(hauteur('vaches')).toBe(0)
  })

  it('dans la vue d’aujourd’hui aussi, elle saute', () => {
    const pays = creerPays([{ genre: 'animal', x: 0, y: 0, cap: 0, rayon: 40, variante: 0 }], new THREE.Vector3(), 600)
    const haut = () => new THREE.Box3().setFromObject(pays.groupe.getObjectByName('vaches')!).min.y
    expect(haut()).toBeCloseTo(0, 3)
    pays.reagir('vache', 60)
    for (let i = 1; i <= 6; i++) pays.animer(i * 0.05, 0.05)
    expect(haut()).toBeGreaterThan(20)
  })

  it('reste immobile avec « moins d’animations », même touché ; chacun est quand même à sa place', () => {
    const calme = monter({ calme: true })
    const palette = new Map<string, string>()
    const avant = empreinte(relever(calme.maillages, palette))
    for (const coin of ['ferme', 'vache', 'moulin', 'etang'] as const) calme.vie.reagir(coin)
    for (let i = 0; i < 40; i++) calme.animer(0.05)
    expect(empreinte(relever(calme.maillages, palette))).toBe(avant)
    const vivant = monter()
    for (let i = 0; i < 40; i++) vivant.animer(0.05)
    expect(empreinte(relever(vivant.maillages, palette)), 'le témoin').not.toBe(avant)
  })

  it('le jour, les collines sont peintes moins vives que leur vert : c’est le pré qu’on voit d’abord', () => {
    const vive = (c: readonly number[]) => (Math.max(...c) - Math.min(...c)) / Math.max(...c)
    const c = monter().maillages.find((m) => m.name === 'lointain')!.getVerticesData(VertexBuffer.ColorKind)!
    const verts = Array.from({ length: c.length / 4 }, (_, i) => [...c.slice(i * 4, i * 4 + 3)]).filter(([r, v, b]) => v! > r! * 1.05 && v! > b! * 1.05)
    expect(verts.length).toBeGreaterThan(1000)
    const vert = Math.min(...['#5fb060', '#6cbd68', '#4fa458'].map((t) => vive(lineaire(t).asArray())))
    expect(Math.max(...verts.map(vive))).toBeLessThan(vert * 0.9)
  })

  it('coûte peu : tout ce qui ne bouge pas tient en neuf objets, quel que soit le nombre de décors', () => {
    const p = monter()
    expect(p.maillages.filter((m) => m.parent === null).length).toBeLessThanOrEqual(9)
    expect(p.maillages.length).toBeLessThanOrEqual(26)
  })
})

it('un passage à niveau posé à la main habille sa droite, et l’image lui fait place', () => {
  const poses = situerAvec([{ genre: 'passage', x: 0, y: 0, rang: 5, variante: 0 }], OVALE, cat, 40).map((d) => d.decor)
  expect(poses).toHaveLength(1)
  expect(piecesPosees(OVALE, cat)).toHaveLength(0)
  const [route] = piecesPosees(OVALE, cat, poses.map((d) => ({ ...d, z: 0 })))
  expect(route).toMatchObject({ habit: 'passage', pose: { x: poses[0]!.x, y: poses[0]!.y } })
  expect(coinsDesPieces([route!], 40).length).toBeGreaterThan(0)
})

describe('le doigt dans le paysage', () => {
  const reperes = [{ niveau: 'betes', point: 0 }, { niveau: 'moulin', point: 50 }, { niveau: 'maison', point: 100 }, { niveau: 'quai', point: 200 }, { niveau: 'etang', point: -1 }, { niveau: 'animal', point: 300 }]
  const viserA = (x: number, gare = false) => viser(x, 0, reperes, (p, rayon) => (p < 0 ? null : { x: p, y: 0, rayon: rayon / 10 }), gare)

  it('touche le coin le mieux visé, avec une cible large comme un doigt même vue de loin', () => {
    expect(viserA(0)).toBe('ferme')
    expect(viserA(20)).toBe('ferme')
    expect(viserA(28)).toBe('moulin')
    expect(viserA(81)).toBe('moulin')
    expect(viserA(83)).toBeNull()
  })

  it('la vache posée par l’enfant répond comme celles de la ferme', () => {
    expect(viserA(300)).toBe('vache')
    expect(viserA(325)).toBe('vache')
    expect(viserA(340)).toBeNull()
  })

  it('la gare ne répond que si le train peut s’y arrêter ; ce qui est derrière l’œil, jamais', () => {
    expect(viserA(200)).toBeNull()
    expect(viserA(200, true)).toBe('gare')
    expect(viserA(-40)).toBeNull()
  })

  it('vu de loin, le saut grandit pour faire vingt pixels', () => {
    expect(sautVu(100)).toBe(20)
    expect(sautVu(25)).toBe(80)
    expect(sautVu(0)).toBe(2000)
  })
})

describe('le jour et la nuit, dans une même scène', () => {
  /** Tout ce que l'heure change dans le pays, objet par objet. */
  const heure = (p: ReturnType<typeof monter>, scene: Scene) => {
    const m = (x: Mesh) => x.material as PBRMaterial
    return {
      objets: scene.meshes.length,
      sommets: p.maillages.map((x) => cle(Array.from(x.getVerticesData(VertexBuffer.ColorKind) ?? []))),
      nuages: p.maillages.filter((x) => x.name === 'nuages').map((x) => [m(x).albedoColor.toHexString(), m(x).emissiveColor.toHexString(), m(x).directIntensity]),
      astre: (scene.getMeshByName('astre') as Mesh).getVerticesData(VertexBuffer.PositionKind)!.slice(0, 3).map((v) => Math.round(v)),
    }
  }
  const ouvrir = (nuit: boolean) => {
    const scene = new Scene(moteur)
    const pays = creerPaysage(scene, { ...OPTIONS, nuit })
    return { scene, pays, lire: () => heure(pays, scene) }
  }

  it('la nuit qui tombe donne le même pays qu’une vue ouverte la nuit, et le jour revient tel quel', () => {
    const [jour, nuit, essai] = [ouvrir(false).lire(), ouvrir(true).lire(), ouvrir(false)]
    for (const k of ['sommets', 'nuages', 'astre'] as const) expect(nuit[k], k).not.toEqual(jour[k])
    essai.pays.definirNuit(true)
    expect(essai.lire()).toEqual(nuit)
    essai.pays.definirNuit(false)
    expect(essai.lire()).toEqual(jour)
  })

  it('la lune reste au fond du ciel, à l’échelle déjà donnée', () => {
    const { scene, pays } = ouvrir(false)
    pays.eloigner(3)
    pays.definirNuit(true)
    expect(scene.getMeshByName('astre')!.scaling.x).toBe(3)
  })
})
