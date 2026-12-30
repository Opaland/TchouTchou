import { beforeEach, describe, expect, it } from 'vitest'
import type { Element } from '../../src/domaine/circuit'
import { direPas, HISTORIQUE_VIDE, noter, PAS_MAX, prochain, railDuPas, rejouer, type Historique, type Quoi, type Table } from '../../src/domaine/historique'
import { decoder, encoder } from '../../src/domaine/partage'
import { decorsDu } from '../../src/domaine/decor-suit'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { useMagasin } from '../../src/etat/magasin'

const pieces = (lettres: string) => decoder(lettres)!
const table = (lettres: string): Table => ({ brouillon: { elements: lettres ? pieces(lettres) : [], nom: '' }, brouillonAvant: null })
const ecrit = (e: Element[] | undefined) => (e && e.length > 0 ? encoder({ id: '', nom: '', elements: e }) : '')

/** Joue une suite de circuits, chacun par un geste. */
function jouer(...suite: Array<[string, Quoi?]>): { h: Historique; t: Table } {
  let t = table('')
  let h = HISTORIQUE_VIDE
  for (const [lettres, quoi = 'pose'] of suite) {
    const apres = table(lettres)
    h = noter(h, t, apres, quoi)
    t = apres
  }
  return { h, t }
}

describe('l’historique de l’atelier', () => {
  it('annule tout, geste par geste, puis refait tout', () => {
    const suite = ['L', 'LG', 'LGG', 'LCGG', 'LCG', 'LCGDD']
    let { h, t } = jouer(...suite.map((s): [string] => [s]))
    const vus: string[] = []
    for (let r = rejouer(h, t, 'annuler'); r; r = rejouer(h, t, 'annuler')) {
      ;[h, t] = [r.historique, r]
      vus.push(ecrit(t.brouillon?.elements))
    }
    expect(vus).toEqual(['LCG', 'LCGG', 'LGG', 'LG', 'L', ''])
    vus.length = 0
    for (let r = rejouer(h, t, 'refaire'); r; r = rejouer(h, t, 'refaire')) {
      ;[h, t] = [r.historique, r]
      vus.push(ecrit(t.brouillon?.elements))
    }
    expect(vus).toEqual(suite)
  })

  it('un nouveau geste efface la suite à refaire', () => {
    const { h, t } = jouer(['L'], ['LG'])
    const r = rejouer(h, t, 'annuler')!
    const apres = table('LC')
    const neuf = noter(r.historique, r, apres, 'pose')
    expect(prochain(neuf, apres.brouillon, 'refaire')).toBeUndefined()
    expect(ecrit(rejouer(neuf, apres, 'annuler')!.brouillon!.elements)).toBe('L')
  })

  it('un geste qui ne change rien ne compte pas, et ne perd pas l’histoire', () => {
    const { h, t } = jouer(['L'], ['LG'], ['LG', 'retrait'])
    expect(h.faits).toHaveLength(2)
    expect(ecrit(rejouer(h, t, 'annuler')!.brouillon!.elements)).toBe('L')
  })

  it('ne s’applique jamais à un autre circuit, même écrit pareil', () => {
    const { h } = jouer(['L'], ['LG'])
    const autre = table('LG')
    expect(prochain(h, autre.brouillon, 'annuler')).toBeUndefined()
    expect(rejouer(h, autre, 'annuler')).toBeNull()
    // Et ses propres gestes ne s'ajoutent pas à l'histoire de l'autre.
    expect(noter(h, autre, table('LGG'), 'pose').faits).toHaveLength(1)
  })

  it('au milieu, il montre le rail revenu, ou celui d’avant', () => {
    const { h, t } = jouer(['LGG'], ['LCGG'])
    const pas = prochain(h, t.brouillon, 'annuler')!
    expect([railDuPas(pas, 'annuler'), railDuPas(pas, 'refaire')]).toEqual([0, 1])
  })

  it('dit ce qui est annulé ou refait', () => {
    const dire = (quoi: Quoi, avant: string, apres: string) => direPas({ quoi, rang: 0, avant: avant ? pieces(avant) : [], apres: apres ? pieces(apres) : [] }, 'annuler')
    expect(dire('pose', '', 'L')).toBe('Annulé : pose (droite longue).')
    expect(dire('pose', '', 'D')).toBe('Annulé : pose (grande courbe à droite).')
    expect(dire('pose', '', 'eE')).toBe('Annulé : pose (les deux mini-droites ensemble).')
    expect(dire('retrait', 'GGG', '')).toBe('Annulé : retrait (3 pièces).')
    expect(dire('fin', '', 'GG')).toBe('Annulé : « Finir tout seul ».')
    expect(direPas({ quoi: 'effacer', rang: 0, avant: pieces('L'), apres: [] }, 'refaire')).toBe('Refait : « Tout effacer ».')
  })

  it('un circuit de 600 pièces : chaque pas ne garde que ce qu’il change', () => {
    let t = table('L'.repeat(600))
    let h = HISTORIQUE_VIDE
    for (let i = 0; i < PAS_MAX + 10; i++) {
      const elements = i % 2 ? t.brouillon!.elements.slice(0, -1) : [...t.brouillon!.elements, ...pieces('G')]
      const apres: Table = { brouillon: { elements, nom: '' }, brouillonAvant: null }
      h = noter(h, t, apres, 'pose')
      t = apres
    }
    expect(h.faits).toHaveLength(PAS_MAX)
    expect(h.faits.reduce((n, p) => n + p.avant.length + p.apres.length, 0)).toBe(PAS_MAX)
  })
})

describe('annuler et refaire dans l’atelier', () => {
  const m = () => useMagasin.getState()
  const la = () => ecrit(m().brouillon?.elements)
  const garde = () => JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{}').state as Record<string, unknown>
  const peut = () => (['annuler', 'refaire'] as const).map((s) => prochain(m().historique, m().brouillon, s) !== undefined)

  beforeEach(() => {
    useMagasin.setState({ ...DONNEES_DEFAUT, atelier: false, defis: false, ouvert: null, onglet: 'rails', historique: HISTORIQUE_VIDE })
  })

  it('couvre poser, poser au milieu, enlever au milieu, retirer et « Finir tout seul »', () => {
    m().poser(pieces('L'))
    m().poser(pieces('GG'))
    m().poser(pieces('C'), 0)
    m().enleverRail(2)
    m().retirer()
    m().poser(pieces('DDD'), undefined, 'fin')
    const vus: string[] = []
    while (peut()[0]) {
      m().rejouerGeste('annuler')
      vus.push(la())
    }
    expect(vus).toEqual(['LC', 'LCG', 'LCGG', 'LGG', 'L', ''])
    while (peut()[1]) m().rejouerGeste('refaire')
    expect(la()).toBe('LCDDD')
  })

  it('« Tout effacer » annulé rend le circuit, son nom, et celui qui attendait déjà à côté', () => {
    m().poser(pieces('CC'))
    m().effacerBrouillon()
    m().poser(pieces('LGG'))
    m().nommerBrouillon('Le tour de Léo')
    m().effacerBrouillon()
    expect(la()).toBe('')
    m().rejouerGeste('annuler')
    expect(m().brouillon).toMatchObject({ nom: 'Le tour de Léo' })
    expect(la()).toBe('LGG')
    expect(m().brouillon).not.toHaveProperty('efface')
    // Rien n'est proposé deux fois : « Reprendre mon circuit » ne montre pas celui qui vient de revenir.
    expect(ecrit(m().brouillonAvant?.elements)).toBe('CC')
    m().rejouerGeste('refaire')
    expect(la()).toBe('')
    expect(ecrit(m().brouillonAvant?.elements)).toBe('LGG')
  })

  it('au milieu de rails identiques, il montre le rail du geste, pas le dernier de la rangée', () => {
    const annule = () => prochain(m().historique, m().brouillon, 'annuler')!
    m().poser(pieces('GGGGGG'))
    m().poser(pieces('G'), 2)
    expect([railDuPas(annule(), 'annuler'), railDuPas(annule(), 'refaire')]).toEqual([2, 3])
    m().rejouerGeste('annuler')
    m().enleverRail(2)
    expect([railDuPas(annule(), 'annuler'), railDuPas(annule(), 'refaire')]).toEqual([2, 1])
    m().rejouerGeste('annuler')
    m().poser(pieces('G'), -1)
    expect(railDuPas(annule(), 'refaire')).toBe(0)
    m().rejouerGeste('annuler')
    expect(la()).toBe('GGGGGG')
    // Le premier rail d'une paire est visé : la pose se fait après son jumeau.
    useMagasin.setState({ brouillon: { elements: pieces('eEeEeE'), nom: '' }, historique: HISTORIQUE_VIDE })
    m().poser(pieces('eE'), 0)
    expect([railDuPas(annule(), 'annuler'), railDuPas(annule(), 'refaire')]).toEqual([1, 3])
    m().rejouerGeste('annuler')
    m().enleverRail(3)
    expect([railDuPas(annule(), 'annuler'), railDuPas(annule(), 'refaire')]).toEqual([3, 1])
  })

  it('un nom tapé après « Reprendre mon circuit » survit à l’annulation de « Tout effacer »', () => {
    m().poser(pieces('GG'))
    m().effacerBrouillon()
    m().poser(pieces('L'))
    m().reprendreBrouillon()
    m().nommerBrouillon('Léo')
    m().reprendreBrouillon()
    expect(la()).toBe('L')
    m().rejouerGeste('annuler')
    m().rejouerGeste('annuler')
    expect(la()).toBe('GG')
    expect(m().brouillon).toMatchObject({ nom: 'Léo' })
    expect(m().brouillon).not.toHaveProperty('efface')
    expect(m().brouillonAvant).toBeNull()
  })

  it('« Reprendre mon circuit » juste après « Tout effacer » vaut son annulation', () => {
    m().poser(pieces('CC'))
    m().effacerBrouillon()
    m().poser(pieces('LG'))
    m().effacerBrouillon()
    m().reprendreBrouillon()
    expect(la()).toBe('LG')
    expect(m().brouillon).not.toHaveProperty('efface')
    expect(ecrit(m().brouillonAvant?.elements)).toBe('CC')
    expect(peut()).toEqual([true, true])
    m().rejouerGeste('refaire')
    expect(la()).toBe('')
    m().reprendreBrouillon()
    m().rejouerGeste('annuler')
    expect(la()).toBe('')
    // Des rails sont posés : c'est un échange, et l'histoire de l'un ne passe pas à l'autre.
    m().poser(pieces('D'))
    m().reprendreBrouillon()
    expect(la()).toBe('CC')
    expect(ecrit(m().brouillonAvant?.elements)).toBe('D')
    expect(peut()).toEqual([false, false])
  })

  it('le nom tapé ne s’annule pas avec un rail', () => {
    m().poser(pieces('LG'))
    m().nommerBrouillon('Jade')
    m().rejouerGeste('annuler')
    expect(m().brouillon).toMatchObject({ elements: [], nom: 'Jade' })
  })

  it('jamais l’histoire d’un autre circuit : retouche, reprise, défi', () => {
    m().poser(pieces('LG'))
    m().ouvrirAtelier({ id: 'x', nom: 'Rond', elements: pieces('GGGGGGGG') })
    expect(peut()).toEqual([false, false])
    m().retirer()
    m().reprendreBrouillon()
    expect(la()).toBe('LG')
    expect(peut()).toEqual([false, false])
    // D'un défi vidé en annulant à un autre défi, vide lui aussi.
    m().releverDefi('virages')
    m().poser(pieces('G'))
    m().rejouerGeste('annuler')
    expect(peut()).toEqual([false, true])
    m().releverDefi('pont')
    expect(peut()).toEqual([false, false])
    m().fermerAtelier()
    expect(la()).toBe('LG')
    expect(peut()).toEqual([false, false])
  })

  it('« Tout effacer » annulé dans un défi reste dans ce défi', () => {
    m().releverDefi('virages')
    m().poser(pieces('GG'))
    m().effacerBrouillon()
    m().rejouerGeste('annuler')
    expect(m().brouillon).toMatchObject({ defi: 'virages' })
    m().rejouerGeste('refaire')
    expect(m().brouillon).toMatchObject({ defi: 'virages', elements: [] })
  })

  it('n’écrit rien sur l’appareil', () => {
    m().poser(pieces('LG'))
    m().effacerBrouillon()
    m().rejouerGeste('annuler')
    expect(garde()).not.toHaveProperty('historique')
    expect(ecrit((garde().brouillon as { elements: Element[] }).elements)).toBe('LG')
  })

  it('un circuit retouché, effacé puis rendu, emporte encore ses décors', () => {
    const ovale = { id: 'o', nom: 'Ovale', elements: pieces('GGGGLLGGGGLL') }
    m().definirDecors(ovale, [{ genre: 'arbre', x: 300, y: -200, variante: 0 }])
    m().ouvrirAtelier(ovale)
    m().effacerBrouillon()
    m().rejouerGeste('annuler')
    m().retirer(6)
    m().poser(pieces('GGGGLLLGGGGLLL'.slice(6)))
    m().garderBrouillon()
    expect(decorsDu(m().decors, m().ouvert!, indexer(catalogue(COTES_DEFAUT))).liste).toHaveLength(1)
  })
})
