import { describe, expect, it } from 'vitest'
import { distinguer, type Trait } from '../../src/domaine/solveur'

/** Issue 1058 : le nom du second doit dire une vraie différence d'avec les premiers du même nom. */
const trait = (t: Partial<Trait>): Trait => ({ base: 'Le huit', rails: 24, largeur: 1200, profondeur: 600, avecPont: false, courbes: 'grandes', ...t })

describe('deux idées voisines du même nom', () => {
  it('le premier garde le nom nu, le second dit ses rails', () => {
    expect(distinguer(trait({}), [])).toBe('Le huit')
    expect(distinguer(trait({ rails: 20 }), [trait({})])).toBe('Le huit de 20 rails')
  })

  it('un grand côté pareil ne distingue rien : on dit les deux côtés', () => {
    expect(distinguer(trait({ profondeur: 800 }), [trait({})])).toBe('Le huit de 120 cm sur 80')
    expect(distinguer(trait({ largeur: 1500 }), [trait({})])).toBe('Le huit de 150 cm')
  })

  it('mêmes rails et même taille : le pont, puis la sorte de courbes', () => {
    expect(distinguer(trait({ avecPont: true }), [trait({})])).toBe('Le huit à pont')
    expect(distinguer(trait({}), [trait({ avecPont: true })])).toBe('Le huit sans pont')
    expect(distinguer(trait({ courbes: 'petites' }), [trait({})])).toBe('Le huit à petites courbes')
    expect(distinguer(trait({}), [trait({ courbes: 'petites' })])).toBe('Le huit à grandes courbes')
    expect(distinguer(trait({ courbes: 'deux' }), [trait({})])).toBe('Le huit aux deux courbes')
  })

  it('chaque rival du même nom compte, et un autre nom ne compte pas', () => {
    expect(distinguer(trait({ avecPont: true }), [trait({}), trait({ base: 'Le L', avecPont: true })])).toBe('Le huit à pont')
  })

  it('rien ne les distingue : un nom encore libre, jamais deux fois le même', () => {
    const premier = trait({})
    const noms = [distinguer(premier, [])]
    for (let i = 0; i < 4; i++) noms.push(distinguer(premier, noms.map((nom) => ({ ...premier, nom }))))
    expect(new Set(noms).size).toBe(noms.length)
  })
})
