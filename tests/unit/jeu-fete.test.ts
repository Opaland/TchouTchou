/** La fête de la victoire : un tour d'honneur qui ne heurte personne et rend chacun à sa place. */
import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { avancerFete, creerFete, saut, type Fete } from '../../src/jeu/domaine/fete'
import { NIVEAUX, niveauLibre } from '../../src/jeu/domaine/niveaux'
import { creerPartie, type Niveau, type Partie } from '../../src/jeu/domaine/partie'
import { longueurDe, poseDuTrain, poser, seHeurtent } from '../../src/jeu/domaine/trains'
import { resoudre } from './jeu-pilote'

const cat = indexer(catalogue(COTES_DEFAUT))
const niveau = (id: string) => NIVEAUX.find((n) => n.id === id)!
const PAS = 0.05

/** Où sont les deux bouts du train et sa locomotive, quel que soit le sens où on le lit. */
const place = (p: Partie) => p.rames.map((r) => {
  const loco = r.vehicules.indexOf('locomotive')
  const milieu = r.vehicules.slice(0, loco).length * 95 + 57.5
  const q = poseDuTrain(p.reseau, r, milieu * (r.echelle ?? 1))
  return { id: r.id, x: q.x, y: q.y, z: q.z }
})
/** Au même endroit, au jeu des raccords près. */
const memePlace = (vue: Partie, p: Partie) => {
  const depart = place(p)
  for (const [i, x] of place(vue).entries()) expect(Math.hypot(x.x - depart[i]!.x, x.y - depart[i]!.y, x.z - depart[i]!.z), x.id).toBeLessThan(2)
}

/** Joue toute la fête ; `chemin` : la distance parcourue par le train fêté. */
function feter(f: Fete) {
  let chemin = 0
  let avant = poseDuTrain(f.vue.reseau, f.vue.rames.find((r) => r.id === f.heros)!, 0)
  let plusGrandPas = 0
  for (let i = 0; i < 2000 && f.temps < f.duree; i++) {
    avancerFete(f, PAS)
    const r = f.vue.rames
    for (const [k, x] of r.entries()) for (const y of r.slice(k + 1)) if (seHeurtent(f.vue.reseau, x, y)) throw new Error(`${x.id} touche ${y.id} à ${f.temps.toFixed(1)} s`)
    const ici = poseDuTrain(f.vue.reseau, r.find((x) => x.id === f.heros)!, 0)
    const pas = Math.hypot(ici.x - avant.x, ici.y - avant.y)
    plusGrandPas = Math.max(plusGrandPas, pas)
    chemin += pas
    avant = ici
  }
  return { chemin, plusGrandPas }
}

/** Une voie toute droite, sans boucle, avec un butoir à chaque bout. */
const impasse = (droites: number, extra: Partial<Niveau> = {}): Niveau => ({
  ...niveau('depart'),
  reseau: { depart: 'a', segments: [{ id: 'voie', de: 'a', cote: 'avant', vers: 'b', elements: Array.from({ length: droites }, () => ({ piece: 'droite-longue' as const })) }] },
  gares: [{ ...niveau('depart').gares[0]!, seg: 'voie', s: 150 }],
  trains: [{ ...niveau('depart').trains[0]!, seg: 'voie', s: 250 }],
  ...extra,
})

describe('le tour d’honneur', () => {
  for (const n of NIVEAUX) {
    it(`${n.id} : un tour d’honneur, sans toucher personne, et chacun revient à sa place`, () => {
      const p = creerPartie(n, cat)
      resoudre(p)
      const fini = JSON.stringify([p.rames, p.aiguilles, p.quais, p.temps, p.boums])
      for (const r of p.rames.filter((x) => x.pilote === 'joueur')) {
        const f = creerFete(p, r.id)
        // Au croisement, le train gris barre les deux voies d'en haut : on va loin, et on revient.
        expect(f.genre).toBe(n.id === 'croisement' ? 'aller-retour' : 'boucle')
        const { chemin, plusGrandPas } = feter(f)
        expect(chemin).toBeGreaterThan(1500)
        // Jamais de bond : à la plus vive allure, un pas de temps fait quelques centimètres.
        expect(plusGrandPas).toBeLessThan(30)
        memePlace(f.vue, p)
        expect(f.vue.rames.every((x) => x.vitesse === 0)).toBe(true)
        expect(f.duree).toBeLessThan(18)
      }
      // La partie gagnée n'a pas bougé : ni les trains, ni les étoiles.
      expect(JSON.stringify([p.rames, p.aiguilles, p.quais, p.temps, p.boums])).toBe(fini)
    })
  }

  it('où que soit le train gris, personne ne se touche', () => {
    const genres: Record<string, number> = {}
    for (const id of ['train-lent', 'croisement']) {
      const p = creerPartie(niveau(id), cat)
      resoudre(p)
      const gris = p.rames.find((r) => r.id === 'gris')!
      const autres = p.rames.filter((r) => r !== gris)
      for (const seg of p.reseau.segments.values()) {
        for (const sens of [1, -1] as const) {
          for (let s = 40; s < seg.longueur; s += 130) {
            Object.assign(gris, poser(p.reseau, p.aiguilles, seg.id, s, sens, ['locomotive', 'wagon']))
            if (autres.some((r) => seHeurtent(p.reseau, r, gris))) continue
            const f = creerFete(p, 'rouge')
            genres[f.genre] = (genres[f.genre] ?? 0) + 1
            feter(f)
            memePlace(f.vue, p)
          }
        }
      }
    }
    expect(genres.boucle).toBeGreaterThan(4 * genres['aller-retour']!)
    expect(genres['sur-place'] ?? 0).toBe(0)
  }, 60_000)

  it('la locomotive mène, même si le train est arrivé en reculant', () => {
    const p = creerPartie(niveau('wagon-oublie'), cat)
    resoudre(p)
    const r = p.rames[0]!
    // La même place, wagons devant.
    if (r.vehicules[0] === 'locomotive') r.vehicules = [...r.vehicules].reverse()
    const f = creerFete(p, r.id)
    expect(f.vue.rames[0]!.vehicules[0]).toBe('locomotive')
  })

  it('sur une voie sans boucle, il va jusqu’au bout et revient', () => {
    const p = creerPartie(impasse(4), cat)
    const f = creerFete(p, 'rouge')
    expect(f.genre).toBe('aller-retour')
    const { chemin } = feter(f)
    const longueur = p.reseau.segments.get('voie')!.longueur
    expect(chemin).toBeGreaterThan(2 * (longueur - 250) - 60)
    expect(chemin).toBeLessThanOrEqual(2 * (longueur - 250) + 1)
    memePlace(f.vue, p)
  })

  it('au retour il recule : ses roues tournent à l’envers', () => {
    const f = creerFete(creerPartie(impasse(4), cat), 'rouge')
    const r = f.vue.rames[0]!
    const sens = new Set<string>()
    while (f.temps < f.duree) {
      const avant = r.tete
      avancerFete(f, PAS)
      // En pleine marche : au changement de sens, un même pas de temps porte un peu des deux.
      if (Math.abs(r.tete - avant) < 5) continue
      expect(Math.sign(r.vitesse), `à ${f.temps.toFixed(2)} s`).toBe(Math.sign(r.tete - avant))
      sens.add(r.tete > avant ? 'aller' : 'retour')
    }
    expect([...sens]).toEqual(['aller', 'retour'])
  })

  it('sans la place de bouger, il reste et les autres sautent quand même', () => {
    const p = creerPartie(impasse(2, { trains: [{ ...niveau('depart').trains[0]!, seg: 'voie', s: 405, vehicules: ['locomotive', 'wagon', 'wagon', 'wagon'] }] }), cat)
    expect(longueurDe(p.rames[0]!)).toBeGreaterThan(p.reseau.segments.get('voie')!.longueur - 80)
    const f = creerFete(p, 'rouge')
    expect(f.genre).toBe('sur-place')
    avancerFete(f, 1.3)
    expect(Math.max(saut(f, 0), saut(f, 1))).toBeGreaterThan(0.2)
    memePlace(f.vue, p)
  })

  it('en jeu libre, un long train sur un petit cercle ne se mord pas la queue', () => {
    const elements = Array.from({ length: 8 }, () => ({ piece: 'courbe-grande' as const, sens: 1 as const }))
    const n = niveauLibre({ nom: 'Rond', elements } as never, false, 1288, { ville: 300, plage: 900, train: ['locomotive', 'wagon', 'wagon', 'wagon'], echelle: 0.8 })
    const p = creerPartie(n, cat)
    const f = creerFete(p, 'rouge')
    expect(f.genre).toBe('boucle')
    feter(f)
    memePlace(f.vue, p)
  })
})

describe('les voyageurs', () => {
  it('sont tous sur le quai où ils voulaient aller', () => {
    const p = creerPartie(niveau('trois-gares'), cat)
    resoudre(p)
    const { quais } = creerFete(p, 'rouge').vue
    expect(quais).toHaveLength(6)
    expect(quais.every((v) => v.de === v.vers)).toBe(true)
    expect(new Set(quais.map((v) => v.id)).size).toBe(6)
  })

  it('sautent chacun à leur tour, puis se posent', () => {
    const p = creerPartie(niveau('depart'), cat)
    resoudre(p)
    const f = creerFete(p, 'rouge')
    const hauteurs: number[][] = []
    while (f.temps < f.duree) {
      avancerFete(f, PAS)
      hauteurs.push([saut(f, 0), saut(f, 1)])
    }
    for (const i of [0, 1]) {
      expect(Math.max(...hauteurs.map((h) => h[i]!))).toBeGreaterThan(0.9)
      expect(Math.min(...hauteurs.map((h) => h[i]!))).toBe(0)
      expect(hauteurs[hauteurs.length - 1]![i]).toBe(0)
    }
    expect(hauteurs.some(([a, b]) => Math.abs(a! - b!) > 0.5)).toBe(true)
  })
})

it('au calme : ni tour ni saut, mais tout le monde est là', () => {
  const p = creerPartie(niveau('depart'), cat)
  resoudre(p)
  const f = creerFete(p, 'rouge', true)
  expect(f.genre).toBe('sobre')
  expect(f.vue.quais).toHaveLength(2)
  for (let i = 0; i < 100; i++) {
    avancerFete(f, 0.1)
    expect([saut(f, 0), saut(f, 1), f.vue.rames[0]!.vitesse]).toEqual([0, 0, 0])
  }
  memePlace(f.vue, p)
})
