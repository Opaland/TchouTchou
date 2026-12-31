import { afterAll, describe, expect, it, vi } from 'vitest'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Scene } from '@babylonjs/core/scene'
import { finirLocomotive, finirWagon } from '../../src/babylon/finitions'
import { creerTrain, poserSur, sousLaLune, type OptionsTrain } from '../../src/babylon/train'
import { construireLocomotive, construireWagon } from '../../src/babylon/vehicules'
import { coinsDesPieces, habiller, piecesPosees } from '../../src/babylon/voie'
import { echantillonner, longueurTotale, type Circuit, type Element } from '../../src/domaine/circuit'
import { creerParcours } from '../../src/domaine/conduite'
import { D, DESCEND, G, L, MONTE } from '../../src/domaine/formes'
import { locomotive, LOCOMOTIVES, type ModeleLoco } from '../../src/domaine/locomotives'
import { longueurTrain, MATERIEL_VIDE } from '../../src/domaine/materiel'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { trainSurLaVoie } from '../../src/domaine/trajet'
import { lineaire, U } from '../../src/jeu/rendu/outils'
import { trainFiche } from '../../src/jeu/rendu/train-fiche'
import { CREUX } from '../../src/jeu/rendu/voie'

// Ici, pas de canevas pour dessiner l'image d'une bouffée : le panache se juge sans elle.
vi.mock('../../src/jeu/rendu/textures', async (original) => ({ ...(await original<object>()), bouffee: () => null }))

const cat = indexer(catalogue(COTES_DEFAUT))
/** Le véhicule tel que la nouvelle vue le montre : sa forme, et les finitions de bois. */
const dessinee = (modele: ModeleLoco, i: number, genre: string) => (i === 0 ? finirLocomotive(modele, construireLocomotive(modele)) : finirWagon(construireWagon(modele, i - 1, genre as 'wagon' | 'voiture')))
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
/** Les teintes écrites dans les sommets, telles que les lit la carte graphique. */
const ecrite = (c: readonly number[]) => c.map((v) => v.toFixed(3)).join()
const teintesDe = (ms: readonly AbstractMesh[]) => new Set(ms.flatMap((m) => {
  const c = m.getVerticesData(VertexBuffer.ColorKind) ?? []
  return Array.from({ length: c.length / 4 }, (_, i) => ecrite([c[4 * i]!, c[4 * i + 1]!, c[4 * i + 2]!]))
}))
const attendues = (teintes: readonly string[]) => new Set(teintes.map((t) => ecrite(lineaire(t).asArray())))
/** L'écart entre la normale écrite et celle de la face, 1 quand elles se confondent : le pire sommet de l'objet. Au bord d'une pièce tournée, elle s'en écarte beaucoup, sans jamais regarder dedans. */
const pireNormale = (m: AbstractMesh) => {
  const [p, n] = [m.getVerticesData(VertexBuffer.PositionKind)!, m.getVerticesData(VertexBuffer.NormalKind)!]
  const faces: number[] = []
  VertexData.ComputeNormals(p, m.getIndices()!, faces)
  let pire = 1
  for (let i = 0; i < p.length; i += 3) pire = Math.min(pire, n[i]! * faces[i]! + n[i + 1]! * faces[i + 1]! + n[i + 2]! * faces[i + 2]!)
  return pire
}

describe('le train de la nouvelle vue', () => {
  it('il siffle : la locomotive seule sursaute, puis retombe ; sans secousses ni fumée, rien ne bouge', () => {
    const t = monter(ROND, { secousses: true })
    t.siffler()
    t.avancer(0.15)
    expect(t.sursaute).toBe(true)
    expect(t.vehicules[0]!.caisse.position.y / U).toBeGreaterThan(2)
    expect(t.vehicules[1]!.caisse.position.y / U).toBeLessThan(0.5)
    t.avancer(0.3)
    t.avancer(0.01)
    expect(t.sursaute).toBe(false)
    expect(t.vehicules[0]!.caisse.position.y / U).toBeLessThan(0.5)
    const calme = monter(ROND)
    calme.siffler()
    calme.avancer(0.15)
    expect(calme.sursaute).toBe(false)
    expect(calme.vehicules[0]!.caisse.position.y).toBe(0)
  })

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

  it('la bielle de la vapeur suit le bouton de ses grandes roues, dans la nouvelle vue comme dans le jeu', () => {
    const bouton = (roue: TransformNode, bielle: TransformNode) => {
      const [r, b] = [lieu(roue), lieu(bielle)]
      return { ecart: b.subtract(r), vers: vers(roue, Vector3.Up()) }
    }
    const verifier = (roue: TransformNode, bielle: TransformNode, nom: string) => {
      const { ecart, vers } = bouton(roue, bielle)
      ecart.z = 0
      expect(ecart.length(), nom).toBeGreaterThan(2)
      expect(Vector3.Dot(ecart.normalize(), vers.normalize()), nom).toBeCloseTo(1, 4)
    }
    const t = monter(circuit(...fois(L, 8)), { modele: 'vapeur' })
    for (const jusqua of [0, 5, 17, 31]) {
      aller(t, jusqua)
      verifier(t.vehicules[0]!.roues[1]!.noeud, t.vehicules[0]!.bielle!.noeud, `nouvelle vue à ${jusqua} mm`)
    }
    expect(t.vehicules.slice(1).every((v) => v.bielle === null)).toBe(true)

    const [loco] = trainFiche(new Scene(moteur), 'vapeur', ['locomotive', 'wagon'])
    const noeuds = loco!.racine.getChildTransformNodes()
    const [roue, bielle] = [noeuds.filter((n) => n.name === 'roue')[1]!, noeuds.find((n) => n.name === 'bielle')!]
    for (const pas of [0, 0.7, 1.3, -0.4]) {
      loco!.rouler(pas)
      verifier(roue, bielle, `jeu, ${pas} cm plus loin`)
    }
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
        const forme = dessinee(l.id, i, v.genre)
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

  it('chaque véhicule porte ses teintes, et les wagons alternent les deux leurs', () => {
    for (const { id, nom } of LOCOMOTIVES) {
      const t = monter(circuit(...fois(L, 10)), { modele: id, materiel: { locomotive: 1, wagon: 2, voiture: 0 } })
      t.vehicules.forEach((v, i) => {
        const forme = dessinee(id, i, v.genre)
        const peints = forme.caisse.filter((lot) => !lot.matiere).flatMap((lot) => lot.teintes)
        expect(teintesDe(v.caisse.getChildMeshes()), `${nom}, ${i}`).toEqual(attendues(peints))
        expect(teintesDe(v.roues.flatMap((r) => r.noeud.getChildMeshes())), `${nom}, roues ${i}`).toEqual(attendues(forme.roues.flatMap((r) => r.forme.teintes)))
      })
    }
    const t = monter(ROND, { modele: 'vapeur', materiel: { locomotive: 1, wagon: 4, voiture: 0 } })
    const [un, deux] = locomotive('vapeur').wagons.map((c) => ecrite(lineaire(c).asArray()))
    const vues = t.vehicules.slice(1).map((v) => teintesDe(v.caisse.getChildMeshes()))
    expect(vues.map((v) => [v.has(un!), v.has(deux!)])).toEqual([[true, false], [false, true], [true, false], [false, true]])
  })

  it('chaque face est éclairée du côté qu’elle regarde', () => {
    for (const { id, nom } of LOCOMOTIVES) for (const m of monter(circuit(...fois(L, 10)), { modele: id }).maillages) expect(pireNormale(m), `${nom}, ${m.name}`).toBeGreaterThan(0.1)
  })

  it('la fumée sort en marche et pas à l’arrêt, juste au-dessus de la locomotive', () => {
    const t = monter(ROND, { modele: 'vapeur', fumee: true })
    const [loco] = t.vehicules
    const scene = loco!.racine.getScene()
    expect(scene.particleSystems).toHaveLength(1)
    const [panache] = scene.particleSystems
    expect(panache!.emitRate).toBe(0)
    aller(t, 300)
    expect(panache!.emitRate).toBeGreaterThan(5)
    // Dans le repère de la locomotive : au-dessus de sa caisse, vers l'avant, au milieu.
    const bouche = lieu(panache!.emitter as AbstractMesh).subtract(lieu(loco!.racine))
    const vu = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)].map((axe) => Vector3.Dot(bouche, vers(loco!.caisse, axe)))
    expect(vu[0]).toBeCloseTo(25, 0)
    expect(vu[1]).toBeCloseTo(45, 0)
    expect(vu[2]).toBeCloseTo(0, 0)
    t.definirAllure('arret')
    for (let i = 0; i < 100; i++) t.avancer(0.05)
    expect(panache!.emitRate).toBe(0)
    t.detruire()
    expect(scene.particleSystems).toHaveLength(0)
    // Ni sans cheminée, ni quand on n'en veut pas.
    for (const o of [{ modele: 'electrique', fumee: true }, { modele: 'vapeur', fumee: false }] as const) expect(monter(ROND, o).vehicules[0]!.racine.getScene().particleSystems).toHaveLength(0)
  })

  it('du jour à la nuit et retour, un seul panache : celui d’avant est rendu', () => {
    const t = monter(ROND, { modele: 'vapeur', fumee: true })
    const scene = t.vehicules[0]!.racine.getScene()
    for (let i = 0; i < 6; i++) {
      const avant = scene.particleSystems[0]
      t.definirNuit(i % 2 === 0)
      expect(scene.particleSystems).toHaveLength(1)
      expect(scene.particleSystems[0]).not.toBe(avant)
    }
    t.detruire()
  })

  it('la caisse tressaute en roulant, jamais à l’arrêt ni quand on n’en veut pas', () => {
    const suivre = (secousses: boolean) => {
      const t = monter(circuit(...fois(L, 10)), { secousses })
      const { caisse } = t.vehicules[0]!
      expect([caisse.position.y, caisse.rotation.z].map(Math.abs)).toEqual([0, 0])
      t.definirAllure('vite')
      const vus = Array.from({ length: 200 }, () => {
        t.avancer(0.02)
        return [caisse.position.y / U, caisse.rotation.z] as const
      })
      const large = (k: 0 | 1) => Math.max(...vus.map((v) => v[k])) - Math.min(...vus.map((v) => v[k]))
      t.definirAllure('arret')
      for (let i = 0; i < 100; i++) t.avancer(0.05)
      expect([caisse.position.y, caisse.rotation.z].map(Math.abs)).toEqual([0, 0])
      return [large(0), large(1)]
    }
    const [haut, tangue] = suivre(true)
    // Un frémissement, pas un saut : moins d'un millimètre, moins de deux degrés.
    expect(haut).toBeGreaterThan(0.4)
    expect(haut).toBeLessThan(1)
    expect(tangue).toBeGreaterThan(0.01)
    expect(tangue).toBeLessThan(0.035)
    expect(suivre(false)).toEqual([0, 0])
  })

  it('le plan compte les mêmes véhicules que le relief, sur une boucle comme sur une voie ouverte', () => {
    const vus = new Set<number>()
    for (const c of [ROND, PONT, circuit(...fois(L, 10))]) {
      for (const materiel of [MATERIEL_VIDE, { locomotive: 2, wagon: 0, voiture: 0 }, { locomotive: 1, wagon: 9, voiture: 3 }]) {
        for (const { id } of LOCOMOTIVES) {
          const plan = trainSurLaVoie(c, cat, materiel, id)
          expect(plan, id).toEqual(monter(c, { modele: id, materiel }).vehicules.map((v) => v.genre))
          vus.add(plan.length)
        }
      }
    }
    expect(vus.size, 'des trains de plusieurs longueurs').toBeGreaterThan(3)
  })

  it('sur une voie ouverte, le train est raccourci pour tenir sur ses rails', () => {
    const materiel = { locomotive: 1, wagon: 6, voiture: 0 }
    const ouverte = circuit(L, L)
    const n = monter(ouverte, { materiel }).vehicules.length
    expect(n).toBeGreaterThan(1)
    expect(n).toBeLessThan(7)
    expect(longueurTrain(n)).toBeLessThanOrEqual(longueurTotale(ouverte, cat))
    expect(monter(ROND, { materiel }).vehicules).toHaveLength(7)
  })

  it('au bout d’une voie qui finit en l’air, le train ne se dresse pas ; sur un vrai pont, il suit toute la pente', () => {
    const pire = (c: Circuit) => {
      const p = creerParcours(echantillonner(c, cat, 6))
      return Math.max(...Array.from({ length: Math.ceil(p.total) }, (_, d) => Math.abs(poserSur(p, d, 18).tangage))) * (180 / Math.PI)
    }
    // Un rond qui monte sans redescendre : le dernier rail finit juste au-dessus du premier.
    expect(pire(circuit(...fois(G, 4), MONTE, ...fois(G, 4), L))).toBeCloseTo(30, 6)
    expect(pire(PONT)).toBeGreaterThan(24)
    expect(pire(PONT)).toBeLessThan(26)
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

  it('elles gardent leurs teintes, et chaque face est éclairée du côté qu’elle regarde, tournées ou non', () => {
    const TEINTES: Record<string, string[]> = { 'clochette-brio': ['#dcb26c', '#22302a', '#f2b632'], 'aiguillage-gauche': ['#dcb26c'], 'pont-arcs': ['#d63a2f', '#d9c79a', '#4aa3d8'] }
    for (const { id } of [...cat.values()].filter((t) => t.habit)) {
      for (const avant of [[], [G], [D, D]]) {
        const m = habiller(new Scene(moteur), piecesPosees(circuit(...avant, { piece: id }), cat), 40)!
        expect(pireNormale(m), id).toBeGreaterThan(0.5)
        if (TEINTES[id]) expect(teintesDe([m]), id).toEqual(attendues(TEINTES[id]))
      }
    }
  })

  it('un circuit sans pièce particulière n’ajoute rien', () => {
    expect(habiller(new Scene(moteur), piecesPosees(ROND, cat), 40)).toBeNull()
  })
})

describe('la nuit', () => {
  it('le noir s’éclaircit, une teinte claire ne bouge pas, et l’ordre des teintes reste le même', () => {
    const clarte = (t: string) => {
      const { r, g, b } = sousLaLune(lineaire(t))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    for (const t of ['#ffffff', '#ff6600', '#1e98f0']) expect(sousLaLune(lineaire(t)).asArray(), t).toEqual(lineaire(t).asArray())
    const montee = ['#000000', '#22302a', '#3c424c', '#1f5f4a', '#6a8098'].map(clarte)
    expect(montee).toEqual([...montee].sort((a, b) => a - b))
    // Trois fois plus clair que le jour.
    expect(clarte('#22302a')).toBeGreaterThan(0.07)
  })

  it('un train sur qui la nuit tombe prend les teintes du train de nuit, puis les rend, sans bouger', () => {
    const [jour, nuit, train] = [monter(ROND, { modele: 'vapeur' }), monter(ROND, { modele: 'vapeur', nuit: true }), monter(ROND, { modele: 'vapeur' })]
    aller(train, 200)
    const { distance } = train
    train.definirNuit(true)
    expect(teintesDe(train.maillages)).toEqual(teintesDe(nuit.maillages))
    train.definirNuit(false)
    expect(teintesDe(train.maillages)).toEqual(teintesDe(jour.maillages))
    expect(train.distance).toBe(distance)
  })

  it('seul le train de nuit change de teintes', () => {
    const noir = ecrite(lineaire(locomotive('vapeur').toit).asArray())
    expect(teintesDe(monter(ROND, { modele: 'vapeur' }).maillages)).toContain(noir)
    expect(teintesDe(monter(ROND, { modele: 'vapeur', nuit: true }).maillages)).not.toContain(noir)
  })
})
