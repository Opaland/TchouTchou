import { describe, expect, it } from 'vitest'
import { echantillonner, longueurDeVoie, longueurTotale, type Circuit } from '../../src/domaine/circuit'
import { creerParcours } from '../../src/domaine/conduite'
import { courbesEnchainees, direDuree, direMetres, dureeDuTour, notes, partDeDroites, ranger, surprises } from '../../src/domaine/notes'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'

const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })
const ROND = circuit('GGGGGGGG')
const OVALE = circuit('LLGGGGLLGGGG')
const HUIT = circuit('CCDDCDDCDDMCCNGGCGGCGGLL')

describe('la longueur de voie et la durée du tour', () => {
  it('un rond de huit grandes courbes fait 1,29 m de voie', () => {
    expect(longueurTotale(ROND, cat)).toBeCloseTo(2 * Math.PI * 205, 3)
    expect(direMetres(longueurTotale(ROND, cat))).toBe('1,29 m')
    expect(direMetres(4300)).toBe('4,30 m')
  })

  it('le train de la vue en relief ralentit en courbe : le tour dure plus que la longueur divisée par 150 mm/s', () => {
    // Dans une courbe de 205 mm, « doucement » donne 150 × (1 − 30 / 205) = 128 mm/s.
    const attendu = longueurTotale(ROND, cat) / (150 * (1 - 30 / 205))
    expect(dureeDuTour(ROND, cat)!).toBeGreaterThan(attendu - 0.2)
    expect(dureeDuTour(ROND, cat)!).toBeLessThan(attendu + 0.2)
  })

  it('les droites vont plus vite que les courbes, « vite » plus que « doucement », et la montée ralentit', () => {
    const moyenne = (c: Circuit) => longueurTotale(c, cat) / dureeDuTour(c, cat)!
    expect(moyenne(OVALE)).toBeGreaterThan(moyenne(ROND) + 5)
    expect(moyenne(OVALE)).toBeLessThan(150)
    expect(dureeDuTour(OVALE, cat, 'vite')!).toBeLessThan(dureeDuTour(OVALE, cat)! / 2)
    const plat = circuit('LLLGGGGLLLGGGG')
    const pont = circuit('MLNGGGGLLLGGGG')
    // Pas seulement parce que la pente allonge le chemin : le train y va vraiment moins vite.
    const allure = (c: Circuit) => creerParcours(echantillonner(c, cat, 6)).total / dureeDuTour(c, cat)!
    expect(allure(pont)).toBeLessThan(allure(plat) - 0.5)
  })

  it('un croisement : les Y comptent une fois dans la voie, deux fois dans le tour du train', () => {
    const c = circuit('XWLCCCTeDDDDDLCGLwxLCCCTEGGGGGLCDL')
    expect(direMetres(longueurDeVoie(c, cat))).toBe('4,82 m')
    expect(direMetres(longueurTotale(c, cat))).toBe('5,11 m')
    expect(dureeDuTour(c, cat)!).toBeGreaterThan(longueurTotale(c, cat) / 150)
    expect(longueurDeVoie(HUIT, cat)).toBe(longueurTotale(HUIT, cat))
    // Rangé parmi d'autres, il l'est à sa longueur de voie : un circuit de 4,95 m passe devant.
    const entre = circuit('LLLLLLLLGGGGLLLLLLLGGGGCCCC')
    expect(longueurTotale(entre, cat)).toBeGreaterThan(longueurDeVoie(c, cat))
    expect(longueurTotale(entre, cat)).toBeLessThan(longueurTotale(c, cat))
    expect(ranger([c, entre], 'long', (x) => x, cat)).toEqual([entre, c])
  })

  it('rien à parcourir : pas de durée', () => {
    expect(dureeDuTour({ id: '', nom: '', elements: [] }, cat)).toBeNull()
  })

  it('se dit aux cinq secondes, puis en minutes', () => {
    expect([1, 38, 41, 57, 58, 62, 79, 122].map(direDuree)).toEqual(['environ 5 s', 'environ 40 s', 'environ 40 s', 'environ 55 s', 'environ 1 min', 'environ 1 min', 'environ 1 min 20', 'environ 2 min'])
    expect(direDuree(65)).toBe('environ 1 min 05')
  })
})

describe('les trois notes', () => {
  it('le rond : ni surprise ni droite, mais il donne le tournis', () => {
    expect(notes(ROND, cat)).toEqual({ amusant: 1, rapide: 1, tournis: 3 })
  })

  it('l’ovale file droit ; plus long, il file encore plus', () => {
    expect(partDeDroites(OVALE, cat)).toBeCloseTo(820 / (820 + 2 * Math.PI * 205), 5)
    expect(notes(OVALE, cat)).toEqual({ amusant: 1, rapide: 2, tournis: 2 })
    expect(notes(circuit('LLLLGGGGLLLLGGGG'), cat).rapide).toBe(3)
  })

  it('le huit a un pont et tourne des deux côtés', () => {
    expect(surprises(HUIT, cat)).toBe(2)
    expect(notes(HUIT, cat).amusant).toBe(2)
    expect(notes(circuit('CPDDCDDCDDMCCNGGCGGCGGLL'), cat).amusant).toBe(3)
  })

  it('la même sorte de surprise ne compte qu’une fois, à gauche comme à droite', () => {
    expect(surprises(circuit('YyYPPLGGGG'), cat)).toBe(2)
  })

  it('l’enchaînement se compte par-dessus le départ, et une droite ou une rampe le coupe', () => {
    expect(courbesEnchainees(circuit('GGLLGGGGLLGG'), cat)).toBe(180)
    expect(courbesEnchainees(circuit('GGMGG'), cat)).toBe(180)
    expect(courbesEnchainees(circuit('LGGMGN'), cat)).toBe(90)
    expect(courbesEnchainees(circuit('LgDg'), cat)).toBe(90)
  })
})

describe('le rangement des idées', () => {
  const liste = [OVALE, HUIT, ROND]
  const range = (tri: Parameters<typeof ranger>[1]) => ranger(liste, tri, (c) => c, cat).map((c) => c.nom)
  it('par longueur, dans les deux sens, ou le plus calme d’abord ; sans rien toucher à la liste', () => {
    expect(range('long')).toEqual([HUIT.nom, OVALE.nom, ROND.nom])
    expect(range('court')).toEqual([ROND.nom, OVALE.nom, HUIT.nom])
    expect(range('calme')).toEqual([HUIT.nom, OVALE.nom, ROND.nom])
    expect(range('ordre')).toEqual(liste.map((c) => c.nom))
    expect(liste).toEqual([OVALE, HUIT, ROND])
  })
  it('à longueur égale, l’ordre d’arrivée reste', () => {
    const a = circuit('LLGGGGLLGGGG')
    const b = circuit('LGGGGLLGGGGL')
    expect(ranger([b, a], 'long', (c) => c, cat)).toEqual([b, a])
    expect(ranger([a, b], 'long', (c) => c, cat)).toEqual([a, b])
  })
})
