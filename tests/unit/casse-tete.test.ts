import { describe, expect, it } from 'vitest'
import { bilan, PALETTE } from '../../src/domaine/atelier'
import { casseTetes, etatDuCasseTete, indice, indicePrevu, NIVEAUX_CASSE_TETE, railsRestants, type CasseTete } from '../../src/domaine/casse-tete'
import { compter, type Element } from '../../src/domaine/circuit'
import { catalogue, COFFRET_ESSAI, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'

const cat = indexer(catalogue(COTES_DEFAUT))
const L = COTES_DEFAUT.largeur
const lettre = (e: Element) => PALETTE.find((g) => g.element.piece === e.piece && g.element.sens === e.sens)!.cle
const geste = (cle: string) => PALETTE.find((g) => g.cle === cle)!.element
/** Un rond de huit grandes courbes : les quatre dernières sont à trouver. */
const rond: CasseTete = { debut: Array(4).fill(geste('G')), solution: Array(4).fill(geste('G')) }

describe('casse-tête « rails comptés »', () => {
  const niveaux = casseTetes(COFFRET_ESSAI.contenu, cat, L)

  it('a trois niveaux : 4, 8 et 12 rails à trouver', () => {
    expect(NIVEAUX_CASSE_TETE).toEqual([4, 8, 12])
    expect(niveaux).toHaveLength(3)
    expect(niveaux[0]!.length).toBeGreaterThan(0)
    expect(niveaux[1]!.length).toBeGreaterThan(0)
  })

  it('ne fabrique que des grilles qui ont une solution, avec les rails de la caisse, à plat', () => {
    niveaux.forEach((grilles, i) => {
      for (const t of grilles) {
        const tout = [...t.debut, ...t.solution]
        expect(t.solution).toHaveLength(NIVEAUX_CASSE_TETE[i]!)
        expect(t.debut.length).toBeGreaterThanOrEqual(4)
        expect(bilan(tout, cat, L).etat).toBe('ferme')
        for (const [id, n] of Object.entries(compter({ id: '', nom: '', elements: tout }))) {
          expect(n).toBeLessThanOrEqual(COFFRET_ESSAI.contenu[id]!)
          expect(id).toMatch(/^(droite-longue|droite-courte|courbe-grande|courbe-petite)$/)
        }
      }
    })
  })

  it('donne la même grille à la même caisse, et rien si la caisse est trop petite', () => {
    expect(casseTetes(COFFRET_ESSAI.contenu, cat, L)).toEqual(niveaux)
    expect(casseTetes({ 'droite-longue': 3 }, cat, L)).toEqual([[], [], []])
  })

  it('compte les rails qu’il reste et reconnaît la boucle fermée', () => {
    expect(railsRestants(rond, [])).toEqual({ 'courbe-grande': 4 })
    expect(etatDuCasseTete(rond, [], cat, L)).toBe('encore')
    expect(railsRestants(rond, [geste('G')])).toEqual({ 'courbe-grande': 3 })
    expect(etatDuCasseTete(rond, rond.solution, cat, L)).toBe('gagne')
    expect(etatDuCasseTete(rond, Array(4).fill(geste('D')), cat, L)).not.toBe('gagne')
  })

  it('accepte une fermeture autre que la solution prévue', () => {
    // Un stade : la droite longue et la courte d'un côté peuvent changer de place, la boucle se ferme quand même.
    const e = (s: string) => [...s].map(geste)
    const stade: CasseTete = { debut: e('LCGGGG'), solution: e('LCGGGG') }
    expect(etatDuCasseTete(stade, e('CLGGGG'), cat, L)).toBe('gagne')
  })

  it('donne un seul rail d’indice à la fois, jusqu’à la fermeture', () => {
    for (const t of [rond, niveaux[0]![0]!, niveaux[1]![0]!]) {
      const posees: Element[] = []
      while (posees.length < t.solution.length) {
        const i = indice(t, posees, cat, L)
        expect(i).not.toBe('retirer')
        posees.push(i as Element)
      }
      expect(etatDuCasseTete(t, posees, cat, L)).toBe('gagne')
    }
  })

  it('après un autre choix qui marche encore, l’indice suit ce choix ; après une impasse, il dit de retirer', () => {
    const e = (s: string) => [...s].map(geste)
    const t: CasseTete = { debut: [...e('LC'), ...e('GGGG')], solution: e('LCGGGG') }
    expect(lettre(indice(t, e('C'), cat, L) as Element)).toBe('L')
    expect(indice(rond, e('D'), cat, L)).toBe('retirer')
  })
})

describe('indicePrevu', () => {
  const t: CasseTete = { debut: [], solution: [geste('G'), geste('D')] }
  it('donne le rail suivant tant que la solution est suivie, sinon rien : il faut chercher', () => {
    expect(indicePrevu(t, [])).toEqual(geste('G'))
    expect(indicePrevu(t, [geste('G')])).toEqual(geste('D'))
    expect(indicePrevu(t, [geste('D')])).toBeNull()
    expect(indicePrevu(t, t.solution)).toBeNull()
  })
})
