import { afterAll, describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { creerCabine, regardDuQuai, REGARD } from '../../src/babylon/cabine'
import { OEIL } from '../../src/babylon/poste'
import { creerTrain, type OptionsTrain } from '../../src/babylon/train'
import { construireLocomotive } from '../../src/babylon/vehicules'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { D, DESCEND, G, L, MONTE } from '../../src/domaine/formes'
import { MATERIEL_VIDE } from '../../src/domaine/materiel'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { U } from '../../src/jeu/rendu/outils'

vi.mock('../../src/jeu/rendu/textures', async (original) => ({ ...(await original<object>()), bouffee: () => null }))

const cat = indexer(catalogue(COTES_DEFAUT))
const moteur = new NullEngine()
afterAll(() => moteur.dispose())
const circuit = (...elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
const fois = (e: Element, n: number) => Array<Element>(n).fill(e)
const OPTIONS: OptionsTrain = { modele: 'electrique', materiel: MATERIEL_VIDE, nuit: false, penche: true, secousses: false, fumee: false }

function monter(c: Circuit, o: Partial<OptionsTrain> = {}, aspect = 0.7) {
  const scene = new Scene(moteur)
  const train = creerTrain(scene, c, cat, { ...OPTIONS, ...o })!
  const cabine = creerCabine(scene, train, o.modele ?? 'electrique', { aspect: () => aspect })
  return { scene, train, cabine }
}
const local = (t: ReturnType<typeof monter>, p: Vector3) => Vector3.TransformCoordinates(p, t.train.vehicules[0]!.racine.computeWorldMatrix(true).clone().invert()).scale(1 / U)

describe('dans la locomotive de la nouvelle vue', () => {
  it('l’œil est à la place du conducteur, et regarde devant, l’horizon dans le haut de l’image', () => {
    const t = monter(circuit(L, L, L, L))
    t.cabine.placer(1 / 30)
    const [ox, oy, oz] = OEIL.electrique
    const oeil = local(t, t.cabine.camera.position)
    expect(oeil.x).toBeCloseTo(oz, 0)
    expect(oeil.y).toBeCloseTo(oy, 0)
    expect(oeil.z).toBeCloseTo(ox, 0)
    t.cabine.camera.getViewMatrix(true)
    expect(local(t, t.cabine.camera.getTarget()).x).toBeGreaterThan(100)
    expect(t.cabine.horizon).toBeGreaterThan(0.2)
    expect(t.cabine.horizon).toBeLessThan(0.36)
    expect((t.cabine.camera.fov * 180) / Math.PI).toBeCloseTo(68)
  })

  it('debout sur un téléphone, le capot monte au-dessus des commandes qui couvrent le bas', () => {
    const t = monter(circuit(L, L, L, L), {}, 0.7)
    t.cabine.placer(1 / 30)
    // Le bord du capot, 26,5° sous l’axe de la locomotive, en part de l’image comptée d’en bas.
    const pique = Math.atan((0.5 - t.cabine.horizon) * 2 * Math.tan(t.cabine.camera.fov / 2))
    const capot = 0.5 - Math.tan((26.5 * Math.PI) / 180 - pique) / Math.tan(t.cabine.camera.fov / 2) / 2
    expect(capot).toBeGreaterThan(0.34)
    expect(capot).toBeLessThan(0.45)
  })

  it('en vue douce, l’image s’élargit et l’horizon ne bouge plus dans les rampes', () => {
    const t = monter(circuit(L, L, MONTE, DESCEND, L, L))
    const horizons = (douce: boolean) => {
      t.cabine.definirDouce(douce)
      const vus: number[] = []
      t.train.definirAllure('vite')
      for (let i = 0; i < 240; i++) {
        t.train.avancer(1 / 30)
        t.cabine.placer(1 / 30)
        vus.push(t.cabine.horizon)
      }
      return Math.max(...vus) - Math.min(...vus)
    }
    expect(horizons(false)).toBeGreaterThan(0.05)
    expect(horizons(true)).toBeLessThan(0.001)
    expect((t.cabine.camera.fov * 180) / Math.PI).toBeCloseTo(80)
  })

  it('à la vapeur, on se penche à la fenêtre du côté de la courbe', () => {
    for (const [courbe, cote] of [[G, 1], [D, -1]] as const) {
      const t = monter(circuit(...fois(courbe, 8)), { modele: 'vapeur' })
      for (let i = 0; i < 60; i++) t.cabine.placer(1 / 30)
      // La gauche de la locomotive est vers +z dans son repère.
      expect(local(t, t.cabine.camera.position).z * cote).toBeGreaterThan(12)
    }
  })

  it('le montant, le linteau et le rebord de bois encadrent la vue sans boucher son milieu', () => {
    const t = monter(circuit(L, L, L, L))
    t.cabine.placer(1 / 30)
    const cadre = t.scene.getMeshByName('cadre-de-cabine')!
    expect(cadre.parent).toBe(t.cabine.camera)
    const p = cadre.getVerticesData(VertexBuffer.PositionKind)!
    expect(p.length).toBeGreaterThan(0)
    for (let i = 0; i < p.length; i += 3) expect(Math.abs(p[i]!) >= 0.84 || Math.abs(p[i + 1]!) >= 0.8, `${p[i]},${p[i + 1]}`).toBe(true)
    cadre.computeWorldMatrix(true)
    expect(t.scene.meshes.filter((m) => m.name === 'cadre-de-cabine')).toHaveLength(1)
  })
})

describe('le coup d’œil vers le quai', () => {
  const quai = (s: Partial<Parameters<typeof regardDuQuai>[1]> = {}) => ({ dt: 0.1, ecart: 0, vitesse: 0, montes: 0, attendent: 0, ...s })
  const depart = { aVoir: 0, part: 0, montes: 0, vitesse: 0 }

  it('des voyageurs montent : on tourne la tête, on la garde un moment, puis on regarde la voie', () => {
    let s = regardDuQuai(depart, quai({ montes: 2 }))
    expect(s.part).toBeGreaterThan(0)
    for (let t = 0; t < REGARD / 2; t += 0.1) s = regardDuQuai(s, quai({ montes: 2 }))
    expect(s.part).toBe(1)
    for (let t = 0; t < REGARD; t += 0.1) s = regardDuQuai(s, quai({ montes: 2 }))
    expect(s.part).toBe(0)
  })

  it('il freine devant le quai où l’on attend : la tête se tourne déjà', () => {
    const s = regardDuQuai({ ...depart, vitesse: 100 }, quai({ ecart: -40, vitesse: 90, attendent: 2 }))
    expect(s.part).toBeGreaterThan(0)
  })

  it('il passe sans s’arrêter, ou repart : on regarde devant', () => {
    expect(regardDuQuai({ ...depart, vitesse: 150 }, quai({ ecart: -40, vitesse: 150, attendent: 2 })).part).toBe(0)
    expect(regardDuQuai({ aVoir: 2, part: 1, montes: 2, vitesse: 10 }, quai({ montes: 2, vitesse: 30 })).part).toBeLessThan(1)
  })
})

describe('le train de la nouvelle vue', () => {
  it('roule avec ses finitions de bois : les roues ont leur disque et leur vis', () => {
    const t = monter(circuit(L, L, L, L))
    const nue = construireLocomotive('electrique').roues[0]!.forme.positions.length / 3
    const roues = t.scene.meshes.filter((m) => m.name.startsWith('roue-'))
    expect(roues.length).toBeGreaterThan(0)
    for (const m of roues) expect(m.getTotalVertices()).toBeGreaterThan(nue)
  })

  it('en vue douce, il ne penche pas, ne tressaute pas et « Vite » va moins vite', () => {
    const t = monter(circuit(...fois(G, 8)), { secousses: true })
    const rouler = (douce: boolean) => {
      t.train.definirDouce(douce)
      t.train.definirAllure('vite')
      for (let i = 0; i < 300; i++) t.train.avancer(1 / 30)
      return { vitesse: t.train.vitesse, penche: Math.abs(t.train.vehicules[0]!.caisse.rotation.x), saut: Math.abs(t.train.vehicules[0]!.caisse.position.y) }
    }
    const ordinaire = rouler(false)
    expect(ordinaire.penche).toBeGreaterThan(0)
    const douce = rouler(true)
    expect(douce.vitesse).toBeLessThan(ordinaire.vitesse - 20)
    expect(douce.penche).toBeLessThan(0.001)
    expect(douce.saut).toBe(0)
  })
})

describe('le cadran de la cabine', () => {
  it('se tient en bas à droite, et son aiguille monte avec la vitesse', () => {
    const t = monter(circuit(...fois(G, 8)))
    t.cabine.placer(1 / 30)
    const cadran = t.scene.getMeshByName('cadran-de-cabine')!
    const aiguille = t.scene.getMeshByName('aiguille-de-cabine')!
    expect(cadran.parent).toBe(t.cabine.camera)
    expect(cadran.position.x).toBeGreaterThan(0)
    expect(cadran.position.y).toBeLessThan(0)
    const arret = aiguille.rotation.z
    t.train.definirAllure('vite')
    for (let i = 0; i < 200; i++) t.train.avancer(1 / 30)
    t.cabine.placer(1 / 30)
    // L'aiguille tourne dans le sens d'une montre.
    expect(arret - aiguille.rotation.z).toBeGreaterThan(1.5)
  })
})

describe('les roues finies', () => {
  it('n’ont leur bois que du côté du dehors : à gauche comme à droite, on le voit, sans le payer deux fois', () => {
    const t = monter(circuit(L, L, L, L))
    const roues = t.train.vehicules.flatMap((v) => v.roues)
    expect(roues.length).toBeGreaterThan(0)
    for (const { noeud } of roues) {
      const [mesh] = noeud.getChildMeshes()
      // La face travaillée de la forme est vers +z : à droite de la voie, elle est retournée.
      expect(mesh!.rotation.y).toBeCloseTo(noeud.position.z < 0 ? Math.PI : 0)
    }
    expect(roues.some((r) => r.noeud.position.z < 0)).toBe(true)
  })
})
