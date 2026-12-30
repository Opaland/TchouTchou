import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { planches } from '../../src/domaine/collection'
import type { Circuit } from '../../src/domaine/circuit'
import { COTES_DEFAUT } from '../../src/domaine/pieces'
import { decoder } from '../../src/domaine/partage'
import { debutDeRotation, signature } from '../../src/domaine/signature'
import { squelette } from '../../src/domaine/solveur'
import { contraste, FEUTRE } from '../../src/vues/couleurs'
import { Picto } from '../../src/vues/Picto'

const circuit = (code: string): Circuit => ({ id: code, nom: '', elements: decoder(code)! })

/** Un tirage qui se refait à l'identique. */
function lettres(n: number, graine: number, alphabet: string): string {
  let s = ''
  for (let i = 0; i < n; i++) {
    graine = (graine * 1103515245 + 12345) % 2147483648
    s += alphabet[Math.floor((graine / 2147483648) * alphabet.length)]
  }
  return s
}

describe('la plus petite rotation', () => {
  it('est celle qu’on trouve en les essayant toutes, sur des lettres comme sur des virages', () => {
    const naive = (s: string[]) => s.map((_, i) => [...s.slice(i), ...s.slice(0, i)].join(' ')).sort()[0]
    for (let g = 1; g <= 400; g++) {
      const s = [...lettres(1 + (g % 14), g, g % 2 ? 'ab' : 'abms')].map((x, i) => (x === 'a' || x === 'b' ? `${x}${1 + ((g * i) % 12)}` : x))
      const i = debutDeRotation(s)
      expect([...s.slice(i), ...s.slice(0, i)].join(' '), s.join(' ')).toBe(naive(s))
    }
    expect(debutDeRotation('')).toBe(0)
  })

  it('le dessin de 300 circuits de 400 rails se lit en un instant (issue 223)', () => {
    const circuits = Array.from({ length: 300 }, (_, g) => circuit(lettres(400, g + 1, 'GDgdLCMN')))
    const debut = performance.now()
    for (const c of circuits) squelette(c)
    expect(performance.now() - debut).toBeLessThan(3000)
  })
})

describe('la signature d’un circuit', () => {
  it('ne se recalcule pas pour le même circuit (issue 225), mais suit ses rails', () => {
    let lectures = 0
    const elements = new Proxy(decoder('GGGGLGGGGL')!, {
      get: (t, cle, r) => {
        if (cle === 'map') lectures++
        return Reflect.get(t, cle, r) as unknown
      },
    })
    const c: Circuit = { id: 'a', nom: '', elements }
    const cle = signature(c)
    expect(signature(c)).toBe(cle)
    expect(lectures).toBe(1)
    c.elements = decoder('GGGGGGGG')!
    expect(signature(c)).toBe(signature(circuit('GGGGGGGG')))
  })
})

it('les planches de la collection ne se calculent qu’une fois (issue 469)', () => {
  expect(planches(COTES_DEFAUT)).toBe(planches({ ...COTES_DEFAUT }))
})

it('l’arbre de la caisse se détache du feutre par son trait (issue 878)', () => {
  const traits = [...renderToStaticMarkup(createElement(Picto, { id: 'arbre' })).matchAll(/<circle[^>]*stroke="(#\w{6})"/g)].map((m) => m[1]!)
  expect(traits.length).toBeGreaterThan(0)
  for (const t of traits) expect(contraste(t, FEUTRE)).toBeGreaterThanOrEqual(3)
})
