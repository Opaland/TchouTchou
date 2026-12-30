/** Le rendu du jeu, sans carte graphique : matières, trains serrés, clochettes. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { G, L } from '../../src/domaine/formes'
import type { Circuit } from '../../src/domaine/circuit'
import { composerTrain, MATERIEL_VIDE } from '../../src/domaine/materiel'
import { mondeFiche } from '../../src/jeu/domaine/monde-fiche'
import { LONGUEURS } from '../../src/jeu/domaine/trains'
import { contenuFiche } from '../../src/jeu/rendu/fiche'
import { peinture, registre } from '../../src/jeu/rendu/outils'
import { trainFiche } from '../../src/jeu/rendu/train-fiche'

vi.mock('../../src/jeu/rendu/textures', async (original) => ({ ...(await original<object>()), motif: () => null, relief: () => null, bouffee: () => null }))

let moteur: NullEngine
beforeAll(() => {
  moteur = new NullEngine()
})
afterAll(() => moteur.dispose())

describe('les matières nées après le choix du temps', () => {
  it('sous la pluie, elles luisent comme celles qui étaient déjà là ; au sec, non', () => {
    const scene = new Scene(moteur)
    const seche = peinture(scene, '#112233', { genre: 'mat' }).roughness!
    registre(scene).etat.mouille = 1
    expect(peinture(scene, '#445566', { genre: 'mat' }).roughness).toBeCloseTo(seche * 0.4)
  })
})

describe('le train rapide serré au plus', () => {
  it('aucun véhicule ne dépasse la place que le jeu lui donne', () => {
    const serre = 0.6
    const genres = composerTrain(MATERIEL_VIDE, 'grandeVitesse', 5000)
    expect(genres.length).toBeGreaterThan(2)
    const train = trainFiche(new Scene(moteur), 'grandeVitesse', genres, serre)
    train.forEach((v, i) => {
      v.racine.computeWorldMatrix(true)
      const xs = v.maillages.flatMap((m) => {
        m.computeWorldMatrix(true)
        const { minimumWorld, maximumWorld } = m.getBoundingInfo().boundingBox
        return [minimumWorld.x, maximumWorld.x]
      })
      const place = LONGUEURS[i === 0 ? 'locomotive' : 'wagon'] * serre
      expect((Math.max(...xs) - Math.min(...xs)) * 10, `${i} : ${genres[i]}`).toBeLessThanOrEqual(place)
    })
  })
})

describe('les clochettes en jeu libre', () => {
  it('sont plus grosses d’en haut que de près, et jamais montrées deux fois', () => {
    const cat = indexer(catalogue(COTES_DEFAUT))
    const c: Circuit = { id: 't', nom: 't', elements: [L, L, G, G, G, G, L, L, G, G, G, G] }
    const largeur = COTES_DEFAUT.largeur
    const monde = mondeFiche(c, cat, largeur, { origine: c, decors: [], caisse: {}, tunnels: 0, materiel: MATERIEL_VIDE, modele: 'vapeur', melodie: [0, 1, 2, 3, 4, 5, 6, 0] as never })
    const scene = new Scene(moteur)
    const contenu = contenuFiche(scene, c, cat, largeur, monde)
    const visibles = () => contenu.maillages.filter((m) => m.name.startsWith('clochettes') && m.isEnabled())
    contenu.voirDeLoin(true)
    const loin = visibles()
    contenu.voirDeLoin(false)
    const pres = visibles()
    expect(loin.length).toBeGreaterThan(0)
    expect(pres.length).toBe(loin.length)
    expect(pres.some((m) => loin.includes(m))).toBe(false)
    // Le lot des cloches, à deux faces : son emprise totale rétrécit.
    const bas = (l: typeof loin) => Math.min(...l.filter((m) => m.name.includes('fefefe')).map((m) => m.getBoundingInfo().boundingBox.minimum.y))
    expect(bas(pres)).toBeGreaterThan(bas(loin))
  })
})
