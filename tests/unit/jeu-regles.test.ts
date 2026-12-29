import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { NIVEAUX } from '../../src/jeu/domaine/niveaux'
import { avancer, basculer, bilan, commander, creerPartie, etoiles, gareSous, inverser, rame, type Niveau } from '../../src/jeu/domaine/partie'
import { poseSur } from '../../src/jeu/domaine/reseau'
import { longueurDe, occupe, poseDuTrain } from '../../src/jeu/domaine/trains'

const cat = indexer(catalogue(COTES_DEFAUT))
const niveau = (id: string) => NIVEAUX.find((n) => n.id === id)!
const durer = (p: ReturnType<typeof creerPartie>, s: number) => {
  for (let i = 0; i < s * 20; i++) avancer(p, 0.05)
}

describe('les trains', () => {
  it('avance, s’arrête, et ne change de sens qu’à l’arrêt', () => {
    const p = creerPartie(niveau('depart'), cat)
    const avant = poseDuTrain(p.reseau, rame(p, 'rouge'), 0)
    commander(p, 'rouge', 1)
    durer(p, 2)
    expect(inverser(p, 'rouge')).toBe(false)
    const apres = poseDuTrain(p.reseau, rame(p, 'rouge'), 0)
    expect(Math.hypot(apres.x - avant.x, apres.y - avant.y)).toBeGreaterThan(100)
    commander(p, 'rouge', -1)
    durer(p, 3)
    expect(rame(p, 'rouge').vitesse).toBe(0)
    const queue = poseDuTrain(p.reseau, rame(p, 'rouge'), longueurDe(rame(p, 'rouge')))
    expect(inverser(p, 'rouge')).toBe(true)
    const nez = poseDuTrain(p.reseau, rame(p, 'rouge'), 0)
    expect(nez.x).toBeCloseTo(queue.x, 0)
    expect(nez.y).toBeCloseTo(queue.y, 0)
  })

  it('garde sa longueur sur la voie, tour après tour', () => {
    const p = creerPartie(niveau('depart'), cat)
    commander(p, 'rouge', 3)
    durer(p, 30)
    const r = rame(p, 'rouge')
    expect(occupe(p.reseau, r).reduce((s, i) => s + i.a - i.de, 0)).toBeCloseTo(longueurDe(r), 3)
    expect(r.chemin.length).toBeLessThan(4)
  })

  it('ne perd pas sa queue en quittant deux tronçons courts', () => {
    const p = creerPartie(niveau('aiguillage'), cat)
    const r = rame(p, 'rouge')
    commander(p, 'rouge', 3)
    for (let i = 0; i < 400; i++) {
      avancer(p, 0.05)
      expect(occupe(p.reseau, r).reduce((s, o) => s + o.a - o.de, 0)).toBeCloseTo(longueurDe(r), 3)
    }
  })

  it('bute au bout d’un cul-de-sac sans le dépasser', () => {
    const base = niveau('wagon-oublie')
    const p = creerPartie({ ...base, trains: [base.trains[0]!], aAtteler: 0 }, cat)
    expect(basculer(p, 'q:avant')).toBe(true)
    commander(p, 'rouge', 1)
    durer(p, 20)
    const r = rame(p, 'rouge')
    expect(p.evenements.some((e) => e.genre === 'butoir')).toBe(true)
    expect(r.vitesse).toBe(0)
    const fin = poseSur(p.reseau.segments.get('cul-de-sac')!, p.reseau.segments.get('cul-de-sac')!.longueur)
    const nez = poseDuTrain(p.reseau, r, 0)
    expect(Math.hypot(nez.x - fin.x, nez.y - fin.y)).toBeLessThan(1)
  })
})

describe('les aiguillages', () => {
  it('choisit la voie, et reste bloqué sous un train', () => {
    const p = creerPartie(niveau('aiguillage'), cat)
    expect(basculer(p, 'p:avant')).toBe(true)
    commander(p, 'rouge', 1)
    let vu = false
    for (let i = 0; i < 400 && !vu; i++) {
      avancer(p, 0.05)
      vu = occupe(p.reseau, rame(p, 'rouge')).some((o) => o.seg === 'evitement')
    }
    expect(vu).toBe(true)
    // Le train est à cheval sur l'entrée : on ne peut pas la basculer sous ses roues.
    expect(basculer(p, 'p:avant')).toBe(false)
  })
})

describe('les chocs et l’attelage', () => {
  it('compte un choc une fois et arrête les deux trains sans qu’ils se traversent', () => {
    const n: Niveau = { ...niveau('depart'), trains: [niveau('depart').trains[0]!, { ...niveau('depart').trains[0]!, id: 'autre', seg: 'haut', s: 200 }] }
    const q = creerPartie(n, cat)
    commander(q, 'rouge', 3)
    durer(q, 20)
    expect(q.boums).toBe(1)
    expect(rame(q, 'rouge').vitesse).toBe(0)
    const a = occupe(q.reseau, rame(q, 'rouge'))
    const b = occupe(q.reseau, rame(q, 'autre'))
    expect(a.some((x) => b.some((y) => x.seg === y.seg && x.de < y.a - 0.5 && y.de < x.a - 0.5))).toBe(false)
  })

  it('n’attribue aucune étoile à une partie pas finie', () => {
    expect(etoiles(creerPartie(niveau('depart'), cat))).toBe(0)
  })
})

describe('ce que la relecture a trouvé', () => {
  it('heurte un train arrêté trop près de l’aiguillage, même sur l’autre voie', () => {
    const base = niveau('croisement')
    const q = base.trains[0]!
    // Le rouge dépasse sur l'évitement, presque à la sortie ; le gris arrive par la voie du milieu.
    const p = creerPartie({ ...base, trains: [{ ...q, seg: 'evitement', s: 610 }, { ...base.trains[1]!, seg: 'bas-est', s: 150, sens: -1 }] }, cat)
    // Le gris attend un premier geste : un aiguillage en est un, même refusé, et laisse le rouge où il est.
    basculer(p, 'r:avant')
    durer(p, 8)
    expect(p.boums).toBe(1)
  })

  it('arrête vite un train à peine parti, ou l’amène au quai sans ramper', () => {
    const base = niveau('depart')
    // La gare est devant, à portée d'approche.
    const p = creerPartie({ ...base, trains: [{ ...base.trains[0]!, seg: 'bas', s: 40 }] }, cat)
    const r = rame(p, 'rouge')
    commander(p, 'rouge', 1)
    durer(p, 0.1)
    commander(p, 'rouge', -1)
    durer(p, 8)
    expect(r.vitesse).toBe(0)
  })
})

describe('à la victoire', () => {
  it('tous les trains sont à l’arrêt : plus de bruit ni de roues qui tournent derrière « Bravo »', () => {
    const c = cat
    const p = creerPartie(NIVEAUX.find((n) => n.id === 'deux-trains')!, c)
    for (const r of p.rames) {
      commander(p, r.id, 3)
      r.vitesse = 200
    }
    p.livres = p.niveau.voyageurs.length
    avancer(p, 0.1)
    expect(p.gagnee).toBe(true)
    expect(p.rames.map((r) => r.vitesse)).toEqual(p.rames.map(() => 0))
  })
})

describe('« Arrêt » près d’un quai, avec un obstacle devant (issue 546)', () => {
  const depart = niveau('depart')
  const moi = depart.trains[0]!
  // Le train roule doucement, la gare « ville » est devant, à portée d'approche, et quelque chose est posé entre les deux.
  const nez = depart.gares.find((g) => g.id === 'ville')!.s - 250
  const obstacles = [
    { nom: 'un wagon', train: { ...moi, id: 'obstacle', seg: 'bas', s: nez + 110, vehicules: ['wagon' as const], pilote: 'wagon' as const } },
    { nom: 'un autre train', train: { ...moi, id: 'obstacle', seg: 'bas', s: nez + 130, vehicules: ['locomotive' as const], pilote: 'joueur' as const } },
  ]
  for (const { nom, train } of obstacles) {
    it(`ne repart pas contre ${nom}`, () => {
      const p = creerPartie({ ...depart, trains: [{ ...moi, seg: 'bas', s: nez }, train] }, cat)
      const r = rame(p, 'rouge')
      r.vitesse = 25
      commander(p, 'rouge', -1)
      for (let i = 0; i < 100; i++) {
        const avant = r.vitesse
        avancer(p, 0.05)
        expect(r.vitesse).toBeLessThanOrEqual(avant)
      }
      expect(r.vitesse).toBe(0)
      expect(p.boums).toBe(0)
      expect(p.atteles).toBe(0)
    })
  }

  it('va toujours se ranger au quai quand l’obstacle est au-delà', () => {
    const wagon = { ...moi, id: 'obstacle', seg: 'bas', s: nez + 560, vehicules: ['wagon' as const], pilote: 'wagon' as const }
    const p = creerPartie({ ...depart, trains: [{ ...moi, seg: 'bas', s: nez }, wagon] }, cat)
    const r = rame(p, 'rouge')
    r.vitesse = 25
    commander(p, 'rouge', -1)
    durer(p, 10)
    expect(gareSous(p, r)?.id).toBe('ville')
    expect(r.vitesse).toBe(0)
    expect(p.atteles).toBe(0)
    expect(p.boums).toBe(0)
  })
})

describe('ce que disent les étoiles', () => {
  const gagnee = (boums: number, temps: number) => {
    const p = creerPartie(niveau('depart'), cat)
    Object.assign(p, { gagnee: true, boums, temps })
    return p
  }
  it('donne les chocs, le temps et celui qu’il fallait', () => {
    expect(bilan(gagnee(2, 74.3))).toEqual({ boums: 2, temps: 75, limite: 45, sansChoc: false, aTemps: false })
    expect(bilan(gagnee(0, 45))).toEqual({ boums: 0, temps: 45, limite: 45, sansChoc: true, aTemps: true })
  })
  it('n’annonce jamais le temps demandé quand il est dépassé d’un rien', () => {
    const b = bilan(gagnee(0, 45.2))
    expect([b.temps, b.aTemps]).toEqual([46, false])
  })
  it('compte autant d’étoiles qu’il y a de lignes réussies', () => {
    for (const [boums, temps] of [[0, 10], [1, 10], [0, 99], [3, 99]] as const) {
      const p = gagnee(boums, temps)
      const b = bilan(p)
      expect(etoiles(p)).toBe(1 + Number(b.sansChoc) + Number(b.aTemps))
    }
  })
})
