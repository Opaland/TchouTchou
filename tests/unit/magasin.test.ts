import { beforeEach, describe, expect, it } from 'vitest'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { decoder } from '../../src/domaine/partage'
import { COTES_BRIO } from '../../src/domaine/pieces'
import { assainir, DONNEES_DEFAUT, FAVORIS_MAX } from '../../src/domaine/sauvegarde'
import { brouillonEnCours, copieAnnulable, recevoir, useMagasin } from '../../src/etat/magasin'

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
    m().ouvrirAtelier({ ...rond, nom: `${'a'.repeat(35)}🚂 du dimanche` })
    expect(m().brouillon!.nom).toBe('a'.repeat(35) + '🚂 (2)')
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
  beforeEach(() => useMagasin.setState({ inventaire: { arbre: 5, gare: 2 }, avant: null, plusAvant: [] }))

  it('« remplacer » borne ce qu’on lui verse, et garde l’ancienne caisse pour l’annulation', () => {
    useMagasin.getState().remplacerInventaire({ tunnel: 5000.7, pilier: 2.9, rampe: 0, gare: -3 })
    expect(useMagasin.getState().inventaire).toEqual({ tunnel: 999, pilier: 2 })
    expect(useMagasin.getState().avant).toEqual({ arbre: 5, gare: 2 })
    useMagasin.getState().annuler()
    expect(useMagasin.getState().inventaire).toEqual({ arbre: 5, gare: 2 })
  })

  it('un coffret martelé cinq fois s’annule cinq fois, jusqu’à la caisse de départ, même après un rechargement', async () => {
    for (let i = 0; i < 5; i++) m().ajouter({ rampe: 2 }, { locomotive: 1 })
    expect(m().inventaire).toEqual({ arbre: 5, gare: 2, rampe: 10 })
    m().annuler()
    expect(m().inventaire).toEqual({ arbre: 5, gare: 2, rampe: 8 })
    await useMagasin.persist.rehydrate()
    for (let i = 0; i < 4; i++) m().annuler()
    expect(m().inventaire).toEqual({ arbre: 5, gare: 2 })
    expect(m().materiel.locomotive).toBe(0)
    expect(m().avant).toBeNull()
  })

  it('une quantité corrigée à la main n’est jamais effacée par une annulation plus ancienne', () => {
    m().ajouter({ rampe: 2 })
    m().ajouter({ rampe: 2 })
    m().regler('rampe', 3)
    m().ajouter({ rampe: 2 })
    m().annuler()
    m().annuler()
    expect(m().inventaire.rampe).toBe(3)
  })

  it('ne retient que les vingt derniers changements, et ignore une mémoire abîmée', async () => {
    for (let i = 0; i < 40; i++) m().ajouter({ rampe: 1 })
    expect(m().plusAvant).toHaveLength(19)
    const lu = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
    lu.state.plusAvant = ['abîmé', { inventaire: { rampe: 4 } }, null]
    localStorage.setItem('tchoutchou-v1', JSON.stringify(lu))
    await useMagasin.persist.rehydrate()
    expect(m().plusAvant.map((c) => c.inventaire)).toEqual([{ rampe: 4 }])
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

  it('« Mes trains » : on règle chaque genre de véhicule, borné, et c’est gardé sur l’appareil', () => {
    m().reglerMateriel('wagon', 3)
    m().reglerMateriel('locomotive', 5000.4)
    m().reglerMateriel('voiture', -2)
    expect(m().materiel).toEqual({ locomotive: 99, wagon: 3, voiture: 0 })
    expect(garde().materiel).toEqual({ locomotive: 99, wagon: 3, voiture: 0 })
    // Les rails n'ont pas bougé.
    expect(m().inventaire).toEqual({ arbre: 5, gare: 2 })
  })

  it('un coffret qui contient un train ajoute ses véhicules, et son annulation les retire', () => {
    m().reglerMateriel('voiture', 1)
    m().ajouter({ rampe: 2 }, { locomotive: 1, wagon: 2 })
    expect(m().materiel).toEqual({ locomotive: 1, wagon: 2, voiture: 1 })
    expect(m().inventaire).toEqual({ arbre: 5, gare: 2, rampe: 2 })
    m().annuler()
    expect(m().materiel).toEqual({ locomotive: 0, wagon: 0, voiture: 1 })
    expect(m().inventaire).toEqual({ arbre: 5, gare: 2 })
  })

  it('un ajout sans véhicules (coffret de rails, comptage par photo) laisse les trains comme ils sont', () => {
    m().reglerMateriel('locomotive', 2)
    m().ajouter({ rampe: 2 })
    expect(m().materiel).toEqual({ locomotive: 2, wagon: 0, voiture: 0 })
    m().remplacerInventaire({ tunnel: 1 })
    expect(m().materiel).toEqual({ locomotive: 2, wagon: 0, voiture: 0 })
    m().annuler()
    expect(m().materiel).toEqual({ locomotive: 2, wagon: 0, voiture: 0 })
  })

  it('remplacer la caisse par un comptage photo juste après un coffret, puis annuler : les trains du coffret restent', () => {
    m().ajouter({ rampe: 2 }, { locomotive: 1, wagon: 2 })
    m().remplacerInventaire({ tunnel: 1 })
    expect(m().materielAvant).toEqual({ locomotive: 1, wagon: 2, voiture: 0 })
    m().annuler()
    // L'annulation défait le remplacement, pas le coffret d'avant.
    expect(m().inventaire).toEqual({ arbre: 5, gare: 2, rampe: 2 })
    expect(m().materiel).toEqual({ locomotive: 1, wagon: 2, voiture: 0 })
  })

  it('vider la caisse range aussi les trains, et l’annulation les rend, même après un rechargement', async () => {
    m().reglerMateriel('locomotive', 1)
    m().reglerMateriel('wagon', 4)
    m().viderInventaire()
    expect(m().materiel).toEqual({ locomotive: 0, wagon: 0, voiture: 0 })
    expect(garde().materielAvant).toEqual({ locomotive: 1, wagon: 4, voiture: 0 })
    await useMagasin.persist.rehydrate()
    m().annuler()
    expect(m().materiel).toEqual({ locomotive: 1, wagon: 4, voiture: 0 })
    expect(m().inventaire).toEqual({ arbre: 5, gare: 2 })
  })

  it('une annulation gardée avant « Mes trains », sans véhicules, ne touche pas aux trains comptés depuis', async () => {
    m().viderInventaire()
    const brut = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
    delete brut.state.materielAvant
    brut.state.materiel = { locomotive: 1, wagon: 1, voiture: 1 }
    localStorage.setItem('tchoutchou-v1', JSON.stringify(brut))
    await useMagasin.persist.rehydrate()
    expect(m().materielAvant).toBeNull()
    m().annuler()
    expect(m().inventaire).toEqual({ arbre: 5, gare: 2 })
    expect(m().materiel).toEqual({ locomotive: 1, wagon: 1, voiture: 1 })
  })

  it('retoucher un compteur de véhicule retire l’offre d’annulation, comme pour un rail', () => {
    m().viderInventaire()
    m().reglerMateriel('wagon', 1)
    expect(m().avant).toBeNull()
    expect(m().materielAvant).toBeNull()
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

describe('un circuit reçu par lien', () => {
  const recu: Circuit = { id: 'partage-GGGGGGGG', nom: 'Rond de papi', elements: Array<Element>(8).fill(G) }
  it('se range d’office dans « Mes circuits », et y reste après rechargement', () => {
    recevoir(recu)
    expect(m().ouvert).toEqual(recu)
    expect(m().onglet).toBe('favoris')
    expect(m().recu).toBe(recu.id)
    expect(garde().favoris.map((f: { circuit: Circuit }) => f.circuit.nom)).toEqual(['Rond de papi'])
    m().ouvrir(null)
    expect(m().favoris).toHaveLength(1)
    expect(m().recu).toBeNull()
  })
  it('refermé à 8 mm tout rond, que la fiche juge fermé : il se range aussi', () => {
    const t: Circuit = { id: 'partage-t', nom: 'Le T', elements: decoder('LLLLCCGGLCCGGDDCCCGGLggggLLddddLgGgLCCGG')! }
    useMagasin.setState({ cotes: COTES_BRIO })
    recevoir(t)
    expect(m().favoris.map((f) => f.circuit.nom)).toEqual(['Le T'])
  })
  it('déjà gardé sous un autre nom : pas de second exemplaire, et rien n’est annoncé', () => {
    useMagasin.setState({ favoris: [{ circuit: rond, ajoute: 1 }] })
    recevoir(recu)
    expect(m().favoris.map((f) => f.circuit.nom)).toEqual(['Le rond'])
    expect(m().recu).toBeNull()
    expect(m().onglet).toBe('favoris')
  })
  it('boîte pleine : il s’ouvre quand même, sans chasser personne', () => {
    // Des circuits tous différents : k droites longues, puis le reste en courtes.
    const pleins = Array.from({ length: FAVORIS_MAX }, (_, k) => ({ circuit: { id: `p${k}`, nom: `P${k}`, elements: [...Array<Element>(k + 1).fill(L), C] }, ajoute: k }))
    useMagasin.setState({ favoris: pleins, onglet: 'idees' })
    recevoir(recu)
    expect(m().ouvert).toEqual(recu)
    expect(m().favoris).toBe(pleins)
    expect(m().recu).toBeNull()
    expect(m().marquage?.sens).toBe('plein')
    expect(m().onglet).toBe('idees')
  })
  it('un circuit qui ne se ferme pas se montre, mais ne se range pas d’office', () => {
    recevoir({ id: 'casse', nom: 'Casse', elements: [G, G, G] })
    expect(m().ouvert?.nom).toBe('Casse')
    expect(m().favoris).toEqual([])
  })
  it('retiré puis reçu de nouveau, il revient avec son compte, sans second exemplaire', () => {
    useMagasin.setState({ favoris: [{ circuit: rond, ajoute: 1, monte: { dernier: 5, fois: 7 } }], oublies: [] })
    m().basculerFavori(rond)
    recevoir(recu)
    expect(m().favoris).toEqual([{ circuit: rond, ajoute: 1, monte: { dernier: 5, fois: 7 } }])
    expect(m().oublies).toEqual([])
  })
  it('page rechargée : ce qu’on a retiré ne revient pas', () => {
    recevoir(recu)
    m().basculerFavori(recu)
    expect(m().recu).toBeNull()
    recevoir(recu, false)
    expect(m().favoris).toEqual([])
    expect(m().ouvert).toEqual(recu)
  })
})

describe('reprendre une copie des données', () => {
  const copie = { ...DONNEES_DEFAUT, inventaire: { 'courbe-grande': 8 }, materiel: { locomotive: 1, wagon: 3, voiture: 0 }, cotes: { ...DONNEES_DEFAUT.cotes, droiteLongue: 150 }, favoris: [{ circuit: rond, ajoute: 1 }] }
  const ici = () => ({
    inventaire: { 'droite-longue': 4 },
    avant: { 'droite-longue': 2 },
    materiel: { locomotive: 4, wagon: 0, voiture: 2 },
    materielAvant: { locomotive: 1, wagon: 0, voiture: 0 },
    voulu: { tunnel: 2 },
    favoris: [{ circuit: { id: 'f9', nom: 'D’ici', elements: Array<Element>(8).fill(G) }, ajoute: 2 }],
    brouillon: { elements: [G, G], nom: 'En cours' },
    brouillonAvant: { elements: [L], nom: '' },
    pieceAvant: { largeur: 3000, profondeur: 2000, meubles: [] },
    montage: { circuit: 'GGGGGGGG', etape: 3, absentes: [] },
    dejaVus: ['abc'],
    recentes: ['rond'],
    defisReussis: ['virages'],
    ecartes: [rond],
    montesRetires: ['GGGGGGGG'],
    neufs: true,
    essais: [{ elements: [G], nom: '', defi: 'virages' }],
    graine: 7,
  })

  it('remplace la caisse, les mesures et les circuits, et referme ce qui montrait les données d’avant', () => {
    useMagasin.setState({ ...ici(), ouvert: rond, atelier: true })
    m().reprendreCopie(copie)
    expect(m().inventaire).toEqual({ 'courbe-grande': 8 })
    expect(m().materiel).toEqual({ locomotive: 1, wagon: 3, voiture: 0 })
    // « Je veux 2 tunnels » valait pour la caisse d'avant.
    expect([m().voulu, m().materielAvant]).toEqual([{}, null])
    expect(m().cotes.droiteLongue).toBe(150)
    expect(m().favoris.map((f) => f.circuit.id)).toEqual(['f1'])
    expect(m().brouillon).toBeNull()
    expect([m().ouvert, m().montage, m().atelier, m().avant, m().pieceAvant, m().brouillonAvant]).toEqual([null, null, false, null, null, null])
    // Les étoiles des défis sont celles de la copie ; les essais en cours étaient ceux d'avant.
    expect([m().defisReussis, m().essais, m().horsDefi, m().ecartes, m().montesRetires, m().neufs]).toEqual([[], [], null, [], [], false])
    expect(garde().inventaire).toEqual({ 'courbe-grande': 8 })
  })
  it('s’annule en rendant tout : le montage en cours, l’annulation de la caisse, la pièce effacée, les idées déjà vues', () => {
    const depart = ici()
    useMagasin.setState(depart)
    m().reprendreCopie(copie)
    expect(copieAnnulable(m())).toBe(true)
    m().annulerCopie()
    for (const cle of Object.keys(depart) as Array<keyof typeof depart>) expect(m()[cle], cle).toEqual(depart[cle])
    expect(m().cotes).toEqual(DONNEES_DEFAUT.cotes)
    expect(m().avantCopie).toBeNull()
  })
  it('ne s’annule plus dès qu’on a changé quelque chose depuis : annuler effacerait ce travail', () => {
    useMagasin.setState(ici())
    m().reprendreCopie(copie)
    m().regler('courbe-grande', 12)
    expect(copieAnnulable(m())).toBe(false)
    m().annulerCopie()
    expect(m().inventaire).toEqual({ 'courbe-grande': 12 })
    // Compter une locomotive de plus, ou demander un tunnel, est aussi un changement.
    for (const changer of [() => m().reglerMateriel('locomotive', 9), () => m().definirVoulu({ tunnel: 1 })]) {
      useMagasin.setState(ici())
      m().reprendreCopie(copie)
      changer()
      expect(copieAnnulable(m())).toBe(false)
    }
  })
})

describe('ajouter ce qui a été relu d’une sauvegarde abîmée', () => {
  const lu = { ...DONNEES_DEFAUT, inventaire: { 'courbe-grande': 8 }, piece: { largeur: 2000, profondeur: 1500, meubles: [] } }
  it('ne referme ni ne retire rien, et s’annule en rendant tout', () => {
    useMagasin.setState({ inventaire: { 'droite-longue': 4 }, piece: null, voulu: { 'pilier-tunnel': 1 }, essais: [], montage: { circuit: 'GGGGGGGG', etape: 3, absentes: [] }, dejaVus: ['GGGG'], avantCopie: null })
    const montage = m().montage
    m().completerCopie(lu)
    expect(m().inventaire).toEqual({ 'droite-longue': 4, 'courbe-grande': 8 })
    expect(m().piece).toEqual(lu.piece)
    expect([m().montage, m().voulu, m().dejaVus]).toEqual([montage, { 'pilier-tunnel': 1 }, ['GGGG']])
    expect(copieAnnulable(m())).toBe(true)
    expect(m().avantCopie?.ajout).toBe(true)
    m().annulerCopie()
    expect([m().inventaire, m().piece, m().montage]).toEqual([{ 'droite-longue': 4 }, null, montage])
  })
})

describe('« Je veux… » ramenée à ce que la caisse permet', () => {
  const pleine = { 'courbe-grande': 12, tunnel: 3 }
  beforeEach(() => useMagasin.setState({ inventaire: pleine, voulu: { tunnel: 2 }, avant: null, plusAvant: [], demandesDAvant: [], ajustement: null, avantCopie: null }))
  it('revient avec la caisse quand on annule ce qui l’avait fait baisser', () => {
    m().viderInventaire()
    m().ajusterVoulu({})
    m().ajouter({ 'courbe-grande': 8 })
    m().annuler()
    expect(m().voulu).toEqual({})
    m().annuler()
    expect([m().inventaire, m().voulu]).toEqual([pleine, { tunnel: 2 }])
  })
  it('ne revient pas si on l’a changée depuis, ni quand la caisse d’avant ne la permettait déjà plus', () => {
    m().viderInventaire()
    m().ajusterVoulu({})
    m().definirVoulu({ 'courbe-grande': 8 })
    m().annuler()
    expect(m().voulu).toEqual({ 'courbe-grande': 8 })
    // Le tunnel retiré à la main ne s'annule pas : annuler l'ajout suivant ne ramène que la caisse sans tunnel.
    m().definirVoulu({ tunnel: 2 })
    m().regler('tunnel', 0)
    m().ajusterVoulu({})
    m().ajouter({ 'courbe-grande': 8 })
    m().annuler()
    expect(m().voulu).toEqual({})
  })
  it('l’avis s’en va dès que la caisse change : il ne contredit pas l’ajout qu’on vient de faire', () => {
    m().ajusterVoulu({})
    expect(m().ajustement).not.toBeNull()
    m().ajouter({ tunnel: 1 })
    expect(m().ajustement).toBeNull()
  })
  it('n’empêche pas d’annuler une copie qu’on vient de compléter', () => {
    m().completerCopie({ ...DONNEES_DEFAUT, inventaire: { 'courbe-grande': 8 } })
    m().ajusterVoulu({ tunnel: 1 })
    expect(copieAnnulable(m())).toBe(true)
    m().annulerCopie()
    expect(m().voulu).toEqual({ tunnel: 2 })
  })
})
