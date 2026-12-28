import { describe, expect, it } from 'vitest'
import { lireNombre } from '../../src/vues/nombre'

describe('le nombre tapé dans un champ', () => {
  it('s’arrête à la virgule, au point ou à la première lettre : « 2,5 » ne fait pas 25', () => {
    expect(lireNombre('2,5')).toBe(2)
    expect(lireNombre('4.0')).toBe(4)
    expect(lireNombre('1e3')).toBe(1)
  })

  it('lit les chiffres des autres écritures', () => {
    for (const saisie of ['３４', '٣٤', '۳۴', '३४', '𝟛𝟜', '𝟑𝟒']) expect(lireNombre(saisie)).toBe(34)
  })

  it('garde les zéros de tête, les espaces de milliers et un champ vidé', () => {
    expect(lireNombre('012')).toBe(12)
    expect(lireNombre('1\u202f000')).toBe(1000)
    expect(lireNombre(' 7 ')).toBe(7)
    expect(lireNombre('')).toBe(0)
    expect(lireNombre('12345678')).toBe(123456)
  })

  it('ne dit rien d’un texte sans chiffre au début : la caisse ne change pas', () => {
    expect(lireNombre('abc')).toBeNull()
    expect(lireNombre(',5')).toBeNull()
    expect(lireNombre('-3')).toBeNull()
  })

  it('ne prend pas une fraction d’un pour zéro : « 0,5 » ne retire rien', () => {
    for (const saisie of ['0,5', '0.5', '00,05', '０,５']) expect(lireNombre(saisie)).toBeNull()
    expect(lireNombre('0,')).toBe(0)
    expect(lireNombre('0,0')).toBe(0)
  })
})
