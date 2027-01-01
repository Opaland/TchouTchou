import { beforeEach, describe, expect, it } from 'vitest'
import { contenu, ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { attribuer, COULEURS, estA, lacher, proprietaires, teinteDe } from '../../src/domaine/profils'
import { completer } from '../../src/domaine/recuperation'
import { assainir, DONNEES_DEFAUT, type Favori } from '../../src/domaine/sauvegarde'
import { useMagasin } from '../../src/etat/magasin'

/** Un profil par enfant (issue 17) : la couleur de sa locomotive, et les circuits qu'il garde. */

const G = { piece: 'courbe-grande', sens: 1 } as const
const rond = { id: 'rond', nom: 'Le rond', elements: Array(8).fill(G) }
const ovale = { id: 'ovale', nom: 'L’ovale', elements: [G, G, G, G, { piece: 'droite-courte' }, G, G, G, G, { piece: 'droite-courte' }] }
const garde = (circuit: typeof rond | typeof ovale, pour?: Favori['pour']): Favori => ({ circuit, ajoute: 1, ...(pour ? { pour } : {}) })

describe('à qui est un circuit gardé', () => {
  it('sans marque, ou marqué pour des profils partis : à tout le monde', () => {
    expect(estA(garde(rond), 'vert', ['vert', 'rose'])).toBe(true)
    expect(estA(garde(rond, ['violet']), 'vert', ['vert', 'rose'])).toBe(true)
    expect(estA(garde(rond, ['rose']), 'vert', ['vert', 'rose'])).toBe(false)
    expect(estA(garde(rond, ['rose']), null, ['vert', 'rose'])).toBe(true)
    expect(proprietaires(garde(rond), ['vert', 'rose'])).toEqual(['vert', 'rose'])
  })

  it('gardé par un profil : à lui seul s’il est neuf, ajouté à lui s’il était à un autre', () => {
    const f = [garde(rond)]
    expect(attribuer(f, f[0]!, 'vert', ['vert', 'rose'], true)[0]!.pour).toEqual(['vert'])
    const g = [garde(rond, ['rose'])]
    expect(attribuer(g, g[0]!, 'vert', ['vert', 'rose'], false)[0]!.pour).toEqual(['vert', 'rose'])
    expect(attribuer(f, f[0]!, 'vert', ['vert', 'rose'], false)).toBe(f)
    expect(attribuer(f, f[0]!, null, ['vert'], true)).toBe(f)
  })

  it('ne plus garder ne retire qu’à soi ; le dernier à le tenir le retire pour de bon', () => {
    const f = [garde(rond)]
    expect(lacher(f, f[0]!, 'vert', ['vert', 'rose'])![0]!.pour).toEqual(['rose'])
    const g = [garde(rond, ['vert'])]
    expect(lacher(g, g[0]!, 'vert', ['vert', 'rose'])).toBeNull()
    expect(lacher(f, f[0]!, null, ['vert', 'rose'])).toBeNull()
    expect(lacher(f, f[0]!, 'vert', ['vert'])).toBeNull()
  })

  it('les couleurs ne sont pas celles des hauteurs de la voie, et chacune a son nom', () => {
    expect(COULEURS.map((c) => c.id)).toEqual(['vert', 'violet', 'rose', 'jaune'])
    expect(teinteDe(null)).toBeUndefined()
    expect(teinteDe('violet')).toMatch(/^#/)
  })
})

describe('les données d’avant les profils restent telles quelles', () => {
  const anciennes = { favoris: [garde(rond)], inventaire: { 'courbe-grande': 8 }, cotesRevues: true }

  it('la lecture ajoute des profils vides et ne touche à rien d’autre', () => {
    const d = assainir(anciennes, 10)
    expect(d.profils).toEqual([])
    expect(d.profil).toBeNull()
    expect(d.favoris).toEqual([garde(rond)])
    expect(d.inventaire).toEqual({ 'courbe-grande': 8 })
  })

  it('des profils abîmés ne cassent rien', () => {
    const d = assainir({ profils: ['rose', 'rouge', 3, 'rose', 'vert'], profil: 'violet', favoris: [{ circuit: rond, ajoute: 1, pour: ['rouge', 'vert', 'vert'] }, { circuit: ovale, ajoute: 1, pour: 'vert' }] }, 10)
    expect(d.profils).toEqual(['vert', 'rose'])
    expect(d.profil).toBeNull()
    expect(d.favoris[0]!.pour).toEqual(['vert'])
    expect(d.favoris[1]!.pour).toBeUndefined()
  })
})

describe('la copie de secours suit les profils', () => {
  const d = { ...DONNEES_DEFAUT, profils: ['vert', 'rose'], profil: 'rose', favoris: [garde(rond, ['rose'])] } as typeof DONNEES_DEFAUT

  it('les profils et les marques partent et reviennent ; le profil du moment, lui, reste ici', () => {
    const lue = lireCopie(ecrireCopie(d, 10), 10)
    expect(lue.ok && lue.donnees.profils).toEqual(['vert', 'rose'])
    expect(lue.ok && lue.donnees.profil).toBeNull()
    expect(lue.ok && lue.donnees.favoris[0]!.pour).toEqual(['rose'])
    expect(contenu(d).profils).toBe(2)
    expect(contenu(DONNEES_DEFAUT).profils).toBeUndefined()
  })

  it('compléter réunit les profils et les marques, sans rien retirer', () => {
    const ici = { ...DONNEES_DEFAUT, profils: ['jaune'], profil: 'jaune', favoris: [garde(rond, ['jaune'])] } as typeof DONNEES_DEFAUT
    const { donnees } = completer(ici, d)
    expect(donnees.profils).toEqual(['vert', 'rose', 'jaune'])
    expect(donnees.profil).toBe('jaune')
    expect(donnees.favoris[0]!.pour).toEqual(['rose', 'jaune'])
  })
})

describe('dans l’application', () => {
  const etat = () => useMagasin.getState()
  const marques = () => etat().favoris.map((f) => [f.circuit.id, f.pour])

  beforeEach(() => {
    useMagasin.setState({ ...DONNEES_DEFAUT, favoris: [], oublies: [], laches: [], marquage: null, avantCopie: null })
    etat().definirProfil('vert', true)
    etat().definirProfil('rose', true)
  })

  it('chacun garde les siens, et retirer chez l’un ne retire rien chez l’autre', () => {
    useMagasin.setState({ favoris: [garde(rond)] })
    etat().choisirProfil('vert')
    etat().basculerFavori(ovale)
    expect(marques()).toEqual([['rond', undefined], ['ovale', ['vert']]])
    etat().choisirProfil('rose')
    // Rose n'a pas encore l'ovale : le cœur le lui ajoute.
    etat().basculerFavori(ovale)
    expect(marques()[1]).toEqual(['ovale', ['vert', 'rose']])
    // Elle retire le rond, gardé avant les profils : il reste à Vert, et sa carte reste à l'écran.
    etat().basculerFavori(rond)
    expect(marques()[0]).toEqual(['rond', ['vert']])
    expect(etat().laches).toEqual(['rond'])
    etat().basculerFavori(rond)
    expect(marques()[0]).toEqual(['rond', ['vert', 'rose']])
  })

  it('« On l’a monté ! » l’ajoute à celui qui l’a monté', () => {
    useMagasin.setState({ favoris: [garde(rond, ['vert'])] })
    etat().choisirProfil('rose')
    etat().marquerMonte(rond)
    expect(marques()).toEqual([['rond', ['vert', 'rose']]])
    etat().marquerMonte(ovale)
    expect(marques()[1]).toEqual(['ovale', ['rose']])
  })

  it('retirer un profil ne retire aucun circuit ; le remettre lui rend les siens', () => {
    useMagasin.setState({ favoris: [garde(rond, ['rose'])] })
    etat().choisirProfil('rose')
    etat().definirProfil('rose', false)
    expect(etat().profil).toBeNull()
    expect(marques()).toEqual([['rond', ['rose']]])
    expect(estA(etat().favoris[0]!, 'vert', etat().profils)).toBe(true)
    etat().definirProfil('rose', true)
    expect(estA(etat().favoris[0]!, 'vert', etat().profils)).toBe(false)
  })

  it('« Tout remettre à neuf » les retire, « Tout remettre comme avant » les rend', () => {
    useMagasin.setState({ favoris: [garde(rond, ['rose'])] })
    etat().choisirProfil('rose')
    etat().remettreANeuf()
    expect([etat().profils, etat().profil, etat().favoris]).toEqual([[], null, []])
    etat().annulerCopie()
    expect([etat().profils, etat().profil]).toEqual([['vert', 'rose'], 'rose'])
    expect(marques()).toEqual([['rond', ['rose']]])
  })

  it('changer de profil n’empêche pas d’annuler une copie reprise, et tout est écrit sur l’appareil', () => {
    etat().reprendreCopie({ ...DONNEES_DEFAUT, profils: ['vert'], favoris: [garde(rond, ['vert'])] })
    etat().choisirProfil('vert')
    expect(JSON.parse(localStorage.getItem('tchoutchou-v1')!).state).toMatchObject({ profils: ['vert'], profil: 'vert' })
    etat().annulerCopie()
    expect(etat().profils).toEqual(['vert', 'rose'])
  })
})
