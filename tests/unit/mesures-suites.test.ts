import { describe, expect, it } from 'vitest'
import { versGestes } from '../../src/domaine/atelier'
import { demandables } from '../../src/domaine/demande'
import { habilleur } from '../../src/domaine/equivalences'
import { depuisLienCaisse } from '../../src/domaine/lien-caisse'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { compacter } from '../../src/etat/lot'
import { useMagasin } from '../../src/etat/magasin'
import { decoder } from '../../src/domaine/partage'
import { catalogueAncien } from './anciennes'

/** Ce que les longueurs relevées au mètre changent pour ce qui était déjà gardé ou proposé. */

const cat = indexer(catalogue(COTES_DEFAUT))

describe('« Je veux… » ne propose que ce que la caisse permet de poser', () => {
  const caisse = { 'courbe-grande': 12, 'droite-longue': 6, 'droite-courte': 6, 'passage-a-niveau': 1 }

  it('un passage à niveau de 10 cm ne remplace pas seul une droite : il n’est pas proposé', () => {
    expect(demandables(caisse, cat)).not.toContain('passage-a-niveau')
  })

  it('avec une très petite droite pour compléter, il l’est', () => {
    expect(demandables({ ...caisse, 'droite-72': 1 }, cat)).toContain('passage-a-niveau')
  })
})

describe('« Modifier ce circuit » ne fait pas disparaître le passage à niveau', () => {
  it('posé seul, il devient une droite courte', () => {
    const c = indexer(catalogue(COTES_DEFAUT))
    const gestes = versGestes([{ piece: 'courbe-grande', sens: 1 }, { piece: 'passage-a-niveau' }, { piece: 'courbe-grande', sens: 1 }], c)
    expect(gestes.map((e) => e.piece)).toEqual(['courbe-grande', 'droite-courte', 'courbe-grande'])
  })
})

describe('le lot d’idées gardé avant le changement de longueurs', () => {
  const fusion = (lu: unknown) => useMagasin.persist.getOptions().merge!(lu, useMagasin.getState())
  const lot = (suite: string) => {
    const circuit = { nom: 'Ovale', elements: decoder(suite)! }
    return compacter([{ circuit: { ...circuit, id: suite }, etiquette: 'Ovale', famille: 'ovale', rails: 12, pieces: 12, emprise: { minX: 0, minY: 0, maxX: 1, maxY: 1, largeur: 1, profondeur: 1 }, avecPont: false, difficulte: 1, restantes: {} }])
  }

  it('est recalculé si un de ses circuits ne se referme plus', () => {
    // Un passage à niveau seul à la place d'une droite courte : fermé à 14,4 cm, ouvert à 10.
    expect(fusion({ lot: lot('GGGGPGGGGC') }).propositions).toBeNull()
  })

  it('revient quand tous se referment', () => {
    expect(fusion({ lot: lot('GGGGCGGGGC') }).propositions).toHaveLength(1)
  })
})

describe('le jeu entre une droite et ce qui la remplace', () => {
  it('admet 5 mm : deux petites droites pour une longue', () => {
    expect(habilleur({ 'droite-108': 2 }, cat)([{ piece: 'droite-longue' }])).toEqual([{ piece: 'droite-108' }, { piece: 'droite-108' }])
  })

  it('n’admet pas davantage', () => {
    const c = indexer(catalogueAncien({ ...COTES_BRIO, droiteLongue: 205, droiteCourte: 138 }))
    expect(habilleur({ 'droite-courte': 0, 'passage-a-niveau': 1, 'droite-72': 2 }, c)([{ piece: 'droite-courte' }])).toBeNull()
  })

  it('grandit avec le nombre de pièces quand l’atelier refait une ligne', () => {
    expect(versGestes(Array(4).fill({ piece: 'droite-108' }), cat)).toEqual(Array(2).fill({ piece: 'droite-longue' }))
  })
})

describe('un nombre mal écrit dans un lien', () => {
  it('n’est pas lu', () => {
    expect(depuisLienCaisse('#caisse=pilier.1e3')).toBeNull()
  })
})

describe('l’atelier refait au plus près une droite qui ne tombe pas juste', () => {
  it('une très grande droite (24 cm) devient une longue, pas une courte', () => {
    expect(versGestes([{ piece: 'droite-240' }], cat)).toEqual([{ piece: 'droite-longue' }])
  })
})
