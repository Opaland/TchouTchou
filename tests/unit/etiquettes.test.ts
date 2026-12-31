import { describe, expect, it } from 'vitest'
import { boiteDe, BOUTON, dessinEtiquette, type Forme } from '../../src/domaine/contours'
import { BORD, ENTETE, FEUILLE, planche, type EtiquettePosee } from '../../src/domaine/etiquettes'
import { catalogue, COTES_DEFAUT, indexer, RANGEMENT, type Inventaire } from '../../src/domaine/pieces'

const cat = indexer(catalogue(COTES_DEFAUT))
const TOUT: Inventaire = Object.fromEntries(RANGEMENT.flatMap((r) => r.pieces).map((id, i) => [id, i + 1]))

const surFeuille = (e: EtiquettePosee) => ({ x: e.x, y: e.y, l: e.debout ? e.hauteur : e.largeur, h: e.debout ? e.largeur : e.hauteur })

/** Ce que doit respecter toute planche : rien ne sort de la feuille, rien ne se recouvre, tout dessin tient dans son étiquette. */
function verifier(feuilles: EtiquettePosee[][]) {
  feuilles.forEach((feuille, n) => {
    const r = feuille.map(surFeuille)
    r.forEach((a, i) => {
      expect(a.x).toBeGreaterThanOrEqual(0)
      expect(a.y).toBeGreaterThanOrEqual(n === 0 ? ENTETE : 0)
      expect(a.x + a.l).toBeLessThanOrEqual(FEUILLE.largeur + 1e-6)
      expect(a.y + a.h).toBeLessThanOrEqual(FEUILLE.hauteur + 1e-6)
      for (const b of r.slice(i + 1)) expect(a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true)
    })
    for (const e of feuille) {
      const { minX, maxX } = e.dessin.boite
      if (!e.coupe) expect(maxX - minX + 2 * BORD).toBeLessThanOrEqual(e.largeur + 1e-6)
    }
  })
}

describe('la planche d’étiquettes', () => {
  it('a une étiquette par sorte de pièce de la caisse, avec le nombre attendu, et rien pour ce qu’on n’a pas', () => {
    const feuilles = planche({ ...TOUT, rampe: 0, inconnue: 3 }, cat, 40)
    const lues = Object.fromEntries(feuilles.flat().map((e) => [e.piece, e.nombre]))
    const attendu = Object.fromEntries(Object.entries(TOUT).filter(([id]) => id !== 'rampe'))
    expect(lues).toEqual(attendu)
    expect(feuilles.flat()).toHaveLength(Object.keys(attendu).length)
  })

  it('tient sur ses feuilles sans rien couper, avec toutes les pièces du catalogue', () => {
    const feuilles = planche(TOUT, cat, 40)
    verifier(feuilles)
    expect(feuilles.flat().some((e) => e.coupe)).toBe(false)
    // Du papier bien rempli : vingt-trois sortes, neuf feuilles au plus.
    expect(feuilles.length).toBeLessThanOrEqual(9)
  })

  it('une droite plus longue que la largeur de la feuille se met debout, entière', () => {
    const longues = planche({ 'droite-240': 2, 'droite-longue': 3 }, cat, 40).flat()
    for (const e of longues) {
      expect(e.debout).toBe(true)
      expect(e.coupe).toBeUndefined()
    }
  })

  it('une pièce plus longue que la page garde ses deux bouts à l’échelle, le milieu retiré', () => {
    // Les plus grandes mesures que Réglages accepte.
    const grand = indexer(catalogue({ ...COTES_DEFAUT, droiteLongue: 400, rayon: 450, rampe: 400 }))
    const feuilles = planche({ ...TOUT }, grand, 60)
    verifier(feuilles)
    for (const id of ['droite-longue', 'courbe-grande', 'rampe']) {
      const e = feuilles.flat().find((x) => x.piece === id)!
      expect(e.coupe).toBeGreaterThan(100)
      expect(2 * e.coupe! + 2 * BORD).toBeLessThan(e.largeur)
    }
  })

  it('une caisse vide ne donne aucune feuille', () => {
    expect(planche({}, cat, 40)).toEqual([])
    expect(planche({ rampe: 0 }, cat, 40)).toEqual([])
  })

  it('la feuille d’en-tête est là même quand il n’y a que de longues pièces', () => {
    const feuilles = planche({ 'droite-longue': 1 }, cat, 40)
    expect(feuilles.map((f) => f.length)).toEqual([0, 1])
  })
})

describe('le dessin d’une étiquette est à l’échelle 1', () => {
  const bois = (id: string): Forme => dessinEtiquette(cat.get(id)!, 40).formes.filter((f) => f.points.length === 4 && !f.ouvert).reduce((a, b) => (boiteDe([b]).maxX - boiteDe([b]).minX > boiteDe([a]).maxX - boiteDe([a]).minX ? b : a))
  it.each(['droite-240', 'droite-longue', 'droite-courte', 'droite-108', 'droite-72', 'droite-54-trous', 'droite-54-tenons', 'aiguillage-gauche', 'aiguillage-y', 'grand-pont', 'pont-arcs'])('%s : la longueur du bois est celle de la pièce', (id) => {
    const b = boiteDe([bois(id)])
    expect(b.maxX - b.minX).toBeCloseTo(cat.get(id)!.longueur!, 5)
  })

  it('un bouton dépasse, un creux rentre : les deux mini-droites se distinguent', () => {
    const large = (id: string) => {
      const { minX, maxX } = dessinEtiquette(cat.get(id)!, 40).boite
      return maxX - minX
    }
    expect(large('droite-54-trous')).toBeCloseTo(50, 5)
    expect(large('droite-54-tenons')).toBeCloseTo(50 + 2 * BOUTON, 5)
    expect(large('droite-courte')).toBeCloseTo(146 + BOUTON, 5)
  })

  it('la grande courbe a son rayon et son angle', () => {
    const [arche] = dessinEtiquette(cat.get('courbe-grande')!, 40).formes
    const b = boiteDe([arche!])
    // La corde du bord extérieur : 2 (R + 20) sin(22,5°).
    expect(b.maxX - b.minX).toBeCloseTo(2 * 225 * Math.sin(Math.PI / 8), 1)
  })

  it('la rampe et le pilier ont la hauteur du pont', () => {
    const p = dessinEtiquette(cat.get('pilier')!, 40).boite
    expect(p.maxY - p.minY).toBeCloseTo(64, 5)
    const r = dessinEtiquette(cat.get('rampe')!, 40)
    expect(r.boite.maxX - r.boite.minX).toBeCloseTo(205, 5)
    expect(r.cote).toBe(true)
  })

  it('la gare et l’arbre, dont on ne connaît pas la taille, sont dits réduits', () => {
    expect(dessinEtiquette(cat.get('gare')!, 40).reduit).toBe(true)
    expect(dessinEtiquette(cat.get('droite-longue')!, 40).reduit).toBeUndefined()
  })
})
