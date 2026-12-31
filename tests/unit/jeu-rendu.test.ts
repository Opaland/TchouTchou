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
import { paysage } from '../../src/jeu/rendu/paysage'
import { construireReseau } from '../../src/jeu/domaine/reseau'
import { NIVEAUX } from '../../src/jeu/domaine/niveaux'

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

describe('un semis vide reste éteint', () => {
  const cat = indexer(catalogue(COTES_DEFAUT))
  const reseau = construireReseau(NIVEAUX[0]!.reseau, cat)
  const monter = (theme: 'metro' | 'espace' | 'campagne', nu: boolean) => {
    const scene = new Scene(moteur)
    const decor = paysage(scene, reseau, { cx: 0, cz: 0, rayon: 60, largeur: 100, profondeur: 100 }, [], [], nu, theme)
    return { scene, decor }
  }

  it.each(['metro', 'espace'] as const)('%s : ni l’herbe isolée à l’origine ne revient avec la qualité', (theme) => {
    const { scene, decor } = monter(theme, false)
    for (const qualite of ['maximum', 'allege'] as const) {
      decor.regler(qualite)
      expect(scene.getMeshByName('touffe')!.isEnabled(), qualite).toBe(false)
    }
  })

  it('sur le circuit de la famille, sans fleurs semées, rien d’éteint ne se rallume', () => {
    const { scene, decor } = monter('campagne', true)
    const eteints = scene.meshes.filter((m) => !m.isEnabled())
    expect(eteints.length).toBeGreaterThan(0)
    decor.regler('maximum')
    expect(eteints.filter((m) => m.isEnabled()).map((m) => m.name)).toEqual([])
  })

  it('à la campagne, l’herbe suit la qualité', () => {
    const { scene, decor } = monter('campagne', false)
    decor.regler('maximum')
    expect(scene.getMeshByName('touffe')!.isEnabled()).toBe(true)
  })
})
