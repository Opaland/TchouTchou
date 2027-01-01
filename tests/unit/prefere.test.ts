import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { commencerPrefere } from '../../src/etat/commencerPrefere'
import { annulerConforts, confortsEnPlus, lesConforts, reprendreConforts } from '../../src/etat/conforts'
import { describe, expect, it } from 'vitest'
import { lePrefere } from '../../src/domaine/montes'

const f = (id: string, fois?: number, dernier = 0) => ({ circuit: { id, nom: id, elements: [] }, ajoute: 0, ...(fois ? { monte: { fois, dernier } } : {}) })

describe('lePrefere', () => {
  it('le plus souvent monté ; à égalité, le plus récent', () => {
    expect(lePrefere([f('a', 2, 9), f('b', 3, 1), f('c', 3, 5)])?.id).toBe('c')
  })
  it('personne tant qu’aucun n’a été refait', () => {
    expect(lePrefere([f('a', 1), f('b')])).toBeNull()
    expect(lePrefere([])).toBeNull()
  })
})

describe('la case voyage avec la copie de secours (issue 1108)', () => {
  it('part dans le fichier, se rallume à la reprise, et l’annulation l’éteint', () => {
    commencerPrefere.garder(true)
    const lue = lireCopie(ecrireCopie(DONNEES_DEFAUT, 1000, undefined, false, lesConforts()), 2000)
    const conforts = lue.ok ? lue.conforts : undefined
    commencerPrefere.garder(false)
    expect(confortsEnPlus(conforts)).toContain('« Commencer par mon circuit préféré »')
    reprendreConforts(conforts)
    expect(commencerPrefere.actif()).toBe(true)
    annulerConforts()
    expect(commencerPrefere.actif()).toBe(false)
  })
})
