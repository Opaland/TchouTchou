import { afterEach, describe, expect, it } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { echangeAuGuide, proposerEchange, remplacees, sansEchanges } from '../../src/domaine/echange'
import { decoder, encoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { appuisPoses, tunnelsPoses } from '../../src/domaine/validation'
import { garderAppuisLents } from '../../src/etat/appuisLents'
import { poserGardeCommune } from '../../src/vues/appui'
import { lireEchange } from '../../src/vues/lecture'

const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })
const RIEN = new Set<string>()

describe('« Je ne la trouve pas » reprend au besoin le rail d’avant (issues 597, 598, 791)', () => {
  it('la seconde petite courbe se remplace avec la première, par une grande', () => {
    const c = circuit('ggGGGGGGG')
    expect(proposerEchange(c, cat, 1, { 'courbe-grande': 8 }, RIEN)).toBeNull()
    const e = echangeAuGuide(c, cat, 1, { 'courbe-grande': 8 }, RIEN)!
    expect([e.rang, encoder({ ...c, elements: e.elements })]).toEqual([0, 'GGGGGGGG'])
  })

  it('jamais avec elle-même, et le rail seul d’abord s’il s’échange', () => {
    // La petite introuvable ne se propose pas pour remplacer la grande d'avant et elle.
    const c = circuit('GgGGGGGGg')
    expect(echangeAuGuide(c, cat, 1, { 'courbe-petite': 9 }, RIEN)).toBeNull()
    expect(echangeAuGuide(circuit('GGGGGGGG'), cat, 3, { 'courbe-grande': 8, 'courbe-petite': 2 }, RIEN)!.rang).toBe(3)
  })

  it('la voix dit de reprendre le rail', () => {
    expect(lireEchange([{ piece: 'courbe-grande', sens: 1 }], 2, true)).toBe('Tu ne l’as pas ? Reprends le rail d’avant. À la place, prends une grande courbe. Puis touche le bouton rouge.')
  })
})

describe('« Remettre les rails d’origine » en cours de montage (issue 592)', () => {
  const [avant, apres] = [decoder('LLGGGGLLGGGG')!, decoder('LLGggGGLLGGGG')!]
  it.each([
    ['avant l’échange, rien ne bouge', { etape: 2, absentes: [0] }, { etape: 2, absentes: [0] }],
    ['juste devant le rail échangé', { etape: 3, absentes: [] }, { etape: 3, absentes: [] }],
    ['au milieu de l’échange, on repart de lui', { etape: 4, absentes: [1, 3] }, { etape: 3, absentes: [1] }],
    ['après, les rangs reculent d’un', { etape: 8, absentes: [1, 6], appui: true as const, sansAppui: [7] }, { etape: 7, absentes: [1, 5], appui: true as const, sansAppui: [6] }],
  ])('%s', (_, ou, attendu) => {
    expect(sansEchanges(avant, apres, ou)).toEqual(attendu)
  })

  it('compte les rails remplacés (issue 595)', () => {
    expect(remplacees({ id: '', nom: '', elements: avant }, { id: '', nom: '', elements: apres })).toEqual({ 'courbe-grande': 1 })
  })
})

it('un tunnel ne se montre que s’il est dans la caisse, ou si une voie passe sous le pont : là, rien d’autre ne le porte (issue 838)', () => {
  // Un ovale, un ovale avec une bosse, et un huit dont le pont enjambe la voie.
  const circuits = ['LLGGGGLLGGGG', 'CMNGGGGLLCGGGG', 'CCDDCDDCDDMCCNGGCGGCGGLL'].map(circuit)
  const caisses: Inventaire[] = [{}, { pilier: 1 }, { pilier: 9 }, { tunnel: 1 }]
  for (const inv of caisses)
    for (const c of circuits) {
      const appuis = appuisPoses(c, cat, inv)
      const enTrop = appuis.filter((a) => a.par === 'tunnel' && a.genre !== 'tunnel').length + tunnelsPoses(c, cat, inv, 5)
      expect(enTrop, c.nom).toBeLessThanOrEqual(inv['tunnel'] ?? 0)
    }
})

describe('« Appuis lents » et une page qui bouge à peine (issue 979)', () => {
  let retirer = () => {}
  afterEach(() => {
    retirer()
    garderAppuisLents(false)
    document.body.innerHTML = ''
  })
  /** Deux boutons côte à côte ; entre les deux appuis, la page descend de `decalage` pixels. */
  const second = (decalage: number) => {
    garderAppuisLents(true)
    retirer = poserGardeCommune(document)
    document.body.innerHTML = '<button id="a">a</button><button id="b">b</button>'
    const [a, b] = [...document.querySelectorAll('button')]
    let y = -decalage
    a!.getBoundingClientRect = () => new DOMRect(0, y, 30, 60)
    b!.getBoundingClientRect = () => new DOMRect(32, y, 30, 60)
    let recus = 0
    b!.addEventListener('click', () => recus++)
    const appuyer = (cible: Element, x: number, quand: number) => {
      const e = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: 30 })
      Object.defineProperty(e, 'timeStamp', { value: quand })
      cible.dispatchEvent(e)
    }
    appuyer(a!, 20, 1000)
    y = 0
    appuyer(b!, 40, 1500)
    return recus
  }
  it('le bouton voisin, déjà là, obéit', () => expect(second(3)).toBe(1))
  it('celui qui vient d’arriver sous le doigt attend', () => expect(second(200)).toBe(0))
})
