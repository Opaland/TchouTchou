import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer, longueurAffichee } from '../../src/domaine/pieces'
import { contour, gabarits, LARGEUR_FEUILLE, lireMesure, reconnaitre } from '../../src/domaine/reconnaitre'

const cat = indexer(catalogue(COTES_DEFAUT))
const ids = (mm: number, c = cat) => reconnaitre(mm, c).candidates.map((x) => x.id)

describe('lire une mesure', () => {
  const lire = (t: string) => lireMesure(t, cat)
  it('des centimètres, avec ou sans leur unité', () => {
    for (const t of ['14,4', '14.4', ' 14,4 cm ', '14,42']) expect(lire(t), t).toEqual({ mm: 144, enMillimetres: false })
    expect(lire('5')).toEqual({ mm: 50, enMillimetres: false })
    // Un rail d'une autre marque, un peu plus long que tous les nôtres, reste en centimètres.
    expect(lire('26')).toEqual({ mm: 260, enMillimetres: false })
  })
  it('trop long pour un rail en centimètres, ou écrit « mm » : ce sont des millimètres', () => {
    for (const t of ['144', '144 mm', '144.', '143,6']) expect(lire(t), t).toEqual({ mm: 144, enMillimetres: true })
    expect(lire('50')).toEqual({ mm: 50, enMillimetres: true })
    expect(lire('14 mm')).toEqual({ mm: 14, enMillimetres: true })
  })
  it('ce qui n’est pas une mesure n’en devient pas une', () => {
    for (const t of ['', ' ', 'abc', '1e3', '0x40', '-144', '0', '14 4', '144 m', '12345']) expect(lire(t), t).toBeNull()
  })
})

describe('une longueur donne la pièce', () => {
  it('chaque rail à sa longueur attendue se retrouve parmi les réponses', () => {
    for (const p of cat.values()) if (p.voie && p.longueur) expect(ids(p.longueur), p.nom).toContain(p.id)
  })
  it('240 mm : la très grande droite, et le grand pont qui fait la même longueur', () => {
    expect(ids(240)).toEqual(['droite-240', 'grand-pont'])
  })
  it('50 mm : les trois petits rails d’abord, puis le rail à clochette', () => {
    expect(ids(50)).toEqual(['droite-72', 'droite-54-trous', 'droite-54-tenons', 'clochette-brio'])
  })
  it('146 mm : la droite courte passe devant les pièces à dessin', () => {
    expect(ids(146)[0]).toBe('droite-courte')
    expect(ids(146)).toContain('aiguillage-y')
    // Même quand une pièce à dessin en est plus proche d'un ou deux millimètres.
    expect(ids(142)[0]).toBe('droite-courte')
  })
  it('la tolérance s’arrête à cinq millimètres d’une cote connue, dix d’une cote relevée sur photo', () => {
    expect(ids(210)).toContain('droite-longue')
    expect(reconnaitre(210.1, cat).juste).toBe(false)
    expect(reconnaitre(110, cat).juste).toBe(true)
    expect(reconnaitre(110.1, cat).juste).toBe(false)
  })
  it('une droite d’une autre marque (216 mm) n’est pas affirmée : les plus proches, avec leur écart', () => {
    const r = reconnaitre(216, cat)
    expect(r.juste).toBe(false)
    expect(r.candidates).toEqual([{ id: 'droite-longue', ecart: 11 }, { id: 'rampe', ecart: 11 }])
  })
  it('très loin de tout, rien', () => {
    expect(reconnaitre(400, cat)).toEqual({ juste: false, candidates: [] })
    expect(ids(15)).toEqual([])
  })
  it('les mesures de la famille comptent, pas celles de départ', () => {
    const brio = indexer(catalogue({ ...COTES_DEFAUT, droiteLongue: 216, rampe: 216 }))
    expect(reconnaitre(216, brio)).toMatchObject({ juste: true })
    expect(ids(216, brio)[0]).toBe('droite-longue')
  })
  it('ni courbe, ni tunnel, ni pilier : ils ne se mesurent pas ainsi', () => {
    const tous = Array.from({ length: 400 }, (_, mm) => ids(mm)).flat()
    for (const id of ['courbe-grande', 'courbe-petite', 'tunnel', 'pilier', 'gare']) expect(tous).not.toContain(id)
    expect(longueurAffichee(cat.get('courbe-grande')!)).toBeNull()
  })
})

describe('le gabarit des courbes', () => {
  const [grande, petite, serree] = gabarits(COTES_DEFAUT)
  it('la grande courbe tient sur une feuille, à ses vraies dimensions', () => {
    // Corde du bord extérieur : 2 × 225 × sin(22,5°).
    expect(grande!.largeur).toBeCloseTo(172.2, 1)
    expect(grande!.largeur).toBeLessThanOrEqual(LARGEUR_FEUILLE)
    expect(grande!.exterieur - grande!.interieur).toBe(COTES_DEFAUT.largeur)
  })
  it('la petite a le même arrondi, la serrée non', () => {
    expect(petite!.exterieur).toBe(grande!.exterieur)
    expect(petite!.angle * 2).toBe(grande!.angle)
    expect(serree).toMatchObject({ id: null, interieur: 90, exterieur: 130 })
  })
  it('le contour reste dans son cadre', () => {
    for (const g of [grande!, petite!, serree!]) {
      const points = [...contour(g).matchAll(/(?:M|L| )(-?[\d.]+) (-?[\d.]+)(?=[ALZ])/g)].map((m) => [Number(m[1]), Number(m[2])] as const)
      expect(points).toHaveLength(4)
      for (const [x, y] of points) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(g.largeur + 0.01)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(g.hauteur + 0.01)
      }
    }
  })
})
