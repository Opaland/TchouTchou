import { beforeEach, describe, expect, it } from 'vitest'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { encoder } from '../../src/domaine/partage'
import { brouillonEnCours, useMagasin } from '../../src/etat/magasin'

const G: Element = { piece: 'courbe-grande', sens: 1 }
const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const rond: Circuit = { id: 'f1', nom: 'Le rond', elements: Array<Element>(8).fill(G) }
const m = () => useMagasin.getState()
const lettres = (e: Element[] | undefined) => (e ?? []).map((x) => (x.piece === 'courbe-grande' ? 'G' : x.piece === 'droite-longue' ? 'L' : 'C')).join('')
const garde = () => JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{}').state

beforeEach(() => {
  useMagasin.setState({ ...DONNEES_DEFAUT, ouvert: null, onglet: 'rails' })
})

describe('le nom du circuit en construction', () => {
  it('est borné à 40 caractères entiers, sans manger l’espace qu’on vient de taper', () => {
    m().nommerBrouillon('x'.repeat(500))
    expect(m().brouillon!.nom).toHaveLength(40)
    m().nommerBrouillon(`${'a'.repeat(39)}🚂🚂`)
    expect(m().brouillon!.nom).toBe('a'.repeat(39) + '🚂')
    m().nommerBrouillon('Le tour ')
    expect(m().brouillon!.nom).toBe('Le tour ')
  })
  it('repris d’un circuit au nom trop long, ne finit jamais par un demi-émoji', () => {
    m().ouvrirAtelier({ ...rond, nom: `${'a'.repeat(39)}🚂 du dimanche` })
    expect(m().brouillon!.nom).toBe('a'.repeat(39) + '🚂')
    m().retirer()
    m().poser([G])
    m().garderBrouillon()
    expect(/\p{Surrogate}/u.test(m().ouvert!.nom)).toBe(false)
    expect(Array.from(m().ouvert!.nom)).toHaveLength(40)
  })
  it('fait d’espaces seulement, devient « Mon circuit »', () => {
    m().poser(Array<Element>(8).fill(G))
    m().nommerBrouillon('   ')
    m().garderBrouillon()
    expect(m().ouvert!.nom).toBe('Mon circuit')
    expect(m().favoris.map((f) => f.circuit.nom)).toEqual(['Mon circuit'])
    expect(m().atelier).toBe(false)
  })
  it('garde le nom tapé sans ses espaces autour', () => {
    m().poser(Array<Element>(8).fill(G))
    m().nommerBrouillon('  Le tour de Nora ')
    m().garderBrouillon()
    expect(m().ouvert!.nom).toBe('Le tour de Nora')
  })
})

describe('garder', () => {
  it('ne garde pas un atelier vide', () => {
    m().ouvrirAtelier()
    m().garderBrouillon()
    expect(m().favoris).toEqual([])
    expect(m().atelier).toBe(true)
  })
  it('ne fabrique pas un doublon d’un circuit déjà gardé, même nom et mêmes pièces : il le rouvre', () => {
    useMagasin.setState({ favoris: [{ circuit: rond, ajoute: 1 }] })
    m().ouvrirAtelier(rond)
    m().garderBrouillon()
    expect(m().favoris.map((f) => f.circuit.id)).toEqual(['f1'])
    expect(m().ouvert!.id).toBe('f1')
    expect(m().atelier).toBe(false)
    expect(m().brouillon).toBeNull()
    // Un autre nom pour la même forme : toujours le même circuit, une forme ne se garde qu'une fois.
    m().ouvrirAtelier(rond)
    m().nommerBrouillon('Le rond de Sacha')
    m().garderBrouillon()
    expect(m().favoris.map((f) => f.circuit.nom)).toEqual(['Le rond'])
    expect(m().ouvert!.id).toBe('f1')
    expect(m().dejaGarde).toBe('f1')
    expect(m().brouillon).toBeNull()
    // Une pièce de différence : c'est bien un nouveau circuit.
    m().ouvrirAtelier(rond)
    m().retirer(4)
    m().poser([L, G, G, G, G, L])
    m().nommerBrouillon('L’ovale de Sacha')
    m().garderBrouillon()
    expect(m().favoris.map((f) => f.circuit.nom)).toEqual(['Le rond', 'L’ovale de Sacha'])
    expect(m().dejaGarde).toBeNull()
  })
})

describe('le circuit mis de côté', () => {
  it('« Tout effacer » se rattrape encore après avoir posé et retiré des pièces', () => {
    m().poser([L, G, G])
    m().effacerBrouillon()
    expect(lettres(m().brouillon?.elements)).toBe('')
    m().poser([C])
    m().retirer()
    m().poser([C, C])
    expect(lettres(m().brouillonAvant?.elements)).toBe('LGG')
    // Ce qu'on reprend revient, et ce qu'on quitte prend sa place : rien n'est perdu.
    m().reprendreBrouillon()
    expect(lettres(m().brouillon?.elements)).toBe('LGG')
    expect(lettres(m().brouillonAvant?.elements)).toBe('CC')
    m().reprendreBrouillon()
    expect(lettres(m().brouillon?.elements)).toBe('CC')
  })
  it('repris sur un atelier vide, ne laisse rien de côté', () => {
    m().poser([L, G])
    m().effacerBrouillon()
    m().reprendreBrouillon()
    expect(lettres(m().brouillon?.elements)).toBe('LG')
    expect(m().brouillonAvant).toBeNull()
  })
  it('reste sur l’appareil', () => {
    m().poser([L, G, G])
    m().effacerBrouillon()
    m().poser([C])
    expect(lettres(garde().brouillonAvant.elements)).toBe('LGG')
  })
  it('retoucher un circuit met de côté celui qu’on inventait, jusqu’à ce qu’on le reprenne', () => {
    m().poser([L, L, G, G])
    m().nommerBrouillon('Mon œuvre')
    m().ouvrirAtelier(rond)
    expect(lettres(m().brouillon?.elements)).toBe('GGGGGGGG')
    expect(m().brouillonAvant).toMatchObject({ nom: 'Mon œuvre' })
    m().retirer()
    expect(lettres(m().brouillonAvant?.elements)).toBe('LLGG')
    expect(lettres(garde().brouillonAvant.elements)).toBe('LLGG')
    m().reprendreBrouillon()
    expect(m().brouillon).toMatchObject({ nom: 'Mon œuvre' })
    expect(lettres(m().brouillon?.elements)).toBe('LLGG')
  })
  it('« Tout effacer » se rattrape encore après « Modifier ce circuit » sur une fiche, même sans y toucher', () => {
    m().poser([L, G, G, C, C])
    m().effacerBrouillon()
    m().fermerAtelier()
    m().ouvrirAtelier(rond)
    expect(lettres(m().brouillonAvant?.elements)).toBe('LGGCC')
    expect(lettres(garde().brouillonAvant.elements)).toBe('LGGCC')
    // « Retour au circuit » sans rien changer : la copie s'en va, l'effacé attend toujours qu'on le reprenne.
    m().fermerAtelier()
    expect(m().brouillon).toBeNull()
    expect(lettres(m().brouillonAvant?.elements)).toBe('LGGCC')
    m().ouvrirAtelier()
    m().reprendreBrouillon()
    expect(lettres(m().brouillon?.elements)).toBe('LGGCC')
    expect(m().brouillonAvant).toBeNull()
  })
  it('effacé, il attend encore après un rechargement et une retouche refermée', () => {
    m().poser([L, G])
    m().effacerBrouillon()
    const relu = assainir(garde())
    expect(relu.brouillonAvant).toMatchObject({ efface: true })
    useMagasin.setState({ brouillon: relu.brouillon, brouillonAvant: relu.brouillonAvant })
    m().ouvrirAtelier(rond)
    m().fermerAtelier()
    expect(m().brouillon).toBeNull()
    expect(lettres(m().brouillonAvant?.elements)).toBe('LG')
  })
  it('n’est plus proposé une fois un circuit gardé', () => {
    m().poser([L])
    m().effacerBrouillon()
    m().poser(Array<Element>(8).fill(G))
    m().garderBrouillon()
    expect(m().brouillonAvant).toBeNull()
    expect(m().brouillon).toBeNull()
  })
})

describe('retoucher sans rien changer', () => {
  it('ne laisse pas de circuit « en cours » en sortant de l’atelier', () => {
    m().ouvrirAtelier(rond)
    expect(brouillonEnCours(m().brouillon)).toBeNull()
    m().fermerAtelier()
    expect(m().brouillon).toBeNull()
    expect(m().atelier).toBe(false)
  })
  it('rend en sortant le circuit qu’on inventait avant', () => {
    m().poser([L, L, G, G])
    m().ouvrirAtelier(rond)
    m().fermerAtelier()
    expect(lettres(m().brouillon?.elements)).toBe('LLGG')
    expect(m().brouillonAvant).toBeNull()
  })
  it('dès qu’une pièce change, le circuit est en cours et attend à la sortie', () => {
    m().ouvrirAtelier(rond)
    m().retirer()
    expect(brouillonEnCours(m().brouillon)).not.toBeNull()
    m().fermerAtelier()
    expect(lettres(m().brouillon?.elements)).toBe('GGGGGGG')
  })
  it('un atelier vide n’est pas un circuit en cours', () => {
    m().ouvrirAtelier()
    expect(brouillonEnCours(m().brouillon)).toBeNull()
    m().poser([L])
    expect(brouillonEnCours(m().brouillon)).not.toBeNull()
  })
})

describe('retirer', () => {
  it('enlève une pièce, ou d’un coup toutes celles que « Finir tout seul » a ajoutées', () => {
    m().poser([L, L, G, G, G, C])
    m().retirer()
    expect(lettres(m().brouillon?.elements)).toBe('LLGGG')
    m().retirer(3)
    expect(lettres(m().brouillon?.elements)).toBe('LL')
    m().retirer(9)
    expect(lettres(m().brouillon?.elements)).toBe('')
  })
})

describe('un lien ouvert pendant que l’atelier est à l’écran', () => {
  it('passe devant l’atelier, sans toucher au brouillon', () => {
    m().ouvrirAtelier()
    m().poser([L, G])
    window.location.hash = '#circuit=GGGGGGGG&nom=Rond'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(m().ouvert?.nom).toBe('Rond')
    expect(m().atelier).toBe(false)
    expect(lettres(m().brouillon?.elements)).toBe('LG')
    window.location.hash = ''
  })
})

describe('la caisse', () => {
  beforeEach(() => useMagasin.setState({ inventaire: { arbre: 5, gare: 2 }, avant: null }))

  it('« remplacer » borne ce qu’on lui verse, et garde l’ancienne caisse pour l’annulation', () => {
    useMagasin.getState().remplacerInventaire({ tunnel: 5000.7, pilier: 2.9, rampe: 0, gare: -3 })
    expect(useMagasin.getState().inventaire).toEqual({ tunnel: 999, pilier: 2 })
    expect(useMagasin.getState().avant).toEqual({ arbre: 5, gare: 2 })
    useMagasin.getState().annuler()
    expect(useMagasin.getState().inventaire).toEqual({ arbre: 5, gare: 2 })
  })

  it('« ajouter » ne dépasse pas la borne en additionnant', () => {
    useMagasin.getState().ajouter({ arbre: 999, tunnel: 1 })
    expect(useMagasin.getState().inventaire).toEqual({ arbre: 999, gare: 2, tunnel: 1 })
  })

  it('« régler » borne une saisie démesurée', () => {
    useMagasin.getState().regler('arbre', 5000)
    expect(useMagasin.getState().inventaire.arbre).toBe(999)
  })

  it('l’annulation d’un grand changement est gardée sur l’appareil, et relue assainie', async () => {
    useMagasin.getState().viderInventaire()
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
    expect(garde.state.avant).toEqual({ arbre: 5, gare: 2 })
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ ...garde, state: { ...garde.state, avant: { arbre: 1e9, gare: 'deux', tunnel: 3.5 } } }))
    await useMagasin.persist.rehydrate()
    expect(useMagasin.getState().avant).toEqual({ arbre: 999, tunnel: 3 })
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ ...garde, state: { ...garde.state, avant: 'rien' } }))
    await useMagasin.persist.rehydrate()
    expect(useMagasin.getState().avant).toBeNull()
  })
})

describe('reprendre un montage commencé', () => {
  const ovale: Element[] = [L, G, G, G, G, L, G, G, G, G]
  const memeFormeAutreDepart: Element[] = [G, G, G, G, L, G, G, G, G, L]
  it('rouvre le circuit pièce pour pièce, même si la même forme est gardée depuis un autre départ : la pièce 5 doit rester la pièce 5', () => {
    useMagasin.setState({
      favoris: [{ circuit: { id: 'f2', nom: 'L’ovale gardé', elements: memeFormeAutreDepart }, ajoute: 1 }],
      enMontage: { code: encoder({ id: '', nom: '', elements: ovale }), nom: 'L’ovale', etape: 4, absentes: [] },
    })
    m().reprendreMontage()
    expect(m().montage).toBe(true)
    expect(encoder(m().ouvert!)).toBe('LGGGGLGGGG')
  })
  it('rouvre le circuit gardé, sous son nom, quand il est le même pièce pour pièce', () => {
    useMagasin.setState({
      favoris: [{ circuit: { id: 'f3', nom: 'L’ovale gardé', elements: ovale }, ajoute: 1 }],
      enMontage: { code: 'LGGGGLGGGG', nom: 'L’ovale', etape: 4, absentes: [] },
    })
    m().reprendreMontage()
    expect(m().ouvert!.id).toBe('f3')
  })
})

describe('la pièce effacée', () => {
  const salon = { largeur: 3000, profondeur: 4000, meubles: [{ id: 'm1', genre: 'table' as const, x: 100, y: 200, largeur: 1200, profondeur: 800 }] }

  it('reste sur l’appareil : on peut la remettre après un rechargement', async () => {
    m().definirPiece(salon)
    m().definirPiece(null)
    expect(garde().pieceAvant).toEqual(salon)
    useMagasin.setState({ pieceAvant: null })
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { ...garde(), pieceAvant: salon }, version: 0 }))
    await useMagasin.persist.rehydrate()
    expect(m().piece).toBeNull()
    expect(m().pieceAvant).toEqual(salon)
    m().remettrePiece()
    expect(m().piece).toEqual(salon)
    expect(garde().pieceAvant).toBeNull()
  })

  it('est relue assainie : une pièce illisible n’est pas proposée, un meuble hors des murs y est ramené', async () => {
    m().definirPiece(null)
    const ecrire = (pieceAvant: unknown) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { ...garde(), pieceAvant }, version: 0 }))
    ecrire('rien')
    await useMagasin.persist.rehydrate()
    expect(m().pieceAvant).toBeNull()
    ecrire({ largeur: 3000, profondeur: 1e9, meubles: [] })
    await useMagasin.persist.rehydrate()
    expect(m().pieceAvant).toBeNull()
    ecrire({ ...salon, meubles: [{ ...salon.meubles[0], x: 9000 }] })
    await useMagasin.persist.rehydrate()
    expect(m().pieceAvant?.meubles[0]).toMatchObject({ x: 1800, y: 200 })
  })

  it('n’est pas proposée quand une pièce est déjà là', async () => {
    m().definirPiece(salon)
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { ...garde(), pieceAvant: { ...salon, largeur: 2000 } }, version: 0 }))
    await useMagasin.persist.rehydrate()
    expect(m().piece).toEqual(salon)
    expect(m().pieceAvant).toBeNull()
  })
})
