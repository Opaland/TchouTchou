/** « Mon circuit », en haut du menu du jeu (issue 911). */
import { describe, expect, it } from 'vitest'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { dernierJouable } from '../../src/jeu/domaine/libre'

const cat = indexer(catalogue(COTES_DEFAUT))
const G: Element = { piece: 'courbe-grande', sens: 1 }
const rond = (nom: string): Circuit => ({ id: nom, nom, elements: Array.from({ length: 8 }, () => G) })
const ouvert: Circuit = { id: 'o', nom: 'ouvert', elements: [G, G] }

describe('« Mon circuit »', () => {
  it('est le dernier gardé', () => {
    expect(dernierJouable([rond('ancien'), rond('nouveau')], cat)?.garde.nom).toBe('nouveau')
  })
  it('saute ceux où l’on ne peut pas jouer', () => {
    expect(dernierJouable([rond('ancien'), ouvert], cat)?.garde.nom).toBe('ancien')
  })
  it('regarde le circuit tel qu’il est monté, rails échangés compris', () => {
    const monte = { ...ouvert, elements: rond('r').elements }
    const trouve = dernierJouable([ouvert], cat, undefined, () => monte)
    expect(trouve?.garde).toBe(ouvert)
    expect(trouve?.monte).toBe(monte)
    expect(dernierJouable([rond('r')], cat, undefined, (c) => ({ ...c, elements: ouvert.elements }))).toBeNull()
  })
  it('n’existe pas sans circuit gardé, ni quand aucun ne se joue', () => {
    expect(dernierJouable([], cat)).toBeNull()
    expect(dernierJouable([ouvert], cat)).toBeNull()
  })
})
