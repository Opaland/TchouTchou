import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer, longueurAffichee, RANGEMENT, totalVoie } from '../../src/domaine/pieces'
import { demandables } from '../../src/domaine/demande'
import { depuisFragment } from '../../src/domaine/partage'
import { assainir } from '../../src/domaine/sauvegarde'
import { assainirComptage, consignes } from '../../src/ia/comptage'
import { FEUTRE } from '../../src/vues/couleurs'
import { Picto } from '../../src/vues/Picto'

/** L'aiguillage en Y : les circuits les posent à deux (`toutes-pieces.test.ts`). */

const pieces = catalogue(COTES_DEFAUT)
const cat = indexer(pieces)
const dessin = (id: string) => renderToStaticMarkup(createElement(Picto, { id }))

const LES_DEUX = [
  ['aiguillage-y', 'Y à un bouton'],
  ['aiguillage-y-boutons', 'Y à deux boutons'],
] as const

describe('les deux aiguillages en Y', () => {
  it('sont au catalogue Ikea, avec les pièces spéciales, longueur « environ », comptés comme rails et demandés à deux', () => {
    for (const [id, nom] of LES_DEUX) {
      expect(cat.get(id)).toMatchObject({ id, nom, genre: 'droite', marque: 'ikea', longueur: 144, aConfirmer: true, voie: true })
      expect(longueurAffichee(cat.get(id)!)).toBe('environ 14 cm')
      expect(RANGEMENT.find((r) => r.nom === 'Pièces spéciales')!.pieces).toContain(id)
    }
    expect(totalVoie({ 'aiguillage-y': 3, 'aiguillage-y-boutons': 2 }, cat)).toBe(5)
    expect(demandables({ 'aiguillage-y': 3, 'aiguillage-y-boutons': 2 }, cat)).toEqual(['aiguillage-y', 'aiguillage-y-boutons'])
    expect(demandables({ 'aiguillage-y': 3 }, cat)).toEqual([])
  })

  it('ont chacun leur dessin : symétrique, deux voies en X, boutons et creux inversés', () => {
    for (const [id, etroit, large] of [
      ['aiguillage-y', ['bouton'], ['creux', 'creux']],
      ['aiguillage-y-boutons', ['creux'], ['bouton', 'bouton']],
    ] as const) {
      const svg = dessin(id)
      const bouts = [...svg.matchAll(/<(circle|path) data-(bouton|creux)="(etroit|large)" data-y="([\d.]+)"([^>]*)>/g)]
      expect(bouts.filter((b) => b[3] === 'etroit').map((b) => b[2])).toEqual(etroit)
      const larges = bouts.filter((b) => b[3] === 'large')
      expect(larges.map((b) => b[2])).toEqual(large)
      // Un bouton de la taille de ceux de la mini-droite ; un creux est une encoche ouverte sur le bord, couleur du tapis, pas un disque sombre.
      const rayonMini = /<circle[^>]* r="([\d.]+)"/.exec(dessin('droite-54-tenons'))![1]
      for (const [, balise, genre, , , reste] of bouts) {
        if (genre === 'bouton') {
          expect(balise).toBe('circle')
          expect(reste).toContain(` r="${rayonMini}"`)
        } else {
          expect(balise).toBe('path')
          expect(reste).toContain(`fill="${FEUTRE}"`)
          expect(reste).toMatch(/ d="M[^"]*A[^"]*"/)
        }
      }
      // Vignette de 64 sur 48 : l'axe est à 24, les deux sorties à la même distance de lui.
      expect(Number(larges[0]![4]) + Number(larges[1]![4])).toBeCloseTo(48)
      expect(Number(larges[0]![4])).not.toBeCloseTo(24)
      // Deux voies droites, deux rainures chacune, dont deux se croisent.
      expect(svg.match(/data-rainure/g)).toHaveLength(4)
    }
  })

  it('une sauvegarde les garde, une ancienne sauvegarde et un ancien lien se relisent comme avant', () => {
    expect(assainir({ inventaire: { 'aiguillage-y': 2, 'aiguillage-y-boutons': 1 } }).inventaire).toEqual({ 'aiguillage-y': 2, 'aiguillage-y-boutons': 1 })
    expect(assainir({ inventaire: { 'aiguillage-gauche': 1 } }).inventaire).toEqual({ 'aiguillage-gauche': 1 })
    expect(depuisFragment('#circuit=GGGGYyPK&nom=a')!.elements.map((e) => e.piece).slice(4)).toEqual(['aiguillage-gauche', 'aiguillage-droit', 'passage-a-niveau', 'clochette-brio'])
  })

  it('le comptage par photo les connaît et les distingue', () => {
    const texte = consignes(pieces)
    expect(texte).toMatch(/- aiguillage-y — Y à un bouton : .*un seul bouton.*deux creux.*\(environ 144 mm\)/)
    expect(texte).toMatch(/- aiguillage-y-boutons — Y à deux boutons : .*un seul creux.*deux boutons.*\(environ 144 mm\)/)
    const ids = pieces.map((p) => p.id)
    expect(assainirComptage({ quantites: { 'aiguillage-y-boutons': 2 }, confiances: {}, remarques: [] }, ids)!.quantites).toEqual({ 'aiguillage-y-boutons': 2 })
    // Un comptage gardé d'avant ces pièces se relit sans elles.
    expect(assainirComptage({ quantites: { arbre: 1 }, confiances: {}, remarques: [] }, ids)!.quantites).toEqual({ arbre: 1 })
  })
})
