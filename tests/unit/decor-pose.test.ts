import { describe, expect, it } from 'vitest'
import { avancerPartiel, echantillonner, tracer, type Circuit } from '../../src/domaine/circuit'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { placerDecor } from '../../src/domaine/decor'
import { assainirDecors, deplacer, enlever, enleverPres, MAXIMA, poser, pousser, rangsPossibles, situer, situerAvec, tourner, type DecorPose } from '../../src/domaine/decor-pose'
import { arretEnGare } from '../../src/domaine/gare'
import { proposerEchange } from '../../src/domaine/echange'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { piecesSonores } from '../../src/domaine/sons'

const cat = indexer(catalogue(COTES_DEFAUT))
const largeur = COTES_DEFAUT.largeur
/** Un ovale : deux fois deux droites longues entre des demi-tours. */
const ovale: Circuit = { id: 'o', nom: 'Ovale', elements: decoder('GGGGLLGGGGLL')! }
const rond: Circuit = { id: 'r', nom: 'Rond', elements: decoder('GGGGGGGG')! }
const ecartVoie = (x: number, y: number) => Math.min(...echantillonner(ovale, cat, 6).map((p) => Math.hypot(p.x - x, p.y - y)))
const milieu = (rang: number) => avancerPartiel(tracer(ovale, cat).poses[rang]!, ovale.elements[rang]!, cat, 0.5)

describe('décors posés à la main', () => {
  it('un arbre posé sur la voie est poussé à côté, jamais sur le rail', () => {
    const m = milieu(4)
    const liste = poser([], 'arbre', m, ovale, cat, largeur)!
    const [a] = situer(liste, ovale, cat, largeur)
    expect(ecartVoie(a!.x, a!.y)).toBeGreaterThanOrEqual(48 + largeur / 2)
    expect(Math.hypot(a!.x - m.x, a!.y - m.y)).toBeLessThan(120)
  })

  it('un arbre posé loin de la voie reste sous le doigt, et deux ne se superposent pas', () => {
    let liste = poser([], 'arbre', { x: -205, y: 205 }, ovale, cat, largeur)!
    expect(liste[0]).toMatchObject({ x: -205, y: 205 })
    liste = poser(liste, 'animal', { x: -205, y: 205 }, ovale, cat, largeur)!
    expect(Math.hypot(liste[1]!.x + 205, liste[1]!.y - 205)).toBeGreaterThanOrEqual(70)
  })

  it('une seule gare, au bord de la voie, où le train s’arrête ; la reposer la déplace', () => {
    let liste = poser([], 'gare', { x: 100, y: -300 }, ovale, cat, largeur)!
    liste = poser(liste, 'gare', milieu(10), ovale, cat, largeur)!
    expect(liste).toHaveLength(1)
    const situes = situer(liste, ovale, cat, largeur)
    const gare = situes[0]!
    expect(Math.hypot(gare.x - milieu(10).x, gare.y - milieu(10).y)).toBeLessThan(150)
    const decor = placerDecor(ovale, cat, largeur, 1, situes)
    expect(decor.filter((d) => d.genre === 'gare')).toEqual([gare])
    expect(arretEnGare(ovale, cat, decor)).not.toBeNull()
  })

  it('le tunnel et le passage à niveau se calent sur la droite la plus proche, un par droite', () => {
    let liste = poser([], 'tunnel', milieu(4), ovale, cat, largeur)!
    expect(liste[0]!.rang).toBe(4)
    liste = poser(liste, 'passage', milieu(4), ovale, cat, largeur)!
    expect(liste[1]!.rang).not.toBe(4)
    expect(rangsPossibles('tunnel', ovale, cat, largeur, liste)).not.toContain(4)
  })

  it('un fichier retouché à la main : ni deux décors sur une droite, ni tunnel en haut d’un pont (issue 624)', () => {
    const tunnel = (rang: number) => ({ genre: 'tunnel' as const, x: 0, y: 0, rang, variante: 0 })
    expect(assainirDecors({ GGGGLLGGGGLL: [tunnel(4), { ...tunnel(4), genre: 'passage' }, tunnel(5)] })['GGGGLLGGGGLL']).toEqual([tunnel(4), tunnel(5)])
    const pont: Circuit = { id: 'p', nom: 'Pont', elements: decoder('MLNGGGGLLLGGGG')! }
    expect(situer([tunnel(1)], pont, cat, largeur)).toEqual([])
    expect(situer([tunnel(8)], pont, cat, largeur)).toHaveLength(1)
  })

  it('sans droite (un rond), pas de tunnel ni de passage', () => {
    expect(rangsPossibles('tunnel', rond, cat, largeur, [])).toEqual([])
    expect(poser([], 'passage', { x: 0, y: 0 }, rond, cat, largeur)).toBeNull()
  })

  it('le paysage automatique garde sa place aux décors posés, et ne change pas sans eux', () => {
    expect(placerDecor(ovale, cat, largeur, 1, [])).toEqual(placerDecor(ovale, cat, largeur, 1))
    let liste = poser([], 'tunnel', milieu(4), ovale, cat, largeur)!
    liste = poser(liste, 'arbre', { x: -205, y: 205 }, ovale, cat, largeur)!
    const situes = situer(liste, ovale, cat, largeur)
    const decor = placerDecor(ovale, cat, largeur, 1, situes)
    expect(decor.slice(0, 2)).toEqual(situes)
    // Le tunnel de la caisse est celui qu'on a posé : pas de second.
    expect(decor.filter((d) => d.genre === 'tunnel')).toHaveLength(1)
    for (const d of decor.slice(2)) for (const s of situes) expect(Math.hypot(d.x - s.x, d.y - s.y)).toBeGreaterThanOrEqual(d.rayon)
  })

  it('un passage posé à la main sonne comme un vrai', () => {
    const points = echantillonner(ovale, cat, 6)
    expect(piecesSonores(ovale, points, cat)).toEqual([])
    expect(piecesSonores(ovale, points, cat, [4]).map((p) => p.quoi)).toEqual(['passage'])
  })

  it('la gomme enlève le plus proche, et rien quand on touche à côté', () => {
    const liste = poser(poser([], 'arbre', { x: -205, y: 205 }, ovale, cat, largeur)!, 'tunnel', milieu(4), ovale, cat, largeur)!
    expect(enleverPres(liste, ovale, cat, largeur, { x: -195, y: 205 }, 60).map((d) => d.genre)).toEqual(['tunnel'])
    expect(enleverPres(liste, ovale, cat, largeur, { x: 900, y: 900 }, 60)).toEqual(liste)
  })

  it('chaque sorte a son nombre maximum', () => {
    let liste: DecorPose[] = []
    for (let i = 0; i < MAXIMA.arbre; i++) liste = poser(liste, 'arbre', { x: -205, y: 205 }, ovale, cat, largeur) ?? liste
    expect(poser(liste, 'arbre', { x: -205, y: 205 }, ovale, cat, largeur)).toBeNull()
  })

  it('ceux qui n’ont plus de place après de nouvelles mesures ne comptent pas dans le maximum, et rien n’est perdu en relisant (#625)', () => {
    // Loin dans un coin : ramenés au bord d'un circuit devenu plus petit, ils n'y tiennent plus tous.
    const tas = (genre: 'animal' | 'arbre', n: number): DecorPose[] => Array.from({ length: n }, (_, variante) => ({ genre, x: 3000, y: -3000, variante }))
    const liste = [...tas('animal', MAXIMA.animal), ...tas('arbre', MAXIMA.arbre)]
    const arbres = (l: DecorPose[]) => situer(l, ovale, cat, largeur).filter((d) => d.genre === 'arbre').length
    const vus = arbres(liste)
    expect(vus).toBeLessThan(MAXIMA.arbre)
    const plus = poser(liste, 'arbre', { x: -205, y: 205 }, ovale, cat, largeur)!
    expect(plus).toHaveLength(liste.length + 1)
    expect(arbres(plus)).toBe(vus + 1)
    expect(assainirDecors({ GGGGLLGGGGLL: plus }).GGGGLLGGGGLL).toEqual(plus)
    // Les vaches, toutes dessinées, sont bien au complet.
    expect(poser(liste, 'animal', { x: -205, y: 205 }, ovale, cat, largeur)).toBeNull()
  })

  it('déplacer n’en ajoute pas : avec des arbres gardés sans place et vingt visibles, chacun bouge encore', () => {
    const tas = (genre: 'animal' | 'arbre', n: number): DecorPose[] => Array.from({ length: n }, (_, variante) => ({ genre, x: 3000, y: -3000, variante }))
    let liste = [...tas('animal', MAXIMA.animal), ...tas('arbre', MAXIMA.arbre)]
    const vus = (l: DecorPose[]) => situerAvec(l, ovale, cat, largeur).filter((s) => s.pose.genre === 'arbre')
    for (const ou of [{ x: -205, y: 205 }, { x: 0, y: 205 }, { x: 205, y: 205 }, { x: 0, y: 0 }]) while (vus(liste).length < MAXIMA.arbre) {
      const plus = poser(liste, 'arbre', ou, ovale, cat, largeur)
      if (!plus) break
      liste = plus
    }
    expect(vus(liste)).toHaveLength(MAXIMA.arbre)
    expect(liste.filter((d) => d.genre === 'arbre').length).toBeGreaterThan(MAXIMA.arbre)
    for (const { pose } of vus(liste)) expect(deplacer(liste, pose, { x: -300, y: 300 }, ovale, cat, largeur)).not.toBeNull()
  })

  it('un arbre enlevé ne laisse pas sa place à un arbre caché : il y en a un de moins à l’œil', () => {
    const liste: DecorPose[] = Array.from({ length: 32 }, (_, i) => ({ genre: i < 12 ? 'animal' : 'arbre', x: 3000, y: -3000, variante: 0 }))
    const vus = (l: DecorPose[]) => situerAvec(l, ovale, cat, largeur).filter((s) => s.pose.genre === 'arbre')
    const avant = vus(liste)
    expect(avant.length).toBeLessThan(MAXIMA.arbre)
    const apres = enlever(liste, avant[0]!.pose, ovale, cat, largeur)
    expect(vus(apres)).toHaveLength(avant.length - 1)
    expect(apres.filter((d) => d.genre === 'animal')).toHaveLength(12)
    const { x, y } = avant[0]!.decor
    expect(vus(enleverPres(liste, ovale, cat, largeur, { x, y }, 10))).toHaveLength(avant.length - 1)
  })

  it('on ne garde pas plus de quarante arbres, ni deux gares, même sans place pour les dessiner', () => {
    const arbres: DecorPose[] = Array.from({ length: 2 * MAXIMA.arbre }, () => ({ genre: 'arbre', x: 3000, y: -3000, variante: 0 }))
    const vaches: DecorPose[] = Array.from({ length: 12 }, () => ({ genre: 'animal', x: 3000, y: -3000, variante: 0 }))
    expect(situer([...vaches, ...arbres], ovale, cat, largeur).filter((d) => d.genre === 'arbre').length).toBeLessThan(MAXIMA.arbre)
    expect(poser([...vaches, ...arbres], 'arbre', { x: -205, y: 205 }, ovale, cat, largeur)).toBeNull()
    const gares = [0, 1].map((x) => ({ genre: 'gare', x, y: 0, variante: 0 }))
    expect(assainirDecors({ GGGGLLGGGGLL: gares }).GGGGLLGGGGLL).toHaveLength(1)
  })

  it('la voie qui s’écarte d’un aiguillage est de la voie : rien ne se pose dessus', () => {
    // Gauche puis droit : la branche part d'un côté puis de l'autre du rail de rang 4.
    for (const code of ['GGGGYLGGGGLL', 'GGGGyLGGGGLL']) {
      const c: Circuit = { id: 'y', nom: 'Aiguillage', elements: decoder(code)! }
      const cote = code.includes('Y') ? 1 : -1
      const branche = [0.5, 1].map((t) => avancerPartiel(tracer(c, cat).poses[4]!, { piece: 'courbe-grande', sens: cote }, cat, t))
      for (const bout of branche) {
        for (const genre of ['arbre', 'animal', 'gare'] as const) {
          const [d] = situer(poser([], genre, bout, c, cat, largeur)!, c, cat, largeur)
          expect(Math.hypot(d!.x - bout.x, d!.y - bout.y), `${code} ${genre}`).toBeGreaterThanOrEqual(d!.rayon + largeur / 2)
        }
      }
    }
  })

  it('les données abîmées sont remises d’aplomb, et les anciennes n’ont aucun décor', () => {
    expect(assainir({ inventaire: {} }).decors).toEqual({})
    expect(
      assainirDecors({
        GGGGGGGG: [{ genre: 'arbre', x: 1, y: 2, variante: 3 }, { genre: 'dragon', x: 0, y: 0 }, { genre: 'arbre', x: 'a', y: 0 }, { genre: 'tunnel', x: 0, y: 0, rang: -1 }],
        '<script>': [{ genre: 'arbre', x: 1, y: 2 }],
        LLLL: 'rien',
      }),
    ).toEqual({ GGGGGGGG: [{ genre: 'arbre', x: 1, y: 2, variante: 3 }] })
  })
})

describe('les décors après un échange de rails', () => {
  const caisse = { 'courbe-grande': 7, 'courbe-petite': 2, 'droite-108': 1, 'droite-72': 1 }
  const echanger = (c: Circuit, rang: number): Circuit => ({ ...c, elements: proposerEchange(c, cat, rang, caisse, new Set())!.elements })
  const decorer = (c: Circuit) => {
    let liste: DecorPose[] = []
    for (const [genre, ou] of [['tunnel', milieu(10)], ['passage', milieu(4)], ['arbre', { x: -205, y: 205 }], ['gare', { x: 100, y: -300 }]] as const) liste = poser(liste, genre, ou, c, cat, largeur)!
    return liste
  }
  /** Deux petites droites de chaque côté : une droite courte vaut une 108 et une 72. */
  const courtes: Circuit = { id: 'c', nom: 'Courtes', elements: decoder('GGGGCLGGGGCL')! }
  const places = (l: ReturnType<typeof situer>) => l.map((d) => ({ genre: d.genre, x: Math.round(d.x), y: Math.round(d.y), cap: Math.round(d.cap) }))

  it('une courbe devenue deux décale les rails : tunnel et passage restent à leur endroit, rien ne se perd', () => {
    const liste = decorer(ovale)
    const suivi = echanger(ovale, 0)
    expect(suivi.elements).toHaveLength(13)
    expect(places(situer(liste, suivi, cat, largeur, ovale))).toEqual(places(situer(liste, ovale, cat, largeur)))
    // Le passage est annoncé sur le rail qu'il traverse dans le circuit adapté : il y sonne.
    expect(situerAvec(liste, suivi, cat, largeur, ovale).flatMap((s) => (s.pose.genre === 'passage' ? [s.rang] : []))).toEqual([5])
  })

  it('une droite devenue deux, sous le passage ou le tunnel : ils restent au même endroit', () => {
    const liste = poser([], 'passage', avancerPartiel(tracer(courtes, cat).poses[4]!, courtes.elements[4]!, cat, 0.5), courtes, cat, largeur)!
    const suivi = echanger(courtes, 4)
    expect(suivi.elements).toHaveLength(13)
    expect(places(situer(liste, suivi, cat, largeur, courtes))).toEqual(places(situer(liste, courtes, cat, largeur)))
  })

  it('poser et enlever sur le circuit adapté gardent des rangs du circuit d’origine', () => {
    const suivi = echanger(ovale, 0)
    const liste = poser([], 'tunnel', milieu(10), suivi, cat, largeur, ovale)!
    expect(liste[0]!.rang).toBe(10)
    expect(enleverPres(liste, suivi, cat, largeur, milieu(10), 60, ovale)).toEqual([])
  })
})

describe('les décors dans la copie des données', () => {
  it('partent dans le fichier et en reviennent ; une copie d’avant n’en a pas', () => {
    const decors = { GGGGGGGG: [{ genre: 'arbre' as const, x: 1, y: 2, variante: 3 }] }
    const lu = lireCopie(ecrireCopie({ ...DONNEES_DEFAUT, decors }, 0), 0)
    expect(lu.ok && lu.donnees.decors).toEqual(decors)
    const ancienne = lireCopie(JSON.stringify({ application: 'tchoutchou', format: 1, donnees: {} }), 0)
    expect(ancienne.ok && ancienne.donnees.decors).toEqual({})
  })
})

describe('tourner et déplacer un décor posé (#631)', () => {
  const liste: DecorPose[] = [
    { genre: 'animal', x: -250, y: 260, variante: 1 },
    { genre: 'arbre', x: 420, y: 90, variante: 2 },
    { genre: 'tunnel', x: 0, y: 0, rang: 4, variante: 0 },
  ]

  it('une bête tourne d’un huitième de tour, et revient après huit gestes', () => {
    const cap = (l: DecorPose[]) => situer(l, ovale, cat, largeur).find((d) => d.genre === 'animal')!.cap
    let l = tourner(liste, liste[0]!, ovale, cat, largeur)!
    expect(l[0]).toMatchObject({ x: -250, y: 260, tour: 1 })
    expect(cap(l)).toBe(cap(liste) + 45)
    for (let i = 0; i < 7; i++) l = tourner(l, l[0]!, ovale, cat, largeur)!
    expect(l).toEqual(liste)
  })

  it('un arbre et un tunnel ne se tournent pas', () => {
    expect(tourner(liste, liste[1]!, ovale, cat, largeur)).toBeNull()
    expect(tourner(liste, liste[2]!, ovale, cat, largeur)).toBeNull()
  })

  it('la gare passe de l’autre côté de la voie, et s’y relit', () => {
    const une = poser([], 'gare', { x: 100, y: -300 }, ovale, cat, largeur)!
    const avant = situer(une, ovale, cat, largeur)[0]!
    const apres = situer(tourner(une, une[0]!, ovale, cat, largeur)!, ovale, cat, largeur)[0]!
    expect(Math.abs(Math.abs(apres.cap - avant.cap) - 180)).toBeLessThan(1)
    expect(Math.hypot(apres.x - avant.x, apres.y - avant.y)).toBeGreaterThan(largeur)
  })

  it('déplacer garde le décor, sa variante, son tour et son rang dans la liste', () => {
    const tournee = tourner(liste, liste[0]!, ovale, cat, largeur)!
    const l = deplacer(tournee, tournee[0]!, { x: -205, y: 205 }, ovale, cat, largeur)!
    expect(l).toEqual([{ genre: 'animal', x: -205, y: 205, variante: 1, tour: 1 }, liste[1], liste[2]])
  })

  it('un tunnel déplacé va sur la droite la plus proche de l’endroit touché', () => {
    const l = deplacer(liste, liste[2]!, milieu(10), ovale, cat, largeur)!
    expect(l[2]!.rang).toBe(10)
  })

  it('aux flèches, un décor avance du côté demandé, même par-dessus la voie', () => {
    const rail = milieu(4)
    let l: DecorPose[] = [{ genre: 'arbre', x: Math.round(rail.x), y: Math.round(rail.y) - 90, variante: 0 }]
    const haut = () => situer(l, ovale, cat, largeur)[0]!.y
    const depart = haut()
    for (let i = 0; i < 2; i++) {
      const avant = haut()
      l = pousser(l, l[0]!, { x: 0, y: 1 }, ovale, cat, largeur)!
      expect(haut()).toBeGreaterThan(avant + 15)
    }
    expect(haut()).toBeGreaterThan(rail.y)
    expect(haut()).toBeGreaterThan(depart)
  })

  it('le tour se relit d’une copie ; une valeur folle est oubliée', () => {
    const lu = assainirDecors({ GGGGGGGG: [{ genre: 'animal', x: 1, y: 2, variante: 0, tour: 3 }, { genre: 'animal', x: 1, y: 2, variante: 0, tour: 99 }] })
    expect(lu['GGGGGGGG']).toEqual([{ genre: 'animal', x: 1, y: 2, variante: 0, tour: 3 }, { genre: 'animal', x: 1, y: 2, variante: 0 }])
  })
})

describe('après un échange, ni tunnel ni passage sur un aiguillage (#634)', () => {
  /** Le circuit d'origine, et ce qu'il devient quand la droite de rang 4 cède la place à un aiguillage. */
  const avec = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })
  const origine = avec('GGGGCCGGGGCC')
  const echange = avec('GGGGYCGGGGCC')
  const milieuDe = (c: Circuit, i: number) => avancerPartiel(tracer(c, cat).poses[i]!, c.elements[i]!, cat, 0.5)

  it.each(['tunnel', 'passage'] as const)('le %s passe sur la droite libre la plus proche, sans rien oublier', (genre) => {
    const liste: DecorPose[] = [{ genre, x: 0, y: 0, rang: 4, variante: 0 }]
    const [s] = situerAvec(liste, echange, cat, largeur, origine)
    expect(s!.rang).toBe(5)
    expect(Math.hypot(s!.decor.x - milieuDe(echange, 5).x, s!.decor.y - milieuDe(echange, 5).y)).toBeLessThan(1)
    expect(liste[0]!.rang).toBe(4)
  })

  it('après l’échange, on ne propose ni ne pose plus sur la droite partie sous l’aiguillage', () => {
    expect(rangsPossibles('tunnel', origine, cat, largeur, [], echange)).toEqual([5, 10, 11])
    expect(poser([], 'tunnel', milieuDe(origine, 4), echange, cat, largeur, origine)![0]!.rang).toBe(5)
  })

  it('ceux qui ne gênent pas restent à leur place, et un décor de trop de droites n’est pas dessiné', () => {
    const liste: DecorPose[] = [4, 5, 10, 11].map((rang) => ({ genre: 'tunnel', x: 0, y: 0, rang, variante: 0 }))
    const situes = situerAvec(liste, echange, cat, largeur, origine)
    expect(situes.map((s) => s.rang).sort((a, b) => a! - b!)).toEqual([5, 10, 11])
    expect(situes.map((s) => s.pose)).toEqual(expect.arrayContaining(liste.slice(1)))
  })
})

describe('poser près d’un aiguillage (#634)', () => {
  it('ce qu’on vient de poser n’est jamais délogé au dessin', () => {
    for (const code of ['GGGGYCGGGGCC', 'GGGGCyGGGGCC', 'GGGGLyLLGGGGLYLL', 'CLLDDCggggGGGGY', 'CCYCCGGGGCCCCCGGGG']) {
      const c: Circuit = { id: code, nom: code, elements: decoder(code)! }
      for (const genre of ['tunnel', 'passage'] as const) {
        for (const rang of rangsPossibles(genre, c, cat, largeur, [])) {
          const [s] = situerAvec([{ genre, x: 0, y: 0, rang, variante: 0 }], c, cat, largeur)
          expect(s?.rang, `${code} ${genre} ${rang}`).toBe(rang)
        }
      }
    }
  })
})
