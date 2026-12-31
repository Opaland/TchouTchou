import { describe, expect, it } from 'vitest'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { deHuitiemes, direHuitiemes, ecrireHuitiemes, fermeture, longueursDuTour, tourDe } from '../../src/domaine/tour'

const cat = indexer(catalogue(COTES_DEFAUT))
const rails = (code: string) => decoder(code)!

describe('le cadran des huitièmes de tour', () => {
  it('une grande courbe vaut un huitième, une petite un demi, une droite rien', () => {
    expect(tourDe(rails('G'), cat)).toEqual({ gauche: 1, droite: 0, net: 1 })
    expect(tourDe(rails('LgC'), cat).net).toBe(0.5)
    expect(tourDe(rails('LCMN'), cat)).toEqual({ gauche: 0, droite: 0, net: 0 })
    expect(tourDe(rails('GGGGGGGG'), cat).net).toBe(8)
  })

  it('à gauche et à droite se retranchent', () => {
    expect(tourDe(rails('GGGDd'), cat)).toEqual({ gauche: 3, droite: 1.5, net: 1.5 })
    expect(Object.is(tourDe(rails('GD'), cat).net, 0)).toBe(true)
  })

  it('se dit en mots, et s’écrit court', () => {
    expect([1, 2, 3, 4, 6, 8].map(direHuitiemes)).toEqual(['un huitième de tour', 'un quart de tour', 'trois huitièmes de tour', 'un demi-tour', 'trois quarts de tour', 'un tour complet'])
    expect(direHuitiemes(-2.5)).toBe('deux huitièmes et demi de tour')
    expect(direHuitiemes(0.5)).toBe('un demi-huitième de tour')
    expect(direHuitiemes(10)).toBe('un tour complet et un quart de tour')
    expect(direHuitiemes(16)).toBe('2 tours complets')
    expect(direHuitiemes(0)).toBe('')
    expect([1, 3, 8, 16].map(deHuitiemes)).toEqual(['d’un huitième de tour', 'de trois huitièmes de tour', 'd’un tour complet', 'de 2 tours complets'])
    expect(ecrireHuitiemes(-2.5)).toBe('2,5/8')
  })

  it('huit courbes ferment ; sept non ; le tour complet ne suffit pas si l’on n’est pas revenu au même endroit', () => {
    expect(fermeture(rails('GGGGGGGG'), cat)).toMatchObject({ ferme: true, face: true, net: 8, diagonale: false })
    expect(fermeture(rails('GGGGGGG'), cat)).toMatchObject({ ferme: false, face: false })
    const ailleurs = fermeture(rails('GGGGGGGGL'), cat)
    expect(ailleurs).toMatchObject({ ferme: false, face: true, net: 8 })
    expect(ailleurs.ecart).toBeCloseTo(COTES_DEFAUT.droiteLongue)
    expect(fermeture([], cat).ferme).toBe(false)
    // Montée sur une rampe et jamais redescendue : la voie revient au-dessus du départ, pas dessus.
    expect(fermeture(rails('MGGGGLGGGG'), cat).ferme).toBe(false)
  })

  it('dit s’il y a une droite en diagonale, là où les longueurs tombent rarement juste', () => {
    expect(fermeture(rails('GGLGGGGLGG'), cat).diagonale).toBe(false)
    expect(fermeture(rails('GLGGGGLGGG'), cat).diagonale).toBe(true)
  })

  it('pour les grands : les longueurs viennent des mesures de la maison', () => {
    const l = longueursDuTour(cat)
    expect(l.courbe).toBeCloseTo((205 * Math.PI) / 4)
    expect(l.droite).toBe(205)
    expect(l.diagonale).toBeCloseTo(145, 0)
  })
})
