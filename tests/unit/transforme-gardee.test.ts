// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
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

  it.each([
    ['« Tout remettre à neuf »', () => useMagasin.getState().remettreANeuf()],
    ['la reprise d’une copie', () => useMagasin.getState().reprendreCopie(DONNEES_DEFAUT)],
    ['un rail remis dans la caisse', () => useMagasin.getState().noterRangement({ circuit: 'GGGGLGGGGL', faits: ['droite-longue'] })],
    ['« C’est rangé »', () => useMagasin.getState().noterRangement({ circuit: 'GGGGLGGGGL', faits: [], fini: true })],
  ])('%s l’oublie', (_, geste) => {
    garderTransformation(ovale, [], t, 1)
    geste()
    expect(localStorage.getItem(CLE_TRANSFORME)).toBeNull()
  })

  it('rien de remis dans la caisse : on garde', () => {
    garderTransformation(ovale, [], t, 1)
    useMagasin.getState().noterRangement(null)
    expect(transformationGardee(ovale, [])).not.toBeNull()
  })

  it('des rails retirés de « Mes rails » depuis : on ne reprend pas un circuit qu’on ne peut plus faire', () => {
    garderTransformation(ovale, [], t, 1)
    const cat = indexer(catalogue(COTES_DEFAUT))
    const assez = { 'courbe-grande': 8, 'droite-longue': 4 }
    expect(transformationGardee(ovale, [], { cat, inventaire: assez, appuis: assez })).not.toBeNull()
    // Le nouveau circuit demande 4 droites, le tapis n'en porte que 2.
    const moins = { 'courbe-grande': 8, 'droite-longue': 2 }
    expect(transformationGardee(ovale, [], { cat, inventaire: moins, appuis: moins })).toBeNull()
    expect(localStorage.getItem(CLE_TRANSFORME)).toBeNull()
  })

  it('« Ma pièce » dessinée ou réduite depuis : on ne reprend pas un circuit qui n’y tient plus (issue 1106)', () => {
    const cat = indexer(catalogue(COTES_DEFAUT))
    const assez = { 'courbe-grande': 8, 'droite-longue': 4 }
    const aujourdhui = { cat, inventaire: assez, appuis: assez }
    const grande = { largeur: 4000, profondeur: 4000, meubles: [] }
    const ici = { x: 1000, y: 1000, rotation: 0 }
    const petite = { largeur: 300, profondeur: 300, meubles: [] }

    garderTransformation(ovale, [], t, 1)
    expect(transformationGardee(ovale, [], { ...aujourdhui, piece: grande, largeurVoie: COTES_DEFAUT.largeur, pose: ici })).not.toBeNull()
    expect(transformationGardee(ovale, [], { ...aujourdhui, piece: petite, largeurVoie: COTES_DEFAUT.largeur, pose: ici })).toBeNull()
    expect(localStorage.getItem(CLE_TRANSFORME)).toBeNull()

    // Le circuit monté n'a plus de place non plus : le nouveau doit au moins tenir quelque part, comme à la recherche.
    garderTransformation(ovale, [], t, 1)
    expect(transformationGardee(ovale, [], { ...aujourdhui, piece: grande, largeurVoie: COTES_DEFAUT.largeur })).not.toBeNull()
    expect(transformationGardee(ovale, [], { ...aujourdhui, piece: petite, largeurVoie: COTES_DEFAUT.largeur })).toBeNull()
  })

  it.each<[string, Partial<Transformation>]>([
    ['un geste vide', { pas: [null as never] }],
    ['un geste sans genre connu', { pas: [{ genre: 'jeter' as never, piece: 'courbe-grande', rang: 1 }] }],
    ['un rang hors du circuit', { pas: [{ genre: 'poser', piece: 'courbe-grande', rang: 99 }] }],
    ['une pièce inconnue', { pas: [{ genre: 'enlever', piece: 'x', rang: 1 }] }],
    ['un appui sans place', { pas: [{ genre: 'poser', piece: 'pilier', rang: 1, appui: {} as never }] }],
    ['un rail gardé illisible', { gardes: ['a' as never] }],
    ['un rail à enlever hors du tapis', { enlever: [-1] }],
  ])('ignore %s', (_, abime) => {
    garderTransformation(ovale, [], { ...t, ...abime }, 0)
    expect(transformationGardee(ovale, [])).toBeNull()
  })

  it('un nouveau montage l’oublie', () => {
    garderTransformation(ovale, [], t, 1)
    useMagasin.getState().marquerMonte(ovale, { elements: ovale.elements, manque: {} })
    expect(localStorage.getItem(CLE_TRANSFORME)).toBeNull()
  })
})
