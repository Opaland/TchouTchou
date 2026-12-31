import { beforeEach, describe, expect, it } from 'vitest'
import { bilan, completer, MAX_PIECES_ATELIER } from '../../src/domaine/atelier'
import { avancerPartiel, longueurElement, tracer, type Element } from '../../src/domaine/circuit'
import { decoder, encoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { decorsEmportes, useMagasin } from '../../src/etat/magasin'

const cat = indexer(catalogue(COTES_DEFAUT))
const rails = (lettres: string) => decoder(lettres)!
const m = () => useMagasin.getState()
const poses = () => m().brouillon!.elements.length

describe('les limites de l’atelier tiennent sans l’écran (issue 162)', () => {
  beforeEach(() => useMagasin.setState({ ...DONNEES_DEFAUT }))

  it('le circuit ne dépasse jamais ce qu’un favori sait relire', () => {
    m().poser(rails('L'.repeat(MAX_PIECES_ATELIER - 1)))
    m().poser(rails('LL'))
    expect(poses()).toBe(MAX_PIECES_ATELIER - 1)
    m().poser(rails('L'))
    expect(poses()).toBe(MAX_PIECES_ATELIER)
  })

  it('« Retirer » un nombre qui n’en est pas un ne vide pas le circuit', () => {
    m().poser(rails('LLL'))
    m().retirer(NaN)
    expect(poses()).toBe(2)
  })

  it('un circuit mis de côté dont rien ne se relit n’est pas proposé à la reprise', () => {
    const lu = assainir({ brouillonAvant: { elements: [{ piece: 'inconnue' }], nom: 'x' }, brouillon: { elements: [], nom: 'Le début d’un nom' } })
    expect(lu.brouillonAvant).toBeNull()
    expect(lu.brouillon).not.toBeNull()
  })

  it('« Finir tout seul » ne propose pas une fin qui ferait déborder le circuit', () => {
    const libre = { 'droite-longue': 999, 'courbe-grande': 999 }
    /** Un grand rectangle de `n` rails, moins les deux premiers. */
    const presque = (n: number) => {
      const [a, b] = [148, (n - 8) / 2 - 148]
      return [a, b, a, b].flatMap((cote) => [...rails('L'.repeat(cote)), ...rails('GG')]).slice(2)
    }
    expect(completer(presque(MAX_PIECES_ATELIER), libre, cat, { largeur: 40 })).toHaveLength(2)
    expect(presque(MAX_PIECES_ATELIER + 2)).toHaveLength(MAX_PIECES_ATELIER)
    expect(completer(presque(MAX_PIECES_ATELIER + 2), libre, cat, { largeur: 40 })).toBeNull()
  })
})

describe('une pièce à la mauvaise hauteur se montre (issue 843)', () => {
  it('la rampe posée au milieu se désigne elle-même, pas la courbe qu’elle laisse en l’air, et la retirer suffit', () => {
    const elements = rails('LMGG')
    const etat = bilan(elements, cat, 40)
    expect(etat.etat).toBe('impossible')
    const p = avancerPartiel(tracer({ id: '', nom: '', elements }, cat).poses[1]!, elements[1]!, cat, 0.5)
    expect(etat).toMatchObject({ ou: { x: p.x, y: p.y } })
    expect(bilan(rails('LGG'), cat, 40).etat).toBe('ouvert')
  })
})

describe('un circuit refait de zéro ne prend pas les décors de l’ancien (issue 725)', () => {
  const ovale = { id: 'o', nom: 'Ovale', elements: rails('LLGGGGLLGGGG') }
  const vides = () => {
    while (poses() > 0) m().retirer()
  }
  const emportes = () => decorsEmportes(m(), { ...m().brouillon!, elements: rails('LGGGGLGGGG') })
  beforeEach(() => {
    useMagasin.setState({ ...DONNEES_DEFAUT, decors: [] as never })
    m().definirDecors(ovale, [{ genre: 'arbre', x: 300, y: 300 }] as never)
    m().ouvrirAtelier(ovale)
  })

  it('retouché, il les emporte ; vidé pièce à pièce puis recommencé, non', () => {
    m().retirer()
    expect(emportes()).not.toBeNull()
    vides()
    m().poser(rails('L'))
    expect(emportes()).toBeNull()
    // Et après un rechargement non plus.
    expect(assainir({ brouillon: m().brouillon }).brouillon).toEqual(m().brouillon)
  })

  it('« Annuler » jusqu’à l’ancien circuit lui rend ses décors, « Refaire » les lui reprend', () => {
    vides()
    m().poser(rails('L'))
    for (let i = 0; i < 4; i++) m().rejouerGeste('annuler')
    expect(poses()).toBe(3)
    expect(emportes()).not.toBeNull()
    for (let i = 0; i < 4; i++) m().rejouerGeste('refaire')
    expect(emportes()).toBeNull()
  })
})

describe('un très grand circuit reste vif (issues 171, 790, 859)', () => {
  /** Le premier chevauchement, cherché comme avant : chaque point contre tous les suivants. */
  function reference(elements: Element[], largeur: number) {
    const { poses } = tracer({ id: '', nom: '', elements }, cat)
    const pts = elements.flatMap((e, i) => {
      const n = Math.max(1, Math.ceil(longueurElement(e, cat) / (largeur * 0.6)))
      return Array.from({ length: n }, (_, k) => ({ ...avancerPartiel(poses[i]!, e, cat, k / n), element: i }))
    })
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const [a, b] = [pts[i]!, pts[j]!]
        const d = Math.abs(a.element - b.element)
        if (d <= 1 || d >= elements.length - 1) continue
        if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < largeur ** 2 && Math.abs(a.z - b.z) < 50) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      }
    return null
  }

  it('le chevauchement trouvé est le même, au même endroit', () => {
    let graine = 7
    const hasard = (n: number) => (graine = (graine * 48271) % 2147483647) % n
    let croises = 0
    for (let essai = 0; essai < 150; essai++) {
      const elements = rails(Array.from({ length: 3 + hasard(40) }, () => 'LCGgGgD'[hasard(7)]).join(''))
      const attendu = reference(elements, 40)
      if (attendu) croises++
      const etat = bilan(elements, cat, 40)
      expect('ou' in etat && etat.etat === 'chevauche' ? etat.ou : null, encoder({ id: '', nom: '', elements })).toEqual(attendu)
    }
    expect(croises).toBeGreaterThan(30)
  })

  it('le bilan de six cents pièces se fait bien plus vite que point contre point', () => {
    const elements = rails(['L'.repeat(148), 'L'.repeat(148), 'L'.repeat(148), 'L'.repeat(148)].join('GG').concat('GG'))
    const temps = (f: () => unknown) => {
      const t = performance.now()
      f()
      return performance.now() - t
    }
    // Le plus court de cinq essais : une machine chargée ne fait pas passer un geste pour lent. Avant, le bilan prenait le tiers de la référence.
    const bilans = Array.from({ length: 5 }, () => temps(() => bilan(elements, cat, 40)))
    expect(Math.min(...bilans)).toBeLessThan(temps(() => reference(elements, 40)) / 10)
  })
})
