import { describe, expect, it } from 'vitest'
import { LOCOMOTIVES } from '../../src/domaine/locomotives'
import {
  ajouterMateriel,
  assainirMateriel,
  composerTrain,
  longueurTrain,
  MARGE_TRAIN,
  MATERIEL_VIDE,
  MAX_PAR_GENRE,
  MAX_VEHICULES,
  reculs,
  totalMateriel,
  voiePortante,
  type Materiel,
} from '../../src/domaine/materiel'
import { COFFRETS, COTES_DEFAUT } from '../../src/domaine/pieces'

const m = (locomotive: number, wagon: number, voiture: number): Materiel => ({ locomotive, wagon, voiture })
/** Le plus petit circuit : huit grandes courbes en rond. */
const PETIT_ROND = 2 * Math.PI * COTES_DEFAUT.rayon
const GRAND = 10_000

describe('le matériel roulant gardé sur l’appareil', () => {
  it('une ancienne sauvegarde, sans véhicules, se relit comme « rien compté »', () => {
    expect(assainirMateriel(undefined)).toEqual(MATERIEL_VIDE)
    expect(assainirMateriel(null)).toEqual(MATERIEL_VIDE)
    expect(assainirMateriel('trois')).toEqual(MATERIEL_VIDE)
    expect(assainirMateriel([1, 2, 3])).toEqual(MATERIEL_VIDE)
  })
  it('des nombres abîmés sont ramenés à des entiers de 0 à 99, genre par genre', () => {
    expect(assainirMateriel({ locomotive: 2, wagon: 3.9, voiture: 1 })).toEqual(m(2, 3, 1))
    expect(assainirMateriel({ locomotive: -4, wagon: Number.NaN, voiture: Infinity })).toEqual(m(0, 0, 0))
    expect(assainirMateriel({ locomotive: '5', wagon: 1e9, tracteur: 7 })).toEqual(m(0, MAX_PAR_GENRE, 0))
  })
  it('s’additionne sans dépasser le plafond, et se compte', () => {
    expect(ajouterMateriel(m(1, 2, 0), { wagon: 2, voiture: 1 })).toEqual(m(1, 4, 1))
    expect(ajouterMateriel(m(98, 0, 0), { locomotive: 5 })).toEqual(m(MAX_PAR_GENRE, 0, 0))
    expect(totalMateriel(m(1, 4, 1))).toBe(6)
  })
})

describe('les coffrets qui contiennent un train', () => {
  const vehicules = (id: string) => totalMateriel(ajouterMateriel(MATERIEL_VIDE, COFFRETS.find((c) => c.id === id)!.vehicules ?? {}))
  it('le 20 pièces et le 45 pièces apportent chacun trois véhicules, dont une locomotive ; le 50 pièces, aucun', () => {
    expect(vehicules('lillabo-20')).toBe(3)
    expect(vehicules('lillabo-45')).toBe(3)
    expect(vehicules('lillabo-50')).toBe(0)
    for (const id of ['lillabo-20', 'lillabo-45']) expect(COFFRETS.find((c) => c.id === id)!.vehicules, id).toEqual({ locomotive: 1, wagon: 2 })
  })
})

describe('la longueur du train', () => {
  it('les véhicules se suivent sans se toucher : 62 mm derrière la locomotive, puis 54 mm entre deux', () => {
    expect(reculs(1)).toEqual([0])
    expect(reculs(3)).toEqual([0, 62, 116])
    expect(reculs(5)).toEqual([0, 62, 116, 170, 224])
  })
  it('se mesure du nez de la locomotive à l’arrière du dernier véhicule', () => {
    expect(longueurTrain(1)).toBe(64)
    expect(longueurTrain(3)).toBe(172)
    expect(longueurTrain(4)).toBe(226)
  })
})

describe('la composition du train qui roule', () => {
  it('sans rien compter, le train reste celui d’avant : la locomotive et deux véhicules assortis', () => {
    expect(composerTrain(MATERIEL_VIDE, 'electrique', GRAND)).toEqual(['locomotive', 'voiture', 'voiture'])
    expect(composerTrain(MATERIEL_VIDE, 'grandeVitesse', GRAND)).toEqual(['locomotive', 'voiture', 'voiture'])
    expect(composerTrain(MATERIEL_VIDE, 'vapeur', GRAND)).toEqual(['locomotive', 'wagon', 'wagon'])
    expect(composerTrain(MATERIEL_VIDE, 'diesel', GRAND)).toEqual(['locomotive', 'wagon', 'wagon'])
    // Même sur une voie minuscule : rien ne change pour qui n'a rien compté.
    expect(composerTrain(MATERIEL_VIDE, 'vapeur', 100)).toHaveLength(3)
  })
  it('suit les nombres comptés : la locomotive devant, puis les wagons, puis les voitures', () => {
    expect(composerTrain(m(1, 2, 1), 'electrique', GRAND)).toEqual(['locomotive', 'wagon', 'wagon', 'voiture'])
    expect(composerTrain(m(1, 0, 3), 'vapeur', GRAND)).toEqual(['locomotive', 'voiture', 'voiture', 'voiture'])
    expect(composerTrain(m(1, 0, 0), 'diesel', GRAND)).toEqual(['locomotive'])
  })
  it('a toujours une locomotive, et une seule, quoi qu’on ait compté', () => {
    expect(composerTrain(m(0, 2, 0), 'diesel', GRAND)).toEqual(['locomotive', 'wagon', 'wagon'])
    expect(composerTrain(m(3, 1, 0), 'diesel', GRAND)).toEqual(['locomotive', 'wagon'])
    expect(composerTrain(m(1, 5, 5), 'diesel', 10)).toEqual(['locomotive'])
  })
  it('ne dépasse jamais sept véhicules, et garde alors des deux genres comptés', () => {
    const train = composerTrain(m(1, 50, 2), 'vapeur', GRAND)
    expect(train).toHaveLength(MAX_VEHICULES)
    expect(train).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'wagon', 'voiture', 'voiture'])
    expect(composerTrain(m(1, 9, 9), 'vapeur', GRAND)).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'voiture', 'voiture', 'voiture'])
    // Une place de trop à autant des deux : c'est un wagon qui reste au garage.
    expect(composerTrain(m(1, 2, 2), 'vapeur', 286)).toEqual(['locomotive', 'wagon', 'voiture', 'voiture'])
  })
  it('sans rien compter, chacun des huit trains a sa propre suite', () => {
    const suites = Object.fromEntries(LOCOMOTIVES.map((l) => [l.id, composerTrain(MATERIEL_VIDE, l.id, GRAND).slice(1)]))
    expect(suites).toEqual({
      electrique: ['voiture', 'voiture'],
      vapeur: ['wagon', 'wagon'],
      diesel: ['wagon', 'wagon'],
      grandeVitesse: ['voiture', 'voiture'],
      tramtrain: ['voiture', 'voiture', 'voiture'],
      regional: ['voiture', 'voiture'],
      marchandises: ['wagon', 'wagon'],
      autorail: [],
    })
  })
  it('les rames qui ne se défont pas gardent leur composition, quoi qu’on ait compté', () => {
    expect(LOCOMOTIVES.filter((l) => l.indivisible).map((l) => l.id)).toEqual(['grandeVitesse', 'tramtrain', 'autorail'])
    for (const compte of [m(1, 0, 0), m(1, 5, 0), m(2, 3, 4), m(0, 0, 99)]) {
      expect(composerTrain(compte, 'tramtrain', GRAND)).toEqual(['locomotive', 'voiture', 'voiture', 'voiture'])
      expect(composerTrain(compte, 'grandeVitesse', GRAND)).toEqual(['locomotive', 'voiture', 'voiture'])
      expect(composerTrain(compte, 'autorail', GRAND)).toEqual(['locomotive'])
    }
  })
  it('derrière les autres, le compte dit combien de véhicules suivent, et le modèle à quoi ils ressemblent', () => {
    // Les trains de bois d'origine savent tirer des wagons et des voitures : chacun garde son genre.
    for (const id of ['electrique', 'vapeur', 'diesel'] as const) expect(composerTrain(m(1, 2, 1), id, GRAND), id).toEqual(['locomotive', 'wagon', 'wagon', 'voiture'])
    // Le train régional n'a que des voitures à étage, la locomotive de marchandises que des wagons : le nombre compté, leur forme à eux.
    expect(composerTrain(m(1, 2, 1), 'regional', GRAND)).toEqual(['locomotive', 'voiture', 'voiture', 'voiture'])
    expect(composerTrain(m(1, 2, 1), 'marchandises', GRAND)).toEqual(['locomotive', 'wagon', 'wagon', 'wagon'])
    expect(composerTrain(m(1, 0, 4), 'marchandises', GRAND)).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'wagon'])
    expect(composerTrain(m(1, 0, 0), 'regional', GRAND)).toEqual(['locomotive'])
    expect(composerTrain(m(1, 40, 40), 'regional', GRAND)).toHaveLength(MAX_VEHICULES)
  })
  it('ne se mord jamais la queue : il reste toujours de la voie libre entre le dernier véhicule et la locomotive', () => {
    // Les rames qui ne se défont pas ne sont pas raccourcies : leur place sur le plus petit rond est vérifiée avec leurs dessins.
    for (const l of LOCOMOTIVES.filter((x) => !x.indivisible)) {
      for (let tour = 50; tour <= 2500; tour += 37) {
        for (const compte of [m(1, 1, 0), m(1, 3, 2), m(2, 20, 20), m(0, 0, 99)]) {
          const n = composerTrain(compte, l.id, tour).length
          expect(n).toBeGreaterThanOrEqual(1)
          if (n > 1) expect(longueurTrain(n) + MARGE_TRAIN, `${l.id}, tour de ${tour} mm, ${n} véhicules`).toBeLessThanOrEqual(tour)
        }
      }
    }
  })
  it('sur une voie courte, il perd des véhicules mais reste le plus long possible', () => {
    // 280 mm de voie : la locomotive et trois wagons font 226 mm, plus 60 mm de marge, c'est trop ; deux wagons tiennent.
    expect(composerTrain(m(1, 4, 0), 'vapeur', 280)).toEqual(['locomotive', 'wagon', 'wagon'])
    expect(composerTrain(m(1, 4, 0), 'vapeur', 172 + MARGE_TRAIN)).toHaveLength(3)
    expect(composerTrain(m(1, 4, 0), 'vapeur', 172 + MARGE_TRAIN - 1)).toHaveLength(2)
    // En chiffres : deux wagons font 172 mm, et il faut six centimètres de voie libre derrière eux.
    expect(composerTrain(m(1, 4, 0), 'vapeur', 232)).toHaveLength(3)
    expect(composerTrain(m(1, 4, 0), 'vapeur', 231)).toHaveLength(2)
  })
  it('sur le plus petit rond de huit courbes, le train le plus long tient en entier', () => {
    expect(composerTrain(m(1, 30, 30), 'electrique', PETIT_ROND)).toHaveLength(MAX_VEHICULES)
    expect(longueurTrain(MAX_VEHICULES) + MARGE_TRAIN).toBeLessThan(PETIT_ROND)
  })
})

describe('la voie que le train peut occuper', () => {
  it('sur une boucle, c’est le tour entier', () => {
    expect(voiePortante(1143, 1143, 0)).toBe(1143)
    // Le jeu d'un circuit qui se referme « à peu près » ne l'ouvre pas.
    expect(voiePortante(1143, 1140, 8)).toBe(1143)
  })
  it('sur une voie qui ne se referme pas, ce sont les rails posés, sans le retour par le vide', () => {
    // Une seule droite longue : 216 mm de rail, et un chemin de 420 mm si l'on compte le retour.
    expect(voiePortante(420, 216, 216)).toBe(216)
    expect(voiePortante(420, 216, 9)).toBe(216)
  })
  it('une droite longue toute seule porte une locomotive et un wagon, pas davantage', () => {
    const voie = voiePortante(420, 216, 216)
    const train = composerTrain(m(1, 3, 0), 'vapeur', voie)
    expect(train).toEqual(['locomotive', 'wagon'])
    expect(longueurTrain(train.length)).toBeLessThanOrEqual(216)
  })
})
