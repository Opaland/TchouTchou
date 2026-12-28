import { describe, expect, it } from 'vitest'
import { versGestes } from '../../src/domaine/atelier'
import type { Element } from '../../src/domaine/circuit'
import { assainirAvancement } from '../../src/domaine/montage'
import { decoder, depuisFragment, encoder, versFragment } from '../../src/domaine/partage'
import { assainir } from '../../src/domaine/sauvegarde'
import { compacter, relire } from '../../src/etat/lot'
import type { Proposition } from '../../src/domaine/solveur'

/** Un circuit de 500 pièces passe partout où un circuit se garde ou se relit : sans quoi le géant serait coupé ou perdu. */
describe('un circuit de 500 pièces', () => {
  const elements = Array<Element>(500).fill({ piece: 'courbe-grande', sens: 1 })
  const circuit = { id: 'G'.repeat(500), nom: 'Le géant', elements }

  it('passe par un lien', () => {
    expect(decoder(encoder(circuit))).toHaveLength(500)
    expect(depuisFragment(versFragment(circuit))?.elements).toHaveLength(500)
  })

  it('reste dans les favoris, à l’atelier et au montage', () => {
    const d = assainir({ favoris: [{ circuit, ajoute: 1 }], brouillon: { elements, nom: '' }, dejaVus: [circuit.id] })
    expect(d.favoris[0]?.circuit.elements).toHaveLength(500)
    expect(d.brouillon?.elements).toHaveLength(500)
    expect(d.dejaVus).toHaveLength(1)
    expect(versGestes(elements)).toHaveLength(500)
    expect(assainirAvancement({ circuit: circuit.id, etape: 450, absentes: [] })).not.toBeNull()
  })

  it('reste dans le lot d’idées gardé', () => {
    const p: Proposition = {
      circuit,
      etiquette: 'Le géant',
      famille: 'geant',
      rails: 500,
      pieces: 500,
      emprise: { minX: 0, minY: 0, maxX: 1, maxY: 1, largeur: 1, profondeur: 1 },
      avecPont: false,
      difficulte: 3,
      restantes: {},
    }
    expect(relire(compacter([p]))?.[0]?.circuit.elements).toHaveLength(500)
  })
})
