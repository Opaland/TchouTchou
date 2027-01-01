/** La vie autour des gares : à sa place sur chaque table, jamais sur la voie ni devant, et elle salue les trains. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { branches } from '../../src/domaine/decor'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { longueurTotale, type Circuit } from '../../src/domaine/circuit'
import { MATERIEL_VIDE } from '../../src/domaine/materiel'
import { mondeFiche } from '../../src/jeu/domaine/monde-fiche'
import { NIVEAUX, niveauLibre } from '../../src/jeu/domaine/niveaux'
import { creerPartie } from '../../src/jeu/domaine/partie'
import { placeAiguillage, placeGares } from '../../src/jeu/domaine/places'
import { aiguillages, construireReseau, poseSur } from '../../src/jeu/domaine/reseau'
import { arrivees, brouter, cache, coinMieuxVise, ecartA, placerVie, rondsDansLEau, TROUPEAU, vieDuCircuit, vieDuNiveau, type CoinDeVie } from '../../src/jeu/domaine/vie-gares'
import { bornes, degager, quai } from '../../src/jeu/rendu/decor'
import { U } from '../../src/jeu/rendu/outils'
import { paysage } from '../../src/jeu/rendu/paysage'
import { creerVie } from '../../src/jeu/rendu/vie'

vi.mock('../../src/jeu/rendu/textures', async (original) => ({ ...(await original<object>()), motif: () => null, relief: () => null, bouffee: () => null }))

const cat = indexer(catalogue(COTES_DEFAUT))
const loin = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
let moteur: NullEngine
beforeAll(() => {
  moteur = new NullEngine()
})
afterAll(() => moteur.dispose())

describe('la vie autour des gares de chaque niveau', () => {
  for (const n of NIVEAUX) {
    const r = construireReseau(n.reseau, cat)
    const places = placeGares(r, n.gares)
    const coins = vieDuNiveau(r, places)
    const voie = [...r.segments.values()].flatMap((s) => s.points)
    const boutons = aiguillages(r).map((a) => placeAiguillage(r, a))

    it(`${n.id} : chaque gare a de la vie tout près, et la table a de l’eau`, () => {
      for (const g of n.gares) {
        const siens = coins.filter((c) => c.gare === g.id)
        expect(siens.length, g.id).toBeGreaterThan(0)
        expect(Math.min(...siens.map((c) => loin(c, places.get(g.id)!))), g.id).toBeLessThan(300)
      }
      expect(coins.some((c) => c.genre === 'etang')).toBe(true)
      expect(coins.length).toBeLessThanOrEqual(6)
    })

    it(`${n.id} : rien ne touche la voie, une gare, un bouton ou un voisin`, () => {
      coins.forEach((c, i) => {
        // Une demi-voie fait 20 mm, un train dépasse un peu de chaque côté.
        expect(Math.min(...voie.map((p) => loin(p, c))) - c.rayon, `${c.genre} et la voie`).toBeGreaterThan(30)
        for (const p of places.values()) {
          const gare = { ...p, long: [-95, 95] as [number, number], cote: (p.signe > 0 ? [-23, 80] : [-80, 23]) as [number, number] }
          expect(ecartA(gare, c), `${c.genre} et une gare`).toBeGreaterThan(c.rayon)
        }
        for (const b of boutons) expect(loin(b, c), `${c.genre} et un bouton`).toBeGreaterThan(c.rayon + 37.5)
        for (const autre of coins.slice(i + 1)) expect(loin(autre, c), `${c.genre} et ${autre.genre}`).toBeGreaterThan(c.rayon + autre.rayon)
      })
    })

    it(`${n.id} : rien ne passe devant la voie, un quai ou un bouton, écran couché ou debout`, () => {
      const quais = [...places.values()].flatMap((p) => [-90, -45, 0, 45, 90].map((l) => ({ x: p.x + l * Math.cos((p.cap * Math.PI) / 180), y: p.y + l * Math.sin((p.cap * Math.PI) / 180) })))
      for (const c of coins) for (const p of [...voie, ...quais, ...boutons]) expect(cache(c, p), `${c.genre} de ${c.gare}`).toBe(false)
    })

    it(`${n.id} : le décor des gares, les arbres et l’eau laissent la place`, () => {
      const scene = new Scene(moteur)
      const coeurs: Mesh[][] = []
      const annexes: Mesh[][] = []
      for (const g of n.gares) {
        coeurs.push([])
        annexes.push([])
        quai(scene, g, places.get(g.id)!, coeurs.at(-1)!, annexes.at(-1)!)
      }
      const boite = (c: CoinDeVie) => ({ min: { x: (c.x - c.rayon) * U, y: 0, z: (c.y - c.rayon) * U }, max: { x: (c.x + c.rayon) * U, y: c.hauteur * U, z: (c.y + c.rayon) * U } })
      const gardes = degager(annexes, [], coeurs, n.gares.map((g) => places.get(g.id)!.signe), coins.map(boite) as never)
      expect(gardes.length).toBeGreaterThan(0)
      for (const m of gardes) {
        m.computeWorldMatrix(true)
        const { minimumWorld: a, maximumWorld: z } = m.getBoundingInfo().boundingBox
        for (const c of coins) {
          const b = boite(c)
          const [dx, dz] = [Math.min(z.x, b.max.x) - Math.max(a.x, b.min.x), Math.min(z.z, b.max.z) - Math.max(a.z, b.min.z)]
          // `degager` laisse deux voisins se frôler, de 3 mm.
          const dy = Math.min(z.y, b.max.y) - a.y
          expect(Math.min(dx, dy, dz), `${m.name} sur ${c.genre}`).toBeLessThanOrEqual(0.31)
        }
      }
      const nature = paysage(scene, r, bornes(r), [...places.values()].map((p) => ({ x: p.x * U, z: p.y * U })), coins.map((c) => ({ x: c.x * U, z: c.y * U, r: c.rayon * U })))
      const plantes = [...nature.ombres, ...scene.meshes.filter((m) => m.name === 'touffe')] as Mesh[]
      for (const m of plantes) for (const w of m.thinInstanceGetWorldMatrices()) {
        const p = w.getTranslation()
        for (const c of coins) expect(Math.hypot(p.x - c.x * U, p.z - c.y * U), `${m.name} dans ${c.genre}`).toBeGreaterThan(c.rayon * U)
      }
      for (const eau of nature.eaux) for (const c of coins) expect(Math.hypot(eau.position.x - c.x * U, eau.position.z - c.y * U)).toBeGreaterThan(c.rayon * U)
      scene.dispose()
    })
  }

  it('un bouton posé là où un coin serait allé le fait partir ailleurs', () => {
    const tour = Array.from({ length: 200 }, (_, i) => ({ x: 600 * Math.cos(i / 31.8), y: 600 * Math.sin(i / 31.8) }))
    const ici = { x: 0, y: 0, cap: 0 }
    const gares = [{ id: 'g', quai: { ...ici, long: [-90, 90] as [number, number], cote: [-20, 20] as [number, number] }, coeur: { ...ici, long: [-90, 90] as [number, number], cote: [-20, 80] as [number, number] }, voulus: ['moutons'] as const }]
    const [seul] = placerVie({ voie: tour, gares, boutons: [], pris: [] })
    // Juste devant lui, le bouton n'est pas caché : il est couvert.
    const bouton = { x: seul!.x - 5, y: seul!.y - 5 }
    const [apres] = placerVie({ voie: tour, gares, boutons: [bouton], pris: [] })
    expect(loin(apres!, bouton)).toBeGreaterThan(apres!.rayon + 37.5)
  })

  it('au téléphone, les moutons se voient : plus gros que ceux de la fiche, sauf au niveau 2 où la place manque', () => {
    for (const n of NIVEAUX) {
      const r = construireReseau(n.reseau, cat)
      const moutons = vieDuNiveau(r, placeGares(r, n.gares)).filter((k) => k.genre === 'moutons')
      for (const c of moutons) expect(c.echelle, `${n.id}, ${c.gare}`).toBeGreaterThanOrEqual(n.id === 'trois-gares' ? 0.95 : 1.15)
    }
  })

  it('au niveau 5, aucune mare n’est derrière le clocher de la ville', () => {
    const n = NIVEAUX[4]!
    const r = construireReseau(n.reseau, cat)
    const places = placeGares(r, n.gares)
    const { x, y, cap, signe } = places.get('ville')!
    const c = (cap * Math.PI) / 180
    const clocher = { x: x - 90 * Math.cos(c) - signe * 85 * Math.sin(c), y: y - 90 * Math.sin(c) + signe * 85 * Math.cos(c), rayon: 25, hauteur: 155 }
    for (const m of vieDuNiveau(r, places).filter((k) => k.genre === 'etang')) expect(cache(clocher, m), m.gare).toBe(false)
  })

  it('le même niveau a toujours les mêmes places', () => {
    const r = construireReseau(NIVEAUX[9]!.reseau, cat)
    const places = () => vieDuNiveau(r, placeGares(r, NIVEAUX[9]!.gares))
    expect(places()).toEqual(places())
  })
})

describe('la vie en jeu libre', () => {
  for (const code of ['LLLGGGGLLLGGGG', 'GGGGYyPKAMNLLLGGGGOFHQVVVL', 'LLGGGGLLGGGG', 'GGGGGGGG']) {
    it(`${code} : jamais sur ce que la famille a posé, et pas un second moulin à côté du premier`, () => {
      const c: Circuit = { id: code, nom: 'essai', elements: decoder(code)! }
      const m = mondeFiche(c, cat, COTES_DEFAUT.largeur, { origine: c, decors: [], caisse: { pilier: 4, tunnel: 2 }, tunnels: 1, materiel: MATERIEL_VIDE, modele: 'vapeur', melodie: null })
      const r = construireReseau(niveauLibre(c, false, 4000).reseau, cat)
      const gares = [{ id: 'ville', gare: m.premiereGare }, { id: 'plage', gare: m.secondeGare }].flatMap(({ id, gare }) => (gare ? [{ id, x: gare.x, y: gare.y, cap: gare.cap }] : []))
      const vivants = m.pays.filter((d) => ['moulin', 'etang', 'ferme', 'animal'].includes(d.genre))
      const pris = [...m.pays, ...m.jouets]
      const coins = vieDuCircuit(r, gares, pris, vivants)
      for (const k of coins) {
        for (const d of pris) expect(loin(d, k), `${k.genre} sur ${d.genre}`).toBeGreaterThan(k.rayon + d.rayon)
        for (const s of r.segments.values()) for (const p of s.points) expect(loin(p, k)).toBeGreaterThan(k.rayon + 30)
      }
      // Une gare où il se passe déjà quelque chose garde son paysage ; l'autre reçoit un coin, un seul.
      for (const g of gares) {
        const deja = vivants.some((v) => loin(v, g) < 260)
        expect(coins.filter((k) => k.gare === g.id).length, g.id).toBe(deja ? 0 : 1)
      }
      if (vivants.some((v) => v.genre === 'moulin')) expect(coins.some((k) => k.genre === 'moulin')).toBe(false)
    })
  }
})

describe('en jeu libre, la voie qui s’écarte d’un aiguillage', () => {
  for (const code of ['CGCGCGCGyGCGYGYG', 'LLLLCCCyggggggggLGCCDDYYGLGGGG']) {
    it(`${code} : ne reçoit aucun coin, même si le train ne la prend pas`, () => {
      const c: Circuit = { id: code, nom: 'essai', elements: decoder(code)! }
      const m = mondeFiche(c, cat, COTES_DEFAUT.largeur, { origine: c, decors: [], caisse: {}, tunnels: 1, materiel: { locomotive: 1, wagon: 2, voiture: 0 }, modele: 'vapeur', melodie: null })
      const n = niveauLibre(c, false, longueurTotale(c, cat), m)
      const r = construireReseau(n.reseau, cat)
      const gares = n.gares.map((g) => {
        const p = poseSur(r.segments.get(g.seg)!, g.s)
        return { id: g.id, ...((g.id === 'ville' ? m.premiereGare : m.secondeGare) ?? { x: p.x, y: p.y, cap: p.cap }) }
      })
      const vivants = m.pays.filter((d) => ['moulin', 'etang', 'ferme', 'animal'].includes(d.genre))
      const deviee = branches(c, cat)
      const coins = vieDuCircuit(r, gares, [...m.pays, ...m.jouets, ...m.routes.map((p) => ({ ...p, rayon: 60 }))], vivants, deviee)
      expect(deviee.length).toBeGreaterThan(0)
      expect(coins.length).toBeGreaterThan(0)
      for (const k of coins) expect(Math.min(...deviee.map((p) => loin(p, k))) - k.rayon, k.genre).toBeGreaterThan(30)
    })
  }
})

describe('les gestes', () => {
  it('entre un coin et un bouton d’aiguillage, le coin ne répond que nettement mieux visé, et hors du bouton', () => {
    // En plein sur la mare, le bouton à 27 pixels.
    expect(coinMieuxVise(0, 27, 10)).toBe(true)
    // À mi-chemin, ou un appui maladroit près du bouton.
    expect(coinMieuxVise(13.5, 13.5, 10)).toBe(false)
    expect(coinMieuxVise(7, 20, 10)).toBe(false)
    expect(coinMieuxVise(20, 30, 10)).toBe(false)
    // De près, le bouton est dessiné grand : tout son disque est à lui.
    expect(coinMieuxVise(0, 35, 40)).toBe(false)
  })

  it('une gare salue le train qui s’y arrête : une fois par arrêt, ni au passage, ni à l’ouverture, ni pour un wagon seul', () => {
    const p = creerPartie(NIVEAUX[0]!, cat)
    const g = p.niveau.gares[0]!
    const r = p.rames[0]!
    let etat = arrivees(p, null)
    const voir = () => (etat = arrivees(p, etat.aQuai)).gares
    expect(voir()).toEqual([])
    r.chemin = [{ seg: g.seg, sens: 1 }] as typeof r.chemin
    r.tete = g.s + 100
    r.vitesse = 80
    expect(voir()).toEqual([])
    r.vitesse = 0
    expect(voir()).toEqual([g.id])
    expect(voir()).toEqual([])
    r.vitesse = 80
    voir()
    r.vitesse = 0
    expect(voir()).toEqual([g.id])
    // Déjà là quand la table s'ouvre.
    expect(arrivees(p, null).gares).toEqual([])
    r.pilote = 'wagon'
    expect(arrivees(p, new Set()).gares).toEqual([])
  })

  it('les bêtes baissent la tête chacune à son tour, et la relèvent', () => {
    for (const rang of TROUPEAU.keys()) {
      const vus = Array.from({ length: 140 }, (_, i) => brouter(i / 10, rang))
      expect(Math.min(...vus)).toBe(0)
      expect(Math.max(...vus)).toBeGreaterThan(0.9)
      expect(Math.max(...vus)).toBeLessThanOrEqual(1)
      // Sans à-coup : au plus un quart de la course en un dixième de seconde.
      for (let i = 1; i < vus.length; i++) expect(Math.abs(vus[i]! - vus[i - 1]!)).toBeLessThan(0.25)
    }
    expect(brouter(1.5, 0)).not.toBeCloseTo(brouter(1.5, 1), 1)
  })

  it('les ronds dans l’eau grandissent sans jamais dépasser la rive', () => {
    const [a, b] = [rondsDansLEau(1), rondsDansLEau(1.1)]
    expect(b[0]!).toBeGreaterThan(a[0]!)
    for (let t = 0; t < 20; t += 0.37) for (const k of rondsDansLEau(t)) expect(k >= 0 && k < 1).toBe(true)
  })
})

describe('la vie dessinée', () => {
  const n = NIVEAUX[1]!
  const r = construireReseau(n.reseau, cat)
  const coins = vieDuNiveau(r, placeGares(r, n.gares))
  /** Tout ce qui est peint : la place de chaque modèle répété, lue dans ce qui part à la carte graphique (Babylon garde en mémoire les matrices qu'il rend). */
  const pose = (scene: Scene) => (scene.meshes as Mesh[]).flatMap((m) => [...((m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array | null } })._thinInstanceDataStorage.matrixData ?? [])].map((v) => Math.round(v * 1e4)))

  it('remue toute seule, et salue le train de sa gare, pas celui d’une autre', () => {
    const scene = new Scene(moteur)
    const vie = creerVie(scene, coins, [], false)
    const avant = pose(scene)
    for (let i = 0; i < 20; i++) vie.animer(0.05)
    expect(pose(scene)).not.toEqual(avant)
    vie.saluer('ferme')
    vie.animer(0.05)
    vie.animer(0.2)
    for (const c of vie.coins()) {
      expect(c.reponses, `${c.genre} de ${c.gare}`).toBe(c.gare === 'ferme' ? 1 : 0)
      if (c.genre === 'vaches') expect(c.saut).toBeGreaterThan(10)
      if (c.genre === 'moutons' && c.gare !== 'ferme') expect(c.saut).toBe(0)
    }
    scene.dispose()
  })

  it('figée, elle est toute là et ne bouge ni seule, ni au train, ni au doigt', () => {
    const scene = new Scene(moteur)
    const vie = creerVie(scene, coins, [], true)
    const avant = pose(scene)
    expect(avant.length).toBeGreaterThan(0)
    vie.saluer('ferme')
    vie.toucher(0, 0, () => ({ x: 0, y: 0 }))
    for (let i = 0; i < 40; i++) vie.animer(0.1)
    expect(pose(scene)).toEqual(avant)
    expect(vie.coins().every((c) => c.reponses === 0)).toBe(true)
    scene.dispose()
  })

  it('le doigt touche le coin le mieux visé, et rien au large', () => {
    const scene = new Scene(moteur)
    const vie = creerVie(scene, coins, [], false)
    const ecran = (p: { x: number; z: number }) => ({ x: p.x * 10, y: p.z * 10 })
    const c = coins.find((k) => k.genre === 'vaches')!
    expect(vie.toucher(c.x + 20, c.y, ecran)).toBe('vache')
    expect(vie.coins().filter((k) => k.reponses > 0).map((k) => k.genre)).toEqual(['vaches'])
    expect(vie.toucher(9999, 9999, ecran)).toBeNull()
    scene.dispose()
  })

  it('reste sobre : deux coins de plus de la même sorte ne coûtent aucun objet', () => {
    const compter = (liste: CoinDeVie[]) => {
      const scene = new Scene(moteur)
      creerVie(scene, liste, [], false)
      const total = { objets: scene.meshes.length, triangles: scene.meshes.reduce((s, m) => s + (m.getTotalIndices() / 3) * Math.max(1, (m as Mesh).thinInstanceCount), 0) }
      scene.dispose()
      return total
    }
    const un = coins.filter((c, i) => coins.findIndex((k) => k.genre === c.genre) === i)
    const plus = compter([...un, ...un.map((c) => ({ ...c, x: c.x + 5000 }))])
    expect(plus.objets).toBe(compter(un).objets)
    expect(compter(coins).objets).toBeLessThanOrEqual(16)
    expect(compter(coins).triangles).toBeLessThan(9000)
  })
})
