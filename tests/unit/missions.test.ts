import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { MATERIEL_VIDE, type Materiel } from '../../src/domaine/materiel'
import { lieuxDuCircuit, missions, SIGNES, type Mission } from '../../src/domaine/missions'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { aSortir, appuisPoses } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const c = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })
const lieux = (code: string, inv: Inventaire, plus: Inventaire = {}, manque: Inventaire = {}) => lieuxDuCircuit(c(code), cat, inv, { ...aSortir(c(code), cat, inv), ...plus }, manque)
const RAILS = { 'courbe-grande': 12, 'droite-longue': 6, 'droite-courte': 6 }
const train = (m: Partial<Materiel>): Materiel => ({ ...MATERIEL_VIDE, ...m })
const texte = (m: Mission) => m.map((e) => e.texte).join(' ')

describe('les endroits d’un circuit où envoyer le train', () => {
  it('seulement ceux du circuit', () => {
    expect(lieux('GGGGGGGG', { ...RAILS, rampe: 2, 'passage-a-niveau': 1, 'aiguillage-gauche': 1, gare: 1 })).toEqual([])
    expect(lieux('GGGGPGGGGYKQ', { ...RAILS, 'passage-a-niveau': 1, 'aiguillage-gauche': 1, 'clochette-brio': 1, 'plaque-tournante': 1 })).toEqual(['passage-a-niveau', 'clochette-brio', 'plaque-tournante', 'aiguillage-gauche'])
  })
  it('jamais une pièce que la caisse n’a pas', () => {
    expect(lieux('GGGGPGGGGC', RAILS)).toEqual([])
    expect(lieux('GGGGLGGGGL', RAILS, { gare: 1 })).toEqual([])
    expect(lieux('GGGGLGGGGL', { ...RAILS, gare: 1 }, { gare: 1 })).toEqual(['gare'])
    // Une seule des deux rampes : pas de pont.
    expect(lieux('GGGGMNGGGGLL', { ...RAILS, rampe: 1, pilier: 1 })).toEqual([])
    expect(lieux('GGGGMNGGGGLL', { ...RAILS, rampe: 2, pilier: 1 })).toEqual(['rampe'])
  })
  it('ni une pièce que le guide n’a pas trouvée', () => {
    expect(lieux('GGGGPGGGGC', { ...RAILS, 'passage-a-niveau': 1 }, {}, { 'passage-a-niveau': 1 })).toEqual([])
  })
  it('le tunnel posé sur une droite se traverse ; celui qui sert de pilier, non', () => {
    expect(lieux('GGGGLGGGGL', { ...RAILS, tunnel: 1 })).toEqual(['tunnel'])
    const inv = { ...RAILS, rampe: 2, tunnel: 1 }
    expect(appuisPoses(c('GGGGMNGGGGLL'), cat, inv).map((a) => [a.par, a.genre])).toEqual([['tunnel', 'pilier']])
    expect(lieux('GGGGMNGGGGLL', inv)).toEqual(['rampe'])
  })
  it('caisse vide : les rails qu’on a montés, mais ni gare ni tunnel supposés', () => {
    expect(lieux('GGGGPGGGGC', {}, { tunnel: 1, gare: 1 })).toEqual(['passage-a-niveau'])
  })
})

describe('les missions', () => {
  it('avec une branche d’aiguillage : on gare un wagon, on revient le chercher, on l’amène à la gare', () => {
    const toutes = missions(['gare', 'tunnel', 'aiguillage-droit'], train({ locomotive: 1, wagon: 2 }))
    expect(toutes.map(texte)).toContain('Gare 1 wagon sur la branche de l’aiguillage. Passe dans le tunnel. Reviens chercher le wagon. Amène-le à la gare.')
  })
  it('sans branche : de la gare à la gare', () => {
    const toutes = missions(['gare', 'rampe'], train({ locomotive: 1, voiture: 1 }))
    expect(toutes.map(texte)).toEqual(['Accroche 1 voiture à ta locomotive. Va à la gare : les voyageurs montent. Monte sur le pont. Reviens à la gare : les voyageurs descendent.'])
  })
  it('un rond et un train pas compté : une mission quand même, qui ne demande rien', () => {
    expect(missions([], MATERIEL_VIDE).map(texte)).toEqual(['Pose ton train sur les rails. Fais un tour tout doucement. Fais deux tours sans t’arrêter. Reviens à ton point de départ.'])
    expect(texte(missions([], train({ locomotive: 2 }))[0]!)).toContain('Pose ta locomotive')
    expect(texte(missions([], train({ wagon: 1 }))[0]!)).toContain('Pose 1 wagon sur les rails.')
  })

  it('sans lire : le pont entier, et un signe pour charger, décharger, ralentir et arriver', () => {
    const image = (m: Mission, mot: string) => m.find((e) => e.texte.includes(mot))?.images
    const chargee = missions(['gare', 'rampe'], train({ locomotive: 1, wagon: 1 }))[0]!
    expect(image(chargee, 'charge ton train')).toEqual(['gare', 'charger'])
    expect(image(chargee, 'Monte sur le pont')).toEqual(['pont'])
    expect(image(chargee, 'décharge')).toEqual(['gare', 'decharger'])
    const rond = missions([], MATERIEL_VIDE)[0]!
    expect(image(rond, 'tout doucement')).toContain('lentement')
    expect(image(rond, 'point de départ')).toContain('arrivee')
    expect(image(missions(['passage-a-niveau'], MATERIEL_VIDE)[0]!, 'Ralentis')).toContain('lentement')
  })

  it('quels que soient le circuit et les trains : trois ou quatre étapes, toutes faisables, toutes différentes', () => {
    const endroits = ['gare', 'tunnel', 'rampe', 'pont-arcs', 'grand-pont', 'passage-a-niveau', 'clochette-brio', 'plaque-tournante', 'aiguillage-gauche', 'aiguillage-droit']
    const MOTS: Array<[RegExp, string[]]> = [
      [/gare\b(?! 1)/, ['gare']], [/tunnel/, ['tunnel']], [/sur le pont/, ['rampe']], [/petit pont/, ['pont-arcs']], [/grand pont/, ['grand-pont']], [/passage à niveau/, ['passage-a-niveau']],
      [/clochette/, ['clochette-brio']], [/plaque/, ['plaque-tournante']], [/aiguillage/, ['aiguillage-gauche', 'aiguillage-droit']],
    ]
    // Deux étapes différentes n'ont jamais la même image, d'une mission à l'autre non plus.
    const dits = new Map<string, string>()
    for (let masque = 0; masque < 1 << endroits.length; masque += 3) {
      const la = endroits.filter((_, i) => masque & (1 << i))
      for (const m of [MATERIEL_VIDE, train({ locomotive: 1 }), train({ wagon: 2 }), train({ voiture: 1 }), train({ locomotive: 1, wagon: 1 }), train({ locomotive: 1, wagon: 9, voiture: 2 })]) {
        const toutes = missions(la, m)
        expect(toutes.length).toBeGreaterThan(0)
        expect(new Set(toutes.map(texte)).size).toBe(toutes.length)
        for (const mission of toutes) {
          expect(mission.length === 3 || mission.length === 4).toBe(true)
          for (const [mot, pieces] of MOTS) if (mot.test(texte(mission))) expect(pieces.some((p) => la.includes(p)), texte(mission)).toBe(true)
          for (const e of mission) {
            expect(e.images.length).toBeGreaterThan(0)
            const vu = e.images.join('+')
            expect(dits.get(vu) ?? e.texte, vu).toBe(e.texte)
            dits.set(vu, e.texte)
            for (const image of e.images) {
              if (image === 'train') expect(m).toEqual(MATERIEL_VIDE)
              else if (image === 'pont') expect(la).toContain('rampe')
              else if ((SIGNES as readonly string[]).includes(image)) continue
              else if (image in m) expect(e.images.filter((x) => x === image).length).toBeLessThanOrEqual(m[image as keyof Materiel])
              else expect(la).toContain(image)
            }
          }
          if (/locomotive/.test(texte(mission))) expect(m.locomotive).toBeGreaterThan(0)
          if (/wagon/.test(texte(mission))) expect(m.wagon).toBeGreaterThan(0)
          if (/voiture|voyageurs/.test(texte(mission))) expect(m.voiture).toBeGreaterThan(0)
        }
      }
    }
  })
})
