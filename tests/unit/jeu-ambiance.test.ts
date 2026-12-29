import { beforeEach, expect, test } from 'vitest'
import { AMBIANCES, garderAmbiance, lireAmbiance, NOMS_AMBIANCES } from '../../src/jeu/ambiance'

beforeEach(() => localStorage.clear())

test('sans choix, ou avec une valeur inconnue, il fait beau', () => {
  expect(lireAmbiance()).toBe('beau')
  localStorage.setItem('tchoutchou-jeu-ambiance', 'grêle')
  expect(lireAmbiance()).toBe('beau')
})

test('le temps choisi est gardé, et chacun a son nom', () => {
  for (const a of AMBIANCES) {
    garderAmbiance(a)
    expect(lireAmbiance()).toBe(a)
    expect(NOMS_AMBIANCES[a]).toBeTruthy()
  }
})
