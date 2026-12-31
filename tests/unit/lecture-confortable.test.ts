import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { annulerConforts, lesConforts, reprendreConforts } from '../../src/etat/conforts'
import { lectureConfortable } from '../../src/etat/lectureConfortable'

const attribut = () => document.documentElement.getAttribute('data-lecture')

beforeEach(() => {
  localStorage.clear()
  lectureConfortable.garder(false)
})

describe('« Lecture confortable »', () => {
  it('pose un attribut sur la racine, et l’enlève', () => {
    expect(attribut()).toBeNull()
    lectureConfortable.garder(true)
    expect(attribut()).toBe('confortable')
    lectureConfortable.garder(false)
    expect(attribut()).toBeNull()
  })

  it('suit un autre onglet', () => {
    localStorage.setItem(lectureConfortable.cle, 'oui')
    window.dispatchEvent(new StorageEvent('storage', { key: lectureConfortable.cle }))
    expect(attribut()).toBe('confortable')
  })

  it('le script du chargement lit la même clé et pose le même attribut', () => {
    const script = readFileSync('public/lecture.js', 'utf8')
    const jouer = () => new Function(script)()
    jouer()
    expect(attribut()).toBeNull()
    localStorage.setItem(lectureConfortable.cle, 'oui')
    jouer()
    expect(attribut()).toBe('confortable')
    expect(readFileSync('index.html', 'utf8')).toContain('<script src="./lecture.js"></script>')
  })

  it('part avec la copie de secours et en revient', () => {
    lectureConfortable.garder(true)
    const l = lireCopie(ecrireCopie(DONNEES_DEFAUT, 0, {}, false, lesConforts()), 0)
    lectureConfortable.garder(false)
    reprendreConforts(l.ok ? l.conforts : {})
    expect(attribut()).toBe('confortable')
    annulerConforts()
    expect(attribut()).toBeNull()
  })
})
