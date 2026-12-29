import { afterAll, describe, expect, it } from 'vitest'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { creerTrain, type OptionsTrain } from '../../src/babylon/train'
import { construireLocomotive, construireWagon } from '../../src/babylon/vehicules'
import { coinsDesPieces, habiller, piecesPosees } from '../../src/babylon/voie'
import { echantillonner, type Circuit, type Element } from '../../src/domaine/circuit'
import { D, DESCEND, G, L, MONTE } from '../../src/domaine/formes'
import { LOCOMOTIVES } from '../../src/domaine/locomotives'
import { MATERIEL_VIDE } from '../../src/domaine/materiel'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { U } from '../../src/jeu/rendu/outils'
import { CREUX } from '../../src/jeu/rendu/voie'

const cat = indexer(catalogue(COTES_DEFAUT))
const moteur = new NullEngine()
afterAll(() => moteur.dispose())
const circuit = (...elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
const fois = (e: Element, n: number) => Array<Element>(n).fill(e)
const ROND = circuit(...fois(G, 8))
const PONT = circuit(L, L, MONTE, DESCEND, L, L)

const OPTIONS: OptionsTrain = { modele: 'electrique', materiel: MATERIEL_VIDE, nuit: false, penche: true, secousses: false, fumee: false }
const monter = (c: Circuit, o: Partial<OptionsTrain> = {}) => creerTrain(new Scene(moteur), c, cat, { ...OPTIONS, ...o })!
type Train = ReturnType<typeof monter>
/** Avance par petits pas jusqu'à cette distance. */
const aller = (t: Train, jusqua: number) => {
  t.definirAllure('doucement')
  for (let i = 0; i < 5000 && t.distance < jusqua; i++) t.avancer(0.02)
}
const lieu = (n: TransformNode) => {
  n.computeWorldMatrix(true)
  return n.getAbsolutePosition().scale(1 / U)
}
/** Le bout d'un vecteur attaché au véhicule, dans la scène. */
const vers = (n: TransformNode, v: Vector3) => Vector3.TransformNormal(v, n.computeWorldMatrix(true))

describe('le train de la nouvelle vue', () => {
  it('part et s’arrête en douceur, et ses roues tournent d’autant qu’il avance, petites ou grandes', () => {
    const t = monter(ROND, { modele: 'vapeur' })
    t.avancer(0.1)
    expect([t.vitesse, t.distance]).toEqual([0, 0])
    t.definirAllure('doucement')
    t.avancer(0.1)
    expect(t.vitesse).toBeGreaterThan(0)
    expect(t.vitesse).toBeLessThan(40)
    aller(t, 200)
    const [loco] = t.vehicules
    expect(new Set(loco!.roues.map((r) => r.rayon)).size).toBe(2)
    for (const r of loco!.roues) expect(-r.noeud.rotation.z * r.rayon).toBeCloseTo(t.distance, 6)
    t.definirAllure('arret')
    for (let i = 0; i < 100; i++) t.avancer(0.05)
    const fin = t.distance
    t.avancer(0.05)
    expect([t.vitesse, t.distance]).toEqual([0, fin])
  })

  it('les roues restent au fond des rainures, à plat, en courbe et sur les pentes', () => {
    for (const c of [circuit(L, L, L, L), ROND, PONT]) {
      const rail = echantillonner(c, cat, 2).map((p) => ({ x: p.x, y: p.y, z: p.z + CREUX }))
      const t = monter(c)
      for (const d of [180, 330, 420, 510]) {
        aller(t, d)
        const { racine, roues } = t.vehicules[0]!
        for (const r of roues) {
          const bas = lieu(r.noeud).subtract(vers(racine, new Vector3(0, r.rayon, 0)))
          const loin = (p: { x: number; y: number }) => Math.hypot(p.x - bas.x, p.y - bas.z)
          const dessous = rail.reduce((m, p) => (loin(p) < loin(m) ? p : m))
          expect(Math.abs(bas.y - dessous.z), `à ${d}`).toBeLessThan(c === PONT ? 3 : 0.01)
        }
      }
    }
  })

  it('il lève le nez dans la montée et pique dans la descente', () => {
    const t = monter(PONT)
    const nez = () => vers(t.vehicules[0]!.racine, new Vector3(1, 0, 0)).y
    const vus: number[] = []
    for (let d = 0; d < 1200; d += 40) {
      aller(t, d)
      vus.push(nez())
    }
    const [haut, bas] = [vus.indexOf(Math.max(...vus)), vus.indexOf(Math.min(...vus))]
    expect(vus[haut]).toBeGreaterThan(0.2)
    expect(vus[bas]).toBeLessThan(-0.2)
    expect(haut).toBeLessThan(bas)
  })

  it('il regarde où il va, wagons derrière, et penche vers l’intérieur de la courbe, à gauche comme à droite', () => {
    for (const [virage, sens] of [[G, 1], [D, -1]] as const) {
      const t = monter(circuit(...fois(virage, 8)))
      aller(t, 400)
      const [loco, wagon] = t.vehicules
      const avant = lieu(loco!.racine)
      const cap = vers(loco!.racine, new Vector3(1, 0, 0))
      expect(Vector3.Dot(lieu(wagon!.racine).subtract(avant), cap)).toBeLessThan(-40)
      t.avancer(0.02)
      expect(Vector3.Dot(lieu(loco!.racine).subtract(avant), cap)).toBeGreaterThan(1)
      // Le haut de la caisse part du côté du centre : à gauche (+z du véhicule) quand la voie tourne à gauche.
      const dessus = vers(loco!.caisse, new Vector3(0, 1, 0))
      expect(sens * Vector3.Dot(dessus, vers(loco!.racine, new Vector3(0, 0, 1)))).toBeGreaterThan(0.02)
    }
    const calme = monter(ROND, { penche: false })
    aller(calme, 400)
    expect(calme.vehicules[0]!.caisse.rotation.x).toBe(0)
  })

  it('il montre tous les véhicules comptés, et ne dessine deux fois ni une roue ni un wagon pareil', () => {
    const long = circuit(...fois(L, 8))
    const t = monter(long, { modele: 'vapeur', materiel: { locomotive: 1, wagon: 4, voiture: 2 } })
    expect(t.vehicules.map((v) => v.genre)).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'wagon', 'voiture', 'voiture'])
    const roues = t.maillages.filter((m) => m.name.startsWith('roue'))
    expect(roues).toHaveLength(8 + 6 * 4)
    // Une grande roue, une petite, une de wagon.
    expect(roues.filter((m) => m instanceof Mesh)).toHaveLength(3)
    expect(t.maillages.filter((m) => m instanceof Mesh && m.name.startsWith('caisse')).length).toBeLessThan(t.maillages.filter((m) => m.name.startsWith('caisse')).length)
  })

  it('dans les huit trains, les roues et les caisses sont celles du modèle, dernière cabine tournée comprise', () => {
    for (const l of LOCOMOTIVES) {
      const t = monter(circuit(...fois(L, 10)), { modele: l.id })
      aller(t, 1200)
      expect(t.vehicules, l.nom).toHaveLength(1 + l.voitures)
      t.maillages.forEach((m) => m.computeWorldMatrix(true))
      const bout = (genre: 'min' | 'max', racine: TransformNode) => {
        const xs = racine.getChildMeshes().map((m: AbstractMesh) => m.getBoundingInfo().boundingBox[genre === 'min' ? 'minimumWorld' : 'maximumWorld'].x / U)
        return Math[genre](...xs)
      }
      t.vehicules.forEach((v, i) => {
        const forme = i === 0 ? construireLocomotive(l.id) : construireWagon(l.id, i - 1, v.genre as 'wagon' | 'voiture')
        const triangles = (ms: AbstractMesh[]) => ms.reduce((s, m) => s + m.getTotalIndices() / 3, 0)
        expect(triangles(v.caisse.getChildMeshes()), `${l.nom}, ${i}`).toBe(forme.caisse.reduce((s, lot) => s + lot.positions.length / 9, 0))
        expect(v.roues, `${l.nom}, ${i}`).toHaveLength(forme.roues.length)
      })
      for (let i = 1; i < t.vehicules.length; i++) {
        const jeu = bout('min', t.vehicules[i - 1]!.racine) - bout('max', t.vehicules[i]!.racine)
        expect(jeu, `${l.nom}, ${i}`).toBeGreaterThan(0.8)
        expect(jeu, `${l.nom}, ${i}`).toBeLessThan(8.2)
      }
    }
  })

  it('sans voie, pas de train, et rien ne casse', () => {
    expect(creerTrain(new Scene(moteur), circuit(), cat, OPTIONS)).toBeNull()
  })
})

describe('les pièces particulières de la nouvelle vue', () => {
  const sommets = (piece: string) => {
    const c = circuit(L, { piece })
    const m = habiller(new Scene(moteur), piecesPosees(c, cat), 40)!
    const p = m.getVerticesData(VertexBuffer.PositionKind)!
    return Array.from({ length: p.length / 3 }, (_, i) => ({ x: p[3 * i]! / U, h: p[3 * i + 1]! / U, y: p[3 * i + 2]! / U }))
  }

  it('la barrière, la clochette et l’aiguillage sont du bon côté du rail', () => {
    // La voie va vers +x : la droite du train est vers y négatif.
    const moyen = (l: { y: number }[]) => l.reduce((s, p) => s + p.y, 0) / l.length
    expect(moyen(sommets('clochette-brio'))).toBeLessThan(-20)
    expect(moyen(sommets('aiguillage-gauche'))).toBeGreaterThan(5)
    expect(moyen(sommets('aiguillage-droit'))).toBeLessThan(-5)
    const long = cat.get('droite-longue')!.longueur!
    for (const p of sommets('pont-arcs')) expect(p.x).toBeGreaterThanOrEqual(long - 0.01)
  })

  it('aucune ne bouche les rainures où passent les roues', () => {
    const vues = [...cat.values()].filter((t) => t.habit)
    for (const { id } of vues) {
      const dessus = Math.max(0, ...sommets(id).filter((p) => Math.abs(p.y) < 19).map((p) => p.h))
      expect(dessus, id).toBeLessThanOrEqual(8.01)
    }
  })

  it('toutes tiennent dans l’image : ses coins entourent la route et la plaque, tournées ou non', () => {
    for (const { id } of [...cat.values()].filter((t) => t.habit)) {
      for (const avant of [[], [G], [D, D]]) {
        const pieces = piecesPosees(circuit(...avant, { piece: id }), cat)
        const coins = coinsDesPieces(pieces, 40).map((v) => v.scale(1 / U))
        const p = habiller(new Scene(moteur), pieces, 40)!.getVerticesData(VertexBuffer.PositionKind)!
        for (const axe of ['x', 'z'] as const) {
          const vus = coins.map((v) => v[axe])
          const rang = axe === 'x' ? 0 : 2
          for (let i = 0; i < p.length; i += 3) {
            expect(p[i + rang]! / U, id).toBeGreaterThan(Math.min(...vus) - 0.01)
            expect(p[i + rang]! / U, id).toBeLessThan(Math.max(...vus) + 0.01)
          }
        }
      }
    }
  })

  it('un circuit sans pièce particulière n’ajoute rien', () => {
    expect(habiller(new Scene(moteur), piecesPosees(ROND, cat), 40)).toBeNull()
  })
})
