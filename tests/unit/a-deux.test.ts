import { describe, expect, it } from 'vitest'
import { prenomsSaisis, quiFaitQuoi } from '../../src/domaine/a-deux'

const qui = (noms: string[], numero: number) => quiFaitQuoi(noms, numero).map((r) => `${r.role.id}:${r.prenom}`)

describe('monter à deux ou à trois (issue 87)', () => {
  it('à deux : le Navigateur et le Conducteur, qui échangent toutes les trois pièces', () => {
    const noms = ['Lou', 'Max']
    for (const n of [1, 2, 3]) expect(qui(noms, n)).toEqual(['navigateur:Lou', 'conducteur:Max'])
    for (const n of [4, 5, 6]) expect(qui(noms, n)).toEqual(['navigateur:Max', 'conducteur:Lou'])
    expect(qui(noms, 7)).toEqual(qui(noms, 1))
  })

  it('à trois : chacun passe au rôle suivant, et chacun les a tous eus après neuf pièces', () => {
    const noms = ['Lou', 'Max', 'Zia']
    expect(qui(noms, 1)).toEqual(['navigateur:Lou', 'conducteur:Max', 'chasseur:Zia'])
    expect(qui(noms, 4)).toEqual(['navigateur:Zia', 'conducteur:Lou', 'chasseur:Max'])
    expect(qui(noms, 7)).toEqual(['navigateur:Max', 'conducteur:Zia', 'chasseur:Lou'])
    expect(qui(noms, 10)).toEqual(qui(noms, 1))
  })

  it('seul, il n’y a pas de rôles', () => {
    expect(quiFaitQuoi([], 1)).toEqual([])
    expect(quiFaitQuoi(['Lou'], 1)).toEqual([])
  })

  it('les prénoms : sans blancs ni cases vides, coupés à douze signes, trois au plus', () => {
    expect(prenomsSaisis(['  Lou ', '', 'Anne   Sophie', 4, 'Maximilienne-Rose', 'Zia'])).toEqual(['Lou', 'Anne Sophie', 'Maximilienne'])
  })
})
