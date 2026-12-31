import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { phrasesDesParents } from '../../src/domaine/parents'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { seCroise } from '../../src/domaine/validation'
import { caisses50 } from './caisses'

const cat = indexer(catalogue(COTES_DEFAUT))
const c = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })
const phrases = (code: string) => phrasesDesParents(c(code), cat)
/** Des circuits comme l'application en propose, ponts, huit et croisements compris. */
const proposes = [1, 2, 3].flatMap((graine) =>
  proposer({ ...caisses50(1), 'aiguillage-y': 2, 'aiguillage-y-boutons': 2, 'pont-arcs': 1 }, cat, { nombre: 6, graine, essais: 1500, largeur: 40 }).map((p) => p.circuit),
)
const dessous = proposes.filter((x) => x.elements.some((e) => e.piece === 'rampe') && seCroise(x, cat, 40, true))
const texte = (code: string) => phrases(code).map((p) => `${p.geste} : ${p.phrase} (${p.reponse})`).join('\n')

describe('le coin des parents : trois phrases tirées du circuit', () => {
  it('un rond tout simple en a déjà trois', () => {
    expect(phrases('GGGGGGGG')).toEqual([
      { geste: 'Demandez', phrase: 'Les 8 courbes tournent-elles toutes du même côté ?', reponse: 'oui, à gauche, dans le sens où l’on pose les rails' },
      { geste: 'Montrez le premier rail, puis demandez', phrase: 'Quelle pièce vient juste après ?', reponse: 'grande courbe' },
      { geste: 'Demandez', phrase: 'Il y a 8 rails. Sommes-nous avant ou après la moitié ?', reponse: 'la moitié, c’est 4 rails posés' },
    ])
    expect(texte('DDDDDDDD')).toContain('oui, à droite')
  })

  it('compte les courbes de chaque côté', () => {
    expect(texte('GGGGGDGG')).toContain('Il y a 8 courbes. Combien tournent à gauche, combien à droite ? (7 à gauche et 1 à droite')
  })

  it('compare deux droites que le circuit contient, et la plus longue est la bonne', () => {
    expect(texte('GGGGLCGGGGLC')).toContain('Montrez une droite courte et une droite longue, puis demandez : Laquelle est la plus longue ? (la droite longue)')
    expect(texte('GGGGLGGGGL')).not.toContain('plus longue')
  })

  it('demande la pièce entre deux courbes', () => {
    expect(texte('GGGGLGGGGL')).toContain('entre deux courbes. (par exemple : droite longue)')
    expect(texte('GGGGLLGGGGLL')).not.toContain('entre deux courbes')
  })

  it('ne parle du pont que s’il y en a un, et dit ce qui suit la rampe', () => {
    expect(texte('GGGGMNGGGGLL')).toContain('après la première rampe qui monte ? (la rampe qui descend)')
    expect(texte('GGGGNGGGGM')).toContain('après la première rampe qui monte ? (grande courbe)')
    expect(texte('GGGGAGGGGC')).toContain('à côté du pont, avant et après ? (grande courbe avant, grande courbe après)')
    for (const code of ['GGGGGGGG', 'GGGGLGGGGL', 'GGGGLCGGGGLC']) expect(texte(code)).not.toMatch(/pont|rampe/)
  })

  it('dit « dessus ou dessous » quand la voie passe vraiment sous le pont, et seulement là', () => {
    expect(dessous.length).toBeGreaterThan(0)
    for (const x of dessous) expect(phrasesDesParents(x, cat)[0]!.phrase).toContain('dessus ou dessous')
    expect(texte('GGGGMNGGGGLL')).not.toContain('dessous')
  })

  it('en donne trois, toutes différentes, à chaque circuit proposé', () => {
    expect(proposes.length).toBeGreaterThan(10)
    for (const x of proposes) expect(new Set(phrasesDesParents(x, cat).map((p) => p.phrase)).size, x.nom).toBe(3)
  })

  it('demande ce qui suit le premier rail en une question courte, et pas deux fois quand c’est la rampe', () => {
    expect(texte('LGGGGLGGGG')).toContain('puis demandez : Quelle pièce vient juste après ? (grande courbe)')
    expect(texte('GLGGGLGGGG')).not.toContain('juste derrière')
    const rampe = texte('MNGGGGLLGGGG')
    expect(rampe).toContain('après la première rampe qui monte')
    expect(rampe).not.toContain('vient juste après')
  })

  it('se tait devant un circuit vide', () => {
    expect(phrasesDesParents({ id: '', nom: '', elements: [] }, cat)).toEqual([])
  })
})
