import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { decoder, depuisFragment } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { fermeture } from '../../src/domaine/tour'
import { annulerConforts, lesConforts, reprendreConforts } from '../../src/etat/conforts'
import { useRefus } from '../../src/etat/refus'
import { CLE_TRI, garderTri, lireTri, useTri } from '../../src/etat/triIdees'
import { direTour, REGLES } from '../../src/vues/direTour'
import { versFichierSvg } from '../../src/vues/exporterSvg'
import { typo } from '../../src/vues/typo'

const cat = indexer(catalogue(COTES_DEFAUT))
const mots = (phrase: string) => phrase.split(/\s+/).filter((m) => /[\p{L}\d]/u.test(m)).length

it('« 100 % » ne se coupe pas en fin de ligne (issue 1018)', () => {
  expect(typo('Réimprimez à 100 %, puis « 50 % ».')).toBe('Réimprimez à 100\u00a0%, puis «\u00a050\u00a0%\u00a0».')
})

it('un nom reçu par lien ne rend pas le SVG illisible (issue 1027)', () => {
  const nom = depuisFragment('#circuit=GGGGGGGG&nom=Rond%EF%BF%BE%EF%BF%BF')!.nom
  expect(nom).toBe('Rond')
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  expect(versFichierSvg(svg, nom)).not.toMatch(/[\ufffe\uffff]/)
})

describe('les phrases du cadran (issue 1008)', () => {
  const CIRCUITS = ['', 'L', 'G', 'g', 'GGG', 'GGg', 'DDD', 'GGD', 'GGd', 'Gg', 'GD', 'gd', 'GGGG', 'GGGGGGG', 'GGGGGGGG', 'GGGGGGGGL', 'GGGGGGGGGG', 'GGGGGGGGGGGGGGGG', 'GGGGGGGGGGGGGGGGG', 'MGGGGLGGGG', 'GGGGLLGGGGLL', 'GGGDGGGGGLD']
  it('dix mots au plus, et jamais de nombre à virgule dans une fraction', () => {
    for (const code of CIRCUITS) {
      const phrases = direTour(fermeture(code ? decoder(code)! : [], cat))
      expect(new Set(phrases).size, code).toBe(phrases.length)
      for (const p of phrases) {
        expect(mots(p), `${code} : ${p}`).toBeLessThanOrEqual(10)
        expect(p, code).not.toMatch(/,\d+\/8|demi-huitième|et demi/)
      }
    }
    for (const p of REGLES.flatMap((r) => r.split(/(?<=[.!?])\s/))) expect(mots(p), p).toBeLessThanOrEqual(10)
  })
  it('dit de combien le train a tourné, ou seulement de quel côté quand le compte n’est pas entier', () => {
    const dit = (code: string) => direTour(fermeture(decoder(code)!, cat))
    expect(dit('GGGGGGG')).toEqual(['Le train a tourné à gauche : sept huitièmes de tour.', 'Encore un huitième de tour, et l’aiguille reviendra en haut.'])
    expect(dit('DDd')).toEqual(['Le train a tourné à droite.', 'L’aiguille n’est pas encore revenue en haut.'])
    expect(dit('GGGD')).toContain('Il a pris 3/8 à gauche et 1/8 à droite.')
    expect(dit('GGGGGGGGGG').slice(0, 2)).toEqual(['Le train a tourné à gauche : un tour complet.', 'Et encore un quart de tour.'])
    expect(dit('GGGGGGGG').at(-1)).toBe('Le train est revenu au même endroit : ça ferme !')
    expect(dit('GGGGGGGGL').at(-1)).toBe('Mais le train est à 20,5\u00a0cm du départ.')
  })
})

describe('l’ordre des idées, gardé sur l’appareil (issue 1010)', () => {
  const copier = () => {
    const l = lireCopie(ecrireCopie(DONNEES_DEFAUT, 0, {}, false, lesConforts()), 0)
    return l.ok ? l.conforts : undefined
  }
  beforeEach(() => {
    localStorage.clear()
    garderTri('ordre')
    annulerConforts()
    useRefus.setState({ refuse: false })
  })

  it('se relit ; absent ou abîmé, c’est l’ordre de départ', () => {
    expect(lireTri()).toBe('ordre')
    garderTri('long')
    expect(lireTri()).toBe('long')
    for (const abime of ['', '{"long', 'LONG', 'toString', '["long"]']) {
      localStorage.setItem(CLE_TRI, abime)
      expect(lireTri(), abime).toBe('ordre')
    }
    garderTri('ordre')
    expect(localStorage.getItem(CLE_TRI)).toBeNull()
  })

  it('mémoire refusée : il vaut pour cette visite, et l’écran le dira', () => {
    const refus = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('refusé', 'QuotaExceededError')
    })
    garderTri('calme')
    refus.mockRestore()
    expect(useTri.getState().tri).toBe('calme')
    expect(useRefus.getState().refuse).toBe(true)
  })

  it('part avec la copie de secours, en revient, et s’annule', () => {
    garderTri('court')
    const conforts = copier()
    expect(conforts).toEqual({ triIdees: 'court' })
    garderTri('long')
    reprendreConforts(conforts)
    expect(lireTri()).toBe('court')
    annulerConforts()
    expect(lireTri()).toBe('long')
    // Une seconde annulation ne défait pas un choix fait depuis.
    garderTri('calme')
    annulerConforts()
    expect(lireTri()).toBe('calme')
  })

  it('une copie d’avant, ou abîmée, ne change pas l’ordre choisi ici', () => {
    expect(copier()).toEqual({})
    const texte = ecrireCopie(DONNEES_DEFAUT, 0, {}, false, { triIdees: 'court' }).replace('"court"', '"courtaud"')
    const l = lireCopie(texte, 0)
    expect(l.ok && l.conforts).toEqual({})
    garderTri('long')
    reprendreConforts({})
    expect(lireTri()).toBe('long')
    annulerConforts()
    expect(lireTri()).toBe('long')
  })
})
