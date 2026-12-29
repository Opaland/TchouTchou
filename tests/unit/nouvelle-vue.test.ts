import { beforeEach, expect, it } from 'vitest'
import { garderNouvelleVue, nouvelleVueVoulue } from '../../src/etat/preferences'

beforeEach(() => localStorage.clear())

it('la nouvelle vue en 3D ne se montre que si on l’a demandée, et le choix se garde', () => {
  expect(nouvelleVueVoulue()).toBe(false)
  garderNouvelleVue(true)
  expect(nouvelleVueVoulue()).toBe(true)
  garderNouvelleVue(false)
  expect(nouvelleVueVoulue()).toBe(false)
  expect(localStorage.length).toBe(0)
})
