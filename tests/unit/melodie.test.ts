import { describe, expect, it } from 'vitest'
import { creerParcours } from '../../src/domaine/conduite'
import { AIRS, choisirClochettes, croisees, lireMelodie, midi, muette, NOTES, placerClochettes, PLACES, pointClochette, retenir, SILENCE } from '../../src/domaine/melodie'

describe('les clochettes', () => {
  it('ont chacune leur place, avant la fin du tour, même sur le plus petit rond', () => {
    for (const tour of [900, 1130, 4200]) {
      const places = placerClochettes(tour, 300)
      expect(new Set(places.map(Math.round)).size).toBe(PLACES)
      for (const p of places) expect(p).toBeLessThan(tour)
      // Entre la dernière note et la première du tour suivant, au moins un temps.
      const parcours = places.map((p) => (p - 300 + tour) % tour)
      expect([...parcours].sort((a, b) => a - b)).toEqual(parcours)
      expect(tour - parcours.at(-1)! + parcours[0]!).toBeGreaterThanOrEqual(2 * parcours[0]! - 1)
    }
    expect(placerClochettes(0)).toEqual([])
  })

  it('un tour complet, image par image, les fait tinter une fois chacune et dans l’ordre', () => {
    const tour = 1130
    const places = placerClochettes(tour, 1000)
    for (const pas of [3, 25, 400]) {
      const jouees: number[] = []
      for (let d = 1000; d < 1000 + tour; d += pas) jouees.push(...croisees(d, Math.min(d + pas, 1000 + tour), tour, places))
      expect(jouees).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    }
  })

  it('un train arrêté pile dessus ne la fait pas tinter sans fin', () => {
    expect(croisees(90, 100, 1000, [100])).toEqual([0])
    expect(croisees(100, 100, 1000, [100])).toEqual([])
    expect(croisees(100, 110, 1000, [100])).toEqual([])
  })

  it('les airs tiennent en huit places, et les notes montent', () => {
    for (const a of AIRS) expect(lireMelodie(a.notes)).toEqual(a.notes)
    const hauteurs = NOTES.map((_, i) => midi(i))
    expect([...hauteurs].sort((a, b) => a - b)).toEqual(hauteurs)
  })

  it('une mélodie abîmée sur l’appareil est oubliée', () => {
    for (const brut of [null, 'do', [1, 2], [0, 0, 0, 0, 0, 0, 0, 7], [0, 0, 0, 0, 0, 0, 0, 1.5], [0, 0, 0, 0, 0, 0, 0, '1']]) expect(lireMelodie(brut)).toBeNull()
    expect(muette(Array(PLACES).fill(SILENCE))).toBe(true)
    expect(muette(AIRS[0]!.notes)).toBe(false)
  })
})

describe('où poser les clochettes', () => {
  const rond = (rayon: number) => creerParcours(Array.from({ length: 180 }, (_, i) => ({ x: rayon * Math.cos((i * Math.PI) / 90), y: rayon * Math.sin((i * Math.PI) / 90), z: 0 })))

  it('elles passent de l’autre côté de la voie, ou avancent, pour éviter le décor', () => {
    const p = rond(400)
    const nu = choisirClochettes(p, 0, [])
    expect(nu.every((c) => c.cote === 'droite')).toBe(true)
    // Un sapin d'un côté : la troisième passe de l'autre.
    const sapin = { ...pointClochette(p, nu[2]!), rayon: 24 }
    expect(choisirClochettes(p, 0, [sapin])[2]!.cote).toBe('gauche')
    // La voie entière bouchée au départ : le groupe avance.
    const mur = { ...p.position(300), rayon: 90 }
    for (const c of choisirClochettes(p, 0, [mur])) {
      const q = pointClochette(p, c)
      expect(Math.hypot(q.x - mur.x, q.y - mur.y)).toBeGreaterThan(mur.rayon)
    }
  })

  it('sur une voie ouverte, aucune dans le vide entre les deux bouts', () => {
    const p = rond(400)
    for (const c of choisirClochettes(p, p.total * 0.6, [], p.total * 0.7)) expect(c.place).toBeLessThanOrEqual(p.total * 0.7)
  })

  it('jamais contre une autre voie, ni sous un pont', () => {
    // Un huit : la voie se croise à l'origine, 60 mm plus haut au second passage.
    const huit = creerParcours(Array.from({ length: 360 }, (_, i) => {
      const t = (i * Math.PI) / 180
      return { x: 600 * Math.sin(t), y: 500 * Math.sin(t) * Math.cos(t), z: i > 150 && i < 210 ? 60 : 0 }
    }))
    for (const c of choisirClochettes(huit, huit.total - 300, [])) {
      const q = pointClochette(huit, c)
      for (let d = 0; d < huit.total; d += 10) {
        const brut = Math.abs(d - c.place)
        const v = huit.position(d)
        if (Math.min(brut, huit.total - brut) > 100) expect(Math.hypot(v.x - q.x, v.y - q.y)).toBeGreaterThan(32)
      }
    }
  })
})

describe('les airs dessinés', () => {
  const air = (n: number) => Array<number>(PLACES).fill(n)
  it('retoucher son air le remplace ; partir d’un air connu en commence un autre, sans perdre le premier', () => {
    expect(retenir([air(1)], air(1), air(2), 3)).toEqual([air(2)])
    expect(retenir([air(1)], AIRS[0]!.notes, air(2), 3)).toEqual([air(2), air(1)])
    expect(retenir([air(1), air(2), air(3)], air(SILENCE), air(4), 3)).toEqual([air(4), air(1), air(2)])
  })
})
