import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { creerTrajet, trainSurLaVoie } from '../../src/domaine/trajet'

const cat = indexer(catalogue(COTES_DEFAUT))
const rond: Circuit = { id: 'rond', nom: 'Rond', elements: Array.from({ length: 8 }, () => ({ piece: 'courbe-grande' })) }
// Deux droites, un demi-tour, un pont (rampe qui monte, rampe qui descend), un demi-tour.
const colline: Circuit = {
  id: 'colline',
  nom: 'La colline',
  elements: [
    { piece: 'droite-longue' },
    { piece: 'droite-longue' },
    ...Array.from({ length: 4 }, () => ({ piece: 'courbe-grande' })),
    { piece: 'rampe', sens: 1 as const },
    { piece: 'rampe', sens: -1 as const },
    ...Array.from({ length: 4 }, () => ({ piece: 'courbe-grande' })),
  ],
}

describe('le trajet du petit train sur le plan', () => {
  it('un tour de rond mesure le périmètre du cercle', () => {
    const t = creerTrajet(rond, cat)
    expect(t.total).toBeCloseTo(2 * Math.PI * COTES_DEFAUT.rayon, 3)
  })

  it('part du départ, cap devant lui', () => {
    const p = creerTrajet(rond, cat).a(0)
    expect(p.x).toBeCloseTo(0, 6)
    expect(p.y).toBeCloseTo(0, 6)
    expect(p.cap).toBeCloseTo(0, 6)
    expect(p.element).toBe(0)
  })

  it('à mi-tour, il est en face, tourné dans l’autre sens', () => {
    const t = creerTrajet(rond, cat)
    const p = t.a(t.total / 2)
    expect(p.x).toBeCloseTo(0, 3)
    expect(p.y).toBeCloseTo(2 * COTES_DEFAUT.rayon, 3)
    expect(Math.abs(p.cap)).toBeCloseTo(180, 3)
    // Juste après la jointure, il est sur la cinquième courbe.
    expect(t.a(t.total / 2 + 1).element).toBe(4)
  })

  it('après un tour complet, ou en reculant, il retombe sur la voie', () => {
    const t = creerTrajet(rond, cat)
    const un = t.a(100)
    const deux = t.a(100 + 3 * t.total)
    expect(deux.x).toBeCloseTo(un.x, 6)
    expect(deux.y).toBeCloseTo(un.y, 6)
    expect(deux.element).toBe(un.element)
    // Un wagon derrière la locomotive au départ est sur la dernière pièce, pas hors de la voie.
    const derriere = t.a(-50)
    expect(derriere.element).toBe(7)
    expect(Math.hypot(derriere.x, derriere.y)).toBeCloseTo(2 * COTES_DEFAUT.rayon * Math.sin(50 / COTES_DEFAUT.rayon / 2), 3)
  })

  it('dit sur quelle pièce il roule, et si elle est en l’air', () => {
    const t = creerTrajet(colline, cat)
    const surLaDroite = t.a(COTES_DEFAUT.droiteLongue * 1.5)
    expect(surLaDroite.element).toBe(1)
    expect(surLaDroite.enLAir).toBe(false)
    const demiTour = Math.PI * COTES_DEFAUT.rayon
    const surLaRampe = t.a(2 * COTES_DEFAUT.droiteLongue + demiTour + COTES_DEFAUT.rampe * 0.9)
    expect(surLaRampe.element).toBe(6)
    expect(surLaRampe.enLAir).toBe(true)
  })

  it('passe par-dessus la rampe dès que son nez la touche, et jusqu’à ce que sa queue la quitte', () => {
    const t = creerTrajet(colline, cat)
    const pied = 2 * COTES_DEFAUT.droiteLongue + Math.PI * COTES_DEFAUT.rayon
    const arrivee = pied + 2 * COTES_DEFAUT.rampe
    // Tout en bas de la rampe, à peine monté : elle ne doit pas le recouvrir.
    expect(t.a(pied + 5).enLAir).toBe(true)
    expect(t.a(arrivee - 5).enLAir).toBe(true)
    // Son milieu est encore au sol, mais un véhicule de 68 mm a déjà le nez, ou encore la queue, sur la rampe.
    expect(t.a(pied - 20, 34).enLAir).toBe(true)
    expect(t.a(arrivee + 20, 34).enLAir).toBe(true)
    // Plus loin, il est bien au sol : un pont passerait au-dessus de lui.
    expect(t.a(pied - 40, 34).enLAir).toBe(false)
    expect(t.a(arrivee + 40, 34).enLAir).toBe(false)
  })

  it('dit à quel étage le train roule : une voie d’un étage plus haut passe par-dessus lui (issue 1062)', () => {
    // Deux montées de suite, un palier à chaque étage.
    const M = { piece: 'rampe', sens: 1 as const }
    const N = { piece: 'rampe', sens: -1 as const }
    const L = { piece: 'droite-longue' }
    const tours: Circuit = { id: 't', nom: 't', elements: [L, L, M, L, L, M, L, L, N, N] }
    const t = creerTrajet(tours, cat)
    const l = COTES_DEFAUT.droiteLongue
    const r = COTES_DEFAUT.rampe
    expect(t.a(l).etage).toBe(0)
    expect(t.a(2 * l + r + l).etage).toBe(1)
    expect(t.a(4 * l + 2 * r + l).etage).toBe(2)
    // Le nez sur la seconde rampe : il monte déjà au 2e.
    expect(t.a(4 * l + r - 20, 34).etage).toBe(2)
  })

  it('un circuit vide ou fait de pièces inconnues ne fait rien rouler', () => {
    const vide = creerTrajet({ id: 'v', nom: '', elements: [] }, cat)
    expect(vide.total).toBe(0)
    expect(vide.a(12)).toMatchObject({ x: 0, y: 0, element: 0 })
    const fantome = creerTrajet({ id: 'f', nom: '', elements: [{ piece: 'inconnue' }] }, cat)
    expect(fantome.total).toBe(0)
    expect(fantome.a(12)).toMatchObject({ x: 0, y: 0, element: 0 })
  })
})

describe('le train compté sur la voie', () => {
  /** Un tout petit ovale à qui il manque `trou` mm d'un côté pour se refermer ; `rails` mm de voie en tout. */
  const presqueOvale = (rails: number, trou: number) => {
    const cotes = { ...COTES_DEFAUT, droiteCourte: 40, droiteLongue: 40 + trou, rayon: (rails - 80 - trou) / (2 * Math.PI) }
    const demiTour = Array.from({ length: 4 }, () => ({ piece: 'courbe-grande' }))
    const ovale: Circuit = { id: 'ovale', nom: 'Ovale', elements: [{ piece: 'droite-courte' }, ...demiTour, { piece: 'droite-longue' }, ...demiTour] }
    return trainSurLaVoie(ovale, indexer(catalogue(cotes)), { locomotive: 1, wagon: 6, voiture: 0 }, 'vapeur').length
  }

  // Trois wagons demandent 286 mm de voie : ici, il y en a moins en rails, et plus en comptant le trou.
  it.each([9, 12, 19])('un trou de %i mm n’est pas de la voie : seuls les rails portent le train', (trou) => {
    expect(presqueOvale(286 - trou / 2, trou)).toBe(3)
    expect(presqueOvale(287, trou)).toBe(4)
  })

  it('sous 8 mm, c’est le jeu des raccords : la voie se referme, le tour entier compte', () => {
    expect(presqueOvale(286 - 3.5, 7)).toBe(4)
  })
})
