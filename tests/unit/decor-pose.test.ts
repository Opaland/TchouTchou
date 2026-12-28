import { describe, expect, it } from 'vitest'
import { avancerPartiel, echantillonner, tracer, type Circuit } from '../../src/domaine/circuit'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { placerDecor } from '../../src/domaine/decor'
import { assainirDecors, enleverPres, MAXIMA, poser, rangsPossibles, situer, situerAvec, type DecorPose } from '../../src/domaine/decor-pose'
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
