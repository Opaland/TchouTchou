import { describe, expect, it } from 'vitest'
import { CODES, bonCode, enChiffresLatins, tirerCode } from '../../src/vues/codeAdulte'

describe('la porte des grands', () => {
  it('comprend les chiffres des autres claviers', () => {
    expect(enChiffresLatins('٨١')).toBe('81')
    expect(enChiffresLatins('６７')).toBe('67')
    expect(enChiffresLatins('१२')).toBe('12')
    expect(enChiffresLatins(' 3 4 ')).toBe('34')
    expect(enChiffresLatins('abc')).toBe('abc')
  })
  it('juge le nombre, pas sa forme : zéros devant et espaces passent, le reste non', () => {
    const code = CODES[1]!
    expect(bonCode('17', code)).toBe(true)
    expect(bonCode(' 017 ', code)).toBe(true)
    expect(bonCode('١٧', code)).toBe(true)
    for (const faux of ['', ' ', '18', '1', '171', '+17', '17.0', '1e1', 'dix-sept']) expect(bonCode(faux, code), faux).toBe(false)
  })
  it('après un refus, un autre nombre est demandé, quel que soit le hasard', () => {
    for (const precedent of CODES) for (const h of [0, 0.3, 0.5, 0.99, 1]) expect(tirerCode(() => h, precedent)).not.toBe(precedent)
  })
})
