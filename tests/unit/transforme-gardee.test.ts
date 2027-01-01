// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { decoder } from '../../src/domaine/partage'
import type { Transformation } from '../../src/domaine/transforme'
import { CLE_TRANSFORME, garderTransformation, oublierTransformation, transformationGardee } from '../../src/etat/transformationGardee'
import { useMagasin } from '../../src/etat/magasin'

const c = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })
const ovale = c('GGGGLGGGGL')
const t: Transformation = {
  circuit: c('GGGGLLGGGGLL'), origine: { x: 0, y: 0, z: 0, cap: 0 }, gardes: [0], restes: [0], enlever: [1], poser: [1],
  pas: [{ genre: 'enlever', piece: 'courbe-grande', rang: 1 }, { genre: 'poser', piece: 'courbe-grande', rang: 1 }],
}

describe('la transformation en route', () => {
  beforeEach(() => localStorage.clear())

  it('se retrouve au même geste, pour le même tapis seulement', () => {
    garderTransformation(ovale, [], t, 1)
    expect(transformationGardee(ovale, [])).toEqual({ transformation: t, geste: 1 })
    expect(transformationGardee(c('GGGGGGGG'), [])).toBeNull()
    expect(transformationGardee(ovale, [2])).toBeNull()
    oublierTransformation()
    expect(transformationGardee(ovale, [])).toBeNull()
  })

  it.each(['oups', 'null', '{}', '{"de":"GGGGLGGGGL ","geste":9,"transformation":{}}'])('ignore %s', (texte) => {
    localStorage.setItem(CLE_TRANSFORME, texte)
    expect(transformationGardee(ovale, [])).toBeNull()
  })

  it('un nouveau montage l’oublie', () => {
    garderTransformation(ovale, [], t, 1)
    useMagasin.getState().marquerMonte(ovale, { elements: ovale.elements, manque: {} })
    expect(localStorage.getItem(CLE_TRANSFORME)).toBeNull()
  })
})
