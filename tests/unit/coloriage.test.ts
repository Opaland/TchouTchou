import { describe, expect, it } from 'vitest'
import { emprise, nombreDeRails } from '../../src/domaine/circuit'
import { cadreImage, filDuHaut, morceaux, RIEN } from '../../src/domaine/coloriage'
import { boiteDe, type Forme } from '../../src/domaine/contours'
import { croisement, enCircuit } from '../../src/domaine/croisement'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { nomDeFichier, versFichierSvg } from '../../src/vues/exporterSvg'

const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (code: string) => ({ id: code, nom: code, elements: decoder(code)! })
const HUIT = circuit('CCDDCDDCDDMCCNGGCGGCGGLL')
/** Une boucle avec des pièces particulières de chaque sorte. */
const TOUT = circuit('GGYPKHFGGOeEGGyUTAAGGVU')
const bois = (ms: ReturnType<typeof morceaux>): Forme[] => ms.flatMap((m) => m.rail)

describe('le circuit en contours', () => {
  it.each([['le huit', HUIT], ['toutes les pièces', TOUT]])('%s : un morceau par rail, dans l’emprise du circuit', (_, c) => {
    const ms = morceaux(c, cat, 40)
    expect(ms.filter((m) => m.rang !== undefined)).toHaveLength(nombreDeRails(c.elements))
    const b = boiteDe(bois(ms))
    const e = emprise(c, cat, 40)
    // Les Y, plus larges qu'un rail, dépassent de la voie d'un demi-rail.
    expect(Math.abs(b.maxX - b.minX - e.largeur)).toBeLessThan(21)
    expect(Math.abs(b.maxY - b.minY - e.profondeur)).toBeLessThan(21)
  })

  it('le pont se peint après la voie qu’il enjambe, et les tunnels qui le portent entre les deux', () => {
    const ms = morceaux(HUIT, cat, 40, { ...RIEN, portent: [{ x: 0, y: 0, axe: 0 }] })
    const niveaux = ms.map((m) => (m.quoi === 'tunnel' ? 'tunnel' : m.niveau))
    expect(niveaux.lastIndexOf('sol')).toBeLessThan(niveaux.indexOf('tunnel'))
    expect(niveaux.indexOf('tunnel')).toBeLessThan(niveaux.indexOf('pente'))
    expect(niveaux.lastIndexOf('pente')).toBeLessThan(niveaux.indexOf('haut'))
  })

  it('tout en haut du pont, un trait court au milieu de chaque rail, et sur aucun autre', () => {
    const ms = morceaux(HUIT, cat, 40)
    const avec = ms.filter((m) => filDuHaut(m).length > 0)
    expect(avec.length).toBeGreaterThan(0)
    expect(avec).toEqual(ms.filter((m) => m.niveau === 'haut' && m.rang !== undefined))
    for (const m of avec) {
      const [b, f] = [boiteDe([m.rail[0]!]), boiteDe(filDuHaut(m))]
      expect((f.minX + f.maxX) / 2).toBeCloseTo((b.minX + b.maxX) / 2, 3)
      expect((f.minY + f.maxY) / 2).toBeCloseTo((b.minY + b.maxY) / 2, 3)
    }
  })

  it('tourné d’un quart de tour, il échange largeur et hauteur, et la gare reste debout', () => {
    const avec = { ...RIEN, figures: [{ genre: 'gare' as const, x: 100, y: 50, tour: 0 }] }
    const droit = morceaux(TOUT, cat, 40, avec)
    const tourne = morceaux(TOUT, cat, 40, avec, 90)
    const [a, b] = [boiteDe(bois(droit)), boiteDe(bois(tourne))]
    expect(b.maxX - b.minX).toBeCloseTo(a.maxY - a.minY, 3)
    const [g, h] = [droit, tourne].map((ms) => boiteDe(ms.find((m) => m.quoi === 'gare')!.dessus)) as [ReturnType<typeof boiteDe>, ReturnType<typeof boiteDe>]
    expect(h.maxX - h.minX).toBeCloseTo(g.maxX - g.minX, 3)
    // (100, 50) sur le plan est (100, -50) sur la feuille ; un quart de tour l'emmène en (50, 100).
    expect((h.minX + h.maxX) / 2).toBeCloseTo(50, 3)
  })

  it('dans un croisement, chaque Y n’est dessiné qu’une fois, sur l’axe de la pièce', () => {
    const c = croisement(cat, { 'courbe-grande': 40, 'courbe-petite': 20, 'droite-longue': 10, 'droite-courte': 10, 'aiguillage-y': 1, 'aiguillage-y-boutons': 1, 'droite-54-trous': 1, 'droite-54-tenons': 1 })!
    const boucle = enCircuit(c)!
    const ms = morceaux(boucle, cat, 40)
    expect(ms.filter((m) => m.habit === 'y-un' || m.habit === 'y-deux')).toHaveLength(2)
  })

  it('le trait s’épaissit avec le circuit : un quart de millimètre au moins sur une feuille A4', () => {
    for (const c of [HUIT, TOUT, circuit('LLLLLLLLLLLLGGGGLLLLLLLLLLLLGGGG')]) {
      const { largeur, hauteur, trait } = cadreImage(morceaux(c, cat, 40))
      expect((trait * 158) / Math.max(largeur, hauteur)).toBeGreaterThan(0.25)
    }
  })
})

describe('le fichier SVG', () => {
  const svg = () => {
    const hote = document.createElement('div')
    hote.innerHTML = '<svg class="plan" role="img" aria-label="x" data-sens="0" viewBox="-20 -30 1200.5 800"><g data-rail><path class="z" d="M0 0L10 0" stroke="#000"/></g></svg>'
    return hote.querySelector('svg')!
  }
  it('fait la vraie taille du circuit, en millimètres, sur fond blanc', () => {
    const texte = versFichierSvg(svg(), 'Le & huit')
    const lu = new DOMParser().parseFromString(texte, 'image/svg+xml')
    expect(lu.querySelector('parsererror')).toBeNull()
    const racine = lu.documentElement
    expect([racine.getAttribute('width'), racine.getAttribute('height'), racine.getAttribute('viewBox')]).toEqual(['1200.5mm', '800.0mm', '-20 -30 1200.5 800'])
    expect(lu.querySelector('title')!.textContent).toBe('Le & huit')
    expect(lu.querySelector('rect')!.getAttribute('width')).toBe('1200.5')
    expect(texte).not.toMatch(/class=|data-|aria-|role=/)
  })
  it('a un nom de fichier sans accent ni espace', () => {
    expect(nomDeFichier('L’étoile à 5 côtés', 'à colorier')).toBe('tchoutchou-l-etoile-a-5-cotes-a-colorier.svg')
    expect(nomDeFichier('🚂')).toBe('tchoutchou.svg')
  })
})
