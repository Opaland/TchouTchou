import { beforeEach, describe, expect, it } from 'vitest'
import { LOCOMOTIVES } from '../../src/domaine/locomotives'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { echantillonner, longueurElement } from '../../src/domaine/circuit'
import { LETTRES } from '../../src/domaine/partage'
import {
  avertisseurLibre,
  BAISSE,
  boucler,
  dureeSonnette,
  gainAllure,
  MIX,
  NIVEAUX,
  franchit,
  piecesSonores,
  sonsUtiles,
  SONS,
  lectureCarillon,
} from '../../src/domaine/sons'
import { CLE_TRAIN, lirePreferences } from '../../src/etat/preferences'
import { VITESSES } from '../../src/domaine/conduite'

const db = (x: number) => 20 * Math.log10(x)

describe('les niveaux visés', () => {
  it('avertisseur 6 à 8 dB au-dessus du moteur, ambiance 10 à 15 dB en dessous, carillon au niveau du train', () => {
    expect(NIVEAUX.avertisseur - NIVEAUX.moteur).toBeGreaterThanOrEqual(6)
    expect(NIVEAUX.avertisseur - NIVEAUX.moteur).toBeLessThanOrEqual(8)
    expect(NIVEAUX.moteur - NIVEAUX.ambiance).toBeGreaterThanOrEqual(10)
    expect(NIVEAUX.moteur - NIVEAUX.ambiance).toBeLessThanOrEqual(15)
    expect(Math.abs(NIVEAUX.carillon - NIVEAUX.moteur)).toBeLessThanOrEqual(1)
  })

  it('doucement reste au plus 6 dB sous vite, et le niveau monte avec la vitesse', () => {
    const doux = VITESSES.doucement / VITESSES.vite
    expect(db(gainAllure(1))).toBeCloseTo(0, 6)
    expect(db(gainAllure(doux))).toBeLessThan(-1)
    expect(db(gainAllure(doux))).toBeGreaterThanOrEqual(-6)
    expect(gainAllure(0.7)).toBeGreaterThan(gainAllure(doux))
    expect(gainAllure(9)).toBe(gainAllure(1.2))
  })

  it('chaque train a son réglage de moteur et d’avertisseur', () => {
    for (const l of LOCOMOTIVES) {
      expect(MIX[l.id].moteur, l.id).toBeGreaterThan(0)
      expect(MIX[l.id].avertisseur, l.id).toBeGreaterThan(0)
    }
  })

  it('pendant l’avertisseur le train se fait discret, puis remonte en douceur', () => {
    expect(db(BAISSE.niveau)).toBeLessThanOrEqual(-6)
    expect(BAISSE.remontee).toBeGreaterThan(BAISSE.descente * 3)
  })

  it('un appui pendant que l’avertisseur sonne n’en ajoute pas un second', () => {
    expect(avertisseurLibre(3, 0)).toBe(true)
    expect(avertisseurLibre(3, 3.5)).toBe(false)
    expect(avertisseurLibre(3.6, 3.5)).toBe(true)
  })
})

describe('les sons demandés au réseau', () => {
  const rien = { modele: 'electrique' as const, ambiance: false, nuit: false, clochette: false, passage: false }

  it('seulement ceux du train choisi et de la voie', () => {
    const base = sonsUtiles(rien)
    expect(base).toContain('rouesJoint')
    expect(base).toContain('pilesMoteur')
    expect(base).toContain('pilesKlaxon')
    for (const autre of ['dieselMoteur', 'ambianceOiseaux', 'ambianceGrillons', 'clochette', 'passageANiveau'] as const) expect(base).not.toContain(autre)
  })

  it('les oiseaux le jour, les grillons la nuit, la clochette et la sonnette quand la voie les a', () => {
    expect(sonsUtiles({ ...rien, ambiance: true })).toContain('ambianceOiseaux')
    expect(sonsUtiles({ ...rien, ambiance: true, nuit: true })).toContain('ambianceGrillons')
    expect(sonsUtiles({ ...rien, clochette: true })).toContain('clochette')
    expect(sonsUtiles({ ...rien, passage: true })).toContain('passageANiveau')
  })

  it('chaque son du catalogue sert à quelque chose', () => {
    const tous = new Set(LOCOMOTIVES.flatMap((l) => [false, true].flatMap((nuit) => sonsUtiles({ modele: l.id, ambiance: true, nuit, clochette: true, passage: true }))))
    expect([...tous].sort()).toEqual(SONS.map((s) => s.id).sort())
  })
})

describe('la clochette et le passage à niveau', () => {
  it('un passage est entendu une fois, quand le train franchit le milieu de la pièce', () => {
    expect(franchit(0, 99, 100, 1000)).toBe(false)
    expect(franchit(99, 100, 100, 1000)).toBe(true)
    expect(franchit(100, 101, 100, 1000)).toBe(false)
    expect(franchit(1099, 1101, 100, 1000)).toBe(true)
    expect(franchit(5, 5, 5, 1000)).toBe(false)
    expect(franchit(0, 10, 5, 0)).toBe(false)
  })

  it('chaque pièce sonore est située au milieu de sa longueur sur le chemin du train', () => {
    const cat = indexer(catalogue(COTES_DEFAUT))
    const circuit = { id: 'x', nom: 'x', elements: [...'GGGGKGGGGP'].map((l) => LETTRES[l]!) }
    const sonores = piecesSonores(circuit, echantillonner(circuit, cat, 6), cat)
    expect(sonores.map((s) => s.quoi)).toEqual(['clochette', 'passage'])
    // Le milieu du rail à clochette : après quatre grandes courbes, et la moitié de sa longueur.
    const avant = 4 * longueurElement(circuit.elements[0]!, cat)
    expect(sonores[0]!.a).toBeCloseTo(avant + longueurElement(circuit.elements[4]!, cat) / 2, -1)
  })

  it('la sonnette dure le temps de passer, ni trop peu ni sans fin', () => {
    expect(dureeSonnette(330, 200)).toBeLessThan(dureeSonnette(150, 200))
    expect(dureeSonnette(1, 200)).toBe(6)
    expect(dureeSonnette(330, 0)).toBeGreaterThanOrEqual(1.5)
  })
})

describe('le carillon joué sur une cloche enregistrée', () => {
  it('la vitesse de lecture donne la note voulue à partir du do grave de la cloche', () => {
    expect(lectureCarillon(60)).toBe(1)
    expect(lectureCarillon(72)).toBeCloseTo(2, 6)
    expect(lectureCarillon(69)).toBeCloseTo(1.6818, 3)
  })
})

describe('une boucle dont la fin ressemble au début', () => {
  it('ne gonfle pas au raccord', () => {
    // Un moteur parfaitement régulier : la fin et le début sont en phase.
    const frequence = 8000
    const brut = Float32Array.from({ length: 8000 + 1600 }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 100 * i) / frequence))
    const boucle = boucler(brut, frequence, 0.2)
    const efficace = (d: number, f: number) => Math.sqrt(boucle.subarray(d, f).reduce((s, v) => s + v * v, 0) / (f - d))
    for (let i = 0; i < 1600; i += 160) expect(db(efficace(i, i + 160) / efficace(3000, 5000)), `à ${i}`).toBeLessThan(0.3)
  })
})

describe('le réglage de l’ambiance', () => {
  beforeEach(() => localStorage.clear())

  it('est allumé au départ, se relit éteint, et ne dérange pas les réglages d’avant', () => {
    expect(lirePreferences().ambiance).toBe(true)
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ son: false, modele: 'diesel', nuit: true }))
    expect(lirePreferences()).toEqual({ son: false, modele: 'diesel', nuit: true, ambiance: true, pupitre: false, melodie: null, mesAirs: [] })
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ ambiance: false }))
    expect(lirePreferences().ambiance).toBe(false)
  })
})

describe('les crédits affichés', () => {
  it('ne citent aucune marque de train ni de chemin de fer, même reprise d’un titre d’origine', () => {
    for (const son of SONS) expect(son.affiche ?? son.titre, son.fichier).not.toMatch(/\bICE\b|renfe|intercity|\bTGV\b|SNCF|alishan|\bELF\b|\bET22\b|\bVL10\b|\b27WE\b/i)
  })
})
