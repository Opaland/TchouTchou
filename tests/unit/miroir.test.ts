import { beforeEach, describe, expect, it } from 'vitest'
import { poserDansLaPiece } from '../../src/domaine/autour'
import { echantillonner, type Circuit } from '../../src/domaine/circuit'
import { decorsDu } from '../../src/domaine/decor-suit'
import type { DecorPose } from '../../src/domaine/decor-pose'
import { manqueEnMiroir, pareilEnMiroir, poserEnMiroir, retourner } from '../../src/domaine/miroir'
import { reprise } from '../../src/domaine/montage'
import { decoder, encoder } from '../../src/domaine/partage'
import { additionner, catalogue, COFFRETS, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { proposer, signature } from '../../src/domaine/solveur'
import { caisses50 } from './caisses'
import { recevoir, useMagasin } from '../../src/etat/magasin'
import { appuisRequis, defautsDeMontage, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const largeur = COTES_DEFAUT.largeur
const circuit = (code: string): Circuit => ({ id: code, nom: 'Le mien', elements: decoder(code)! })
/** Un L aux deux bras inégaux, 127 × 107 cm : son coin vide est en haut à gauche ; en miroir, en bas à gauche. */
const EN_L = 'LLLLGGLLLGGLGGDDLGGLGG'
const miroirDe = (code: string) => encoder(retourner(circuit(code)))

describe('un circuit retourné', () => {
  it('échange la gauche et la droite, et rien d’autre', () => {
    expect(miroirDe('GgLCMNUTeEPKAOVFHQ')).toBe('DdLCMNUTeEPKAOVFHQ')
    expect(miroirDe('YyXwxW')).toBe('yYxWXw')
  })

  it('a la même voie, de l’autre côté de l’axe, et revient au point de départ une fois retourné deux fois', () => {
    const c = circuit(EN_L)
    const la = echantillonner(retourner(c), cat, 30)
    echantillonner(c, cat, 30).forEach((p, i) => {
      expect(la[i]!.x).toBeCloseTo(p.x, 6)
      expect(la[i]!.y).toBeCloseTo(-p.y, 6)
      expect(la[i]!.z).toBeCloseTo(p.z, 6)
    })
    expect(miroirDe(miroirDe(EN_L))).toBe(EN_L)
  })

  it('reste valide, avec les mêmes pièces et les mêmes appuis, pour tout ce que l’application propose', () => {
    const coffrets = additionner(COFFRETS[1]!.contenu, COFFRETS[2]!.contenu)
    const maison = { ...caisses50(3), 'aiguillage-gauche': 1, 'aiguillage-droit': 1, 'passage-a-niveau': 1, 'clochette-brio': 1, 'plaque-tournante': 1, 'pont-arcs': 1, 'grand-pont': 1, 'aiguillage-y': 2, 'aiguillage-y-boutons': 2, tunnel: 5 }
    const vues = new Set<string>()
    for (const inv of [coffrets, maison]) {
      for (const graine of [1, 2, 3]) {
        for (const { circuit: c } of proposer(inv, cat, { graine, essais: 2500, nombre: 6, largeur })) {
          const m = retourner(c)
          expect(defautsDeMontage(m, cat, largeur), encoder(c)).toEqual([])
          expect(appuisRequis(m, cat, inv, largeur), encoder(c)).toEqual(appuisRequis(c, cat, inv, largeur))
          expect(signature(m)).toBe(signature(c))
          for (const e of c.elements) vues.add(e.piece)
          // Un aiguillage de chaque côté dans la caisse : le miroir n'en demande pas davantage que ce qu'elle a, ou l'annonce.
          if (Object.keys(manqueEnMiroir(c, cat, inv)).length === 0) expect(valider(m, cat, inv, { tol: TOLERANCE_DEFAUT, largeur }).ok, encoder(c)).toBe(true)
        }
      }
    }
    // Le contrôle a bien porté sur les pièces qui pouvaient poser problème.
    for (const p of ['rampe', 'aiguillage-gauche', 'plaque-tournante', 'aiguillage-y']) expect([...vues], p).toContain(p)
  })

  it('un aiguillage à gauche demande un aiguillage à droite : si la caisse n’en a pas, on le sait', () => {
    const c = circuit('YCGGGGYCGGGG')
    const caisse = { 'courbe-grande': 8, 'droite-courte': 2, 'aiguillage-gauche': 2 }
    expect(manqueEnMiroir(c, cat, caisse)).toEqual({ 'aiguillage-droit': 2 })
    expect(manqueEnMiroir(c, cat, { ...caisse, 'aiguillage-droit': 2 })).toEqual({})
    // Ce qui manquait déjà n'est pas la faute du miroir.
    expect(manqueEnMiroir(c, cat, { ...caisse, 'courbe-grande': 4 })).toEqual({ 'aiguillage-droit': 2 })
  })

  it('un rond et un ovale sont pareils dans un miroir ; un L ou un circuit à aiguillage, non', () => {
    expect(['GGGGGGGG', 'LLGGGGLLGGGG', 'LCGGGGCLGGGG'].map((c) => pareilEnMiroir(circuit(c)))).toEqual([true, true, true])
    expect([EN_L, 'YCGGGGYCGGGG'].map((c) => pareilEnMiroir(circuit(c)))).toEqual([false, false])
  })

  it('emmène ses décors du bon côté', () => {
    const POSES: DecorPose[] = [{ genre: 'arbre', x: 300, y: 250, variante: 2 }, { genre: 'tunnel', x: 0, y: 0, rang: 2, variante: 0 }]
    const { liste } = decorsDu({ [EN_L]: POSES }, retourner(circuit(EN_L)), cat)
    expect(liste).toEqual([{ ...POSES[0], y: -250 }, POSES[1]])
  })
})

describe('dans la pièce', () => {
  // Une pièce à la taille du circuit, un meuble dans un coin : seul un des deux L y laisse sa place.
  const piece = (y: number) => ({ largeur: 1290, profondeur: 1090, meubles: [{ id: 'm1', genre: 'meuble' as const, x: 0, y, largeur: 150, profondeur: 150 }] })
  it('le miroir sauve le circuit que le meuble gênait', () => {
    const c = circuit(EN_L)
    expect(defautsDeMontage(c, cat, largeur)).toEqual([])
    expect(poserDansLaPiece(c, cat, piece(0), largeur)).not.toBeNull()
    expect(poserDansLaPiece(c, cat, piece(940), largeur)).toBeNull()
    expect(poserEnMiroir(c, cat, piece(940), largeur)).not.toBeNull()
  })
  it('rien à essayer sans meuble, ni pour un circuit pareil dans un miroir', () => {
    expect(poserEnMiroir(circuit(EN_L), cat, { largeur: 5000, profondeur: 5000, meubles: [] }, largeur)).toBeNull()
    expect(poserEnMiroir(circuit('GGGGGGGG'), cat, piece(940), largeur)).toBeNull()
  })
})

describe('le bouton « Miroir »', () => {
  beforeEach(() => useMagasin.setState({ favoris: [], ouvert: null, marquage: null, oublies: [], montage: null, rangement: null, defis: false, collection: false }))
  it('retourne le circuit ouvert, et le circuit gardé avec lui, sans toucher à son nom ni à ses dates', () => {
    const c = circuit(EN_L)
    const garde = { circuit: c, ajoute: 5, monte: { dernier: 9, fois: 2 } }
    const autre = { circuit: circuit('GGGGGGGG'), ajoute: 6 }
    useMagasin.setState({ favoris: [garde, autre], ouvert: c })
    useMagasin.getState().retournerOuvert()
    const { ouvert, favoris } = useMagasin.getState()
    expect(encoder(ouvert!)).toBe(miroirDe(EN_L))
    expect(ouvert!.id).toBe(c.id)
    expect(favoris).toEqual([{ ...garde, circuit: ouvert }, autre])
    useMagasin.getState().retournerOuvert()
    expect(encoder(useMagasin.getState().favoris[0]!.circuit)).toBe(EN_L)
  })
  it('un circuit qui n’est pas gardé ne le devient pas', () => {
    useMagasin.setState({ ouvert: circuit(EN_L) })
    useMagasin.getState().retournerOuvert()
    expect(useMagasin.getState().favoris).toEqual([])
  })

  const gauche = (code: string, id = code): Circuit => ({ ...circuit(code), id })
  /** Le même circuit, écrit à partir d'un autre rail. */
  const TOURNE = EN_L.slice(3) + EN_L.slice(0, 3)
  const etat = () => useMagasin.getState()
  const garde = () => encoder(etat().favoris[0]!.circuit)

  it('gardé puis retourné, il se rouvre retourné depuis « Idées », sous son identifiant ou un autre', () => {
    useMagasin.setState({ favoris: [{ circuit: circuit(EN_L), ajoute: 5 }], ouvert: circuit(EN_L) })
    etat().retournerOuvert()
    for (const idee of [circuit(EN_L), gauche(TOURNE, 'idee')]) {
      etat().ouvrir(null)
      etat().ouvrir(idee)
      expect(encoder(etat().ouvert!)).toBe(miroirDe(EN_L))
      expect(etat().ouvert!.id).toBe(idee.id)
    }
    // Du même côté, une idée garde son écriture : le plan reste celui de sa carte.
    etat().ouvrir(gauche(miroirDe(TOURNE), 'idee'))
    expect(encoder(etat().ouvert!)).toBe(miroirDe(TOURNE))
  })

  it('ouvert sous un autre identifiant et une autre écriture, « Miroir » retourne le circuit gardé, avec les rails affichés', () => {
    const avant = { circuit: { ...circuit(EN_L), nom: 'À Zoé' }, ajoute: 5, monte: { dernier: 9, fois: 2 } }
    useMagasin.setState({ favoris: [avant], ouvert: gauche(TOURNE, 'partage-x') })
    etat().retournerOuvert()
    expect(etat().favoris).toEqual([{ ...avant, circuit: { ...avant.circuit, elements: etat().ouvert!.elements } }])
    expect(garde()).toBe(miroirDe(TOURNE))
  })

  it('« Ne plus garder », « Miroir », « Garder » : c’est le sens affiché qui est gardé, avec ses dates', () => {
    const autre = { circuit: circuit('GGGGGGGG'), ajoute: 6 }
    useMagasin.setState({ favoris: [{ circuit: circuit(EN_L), ajoute: 5, monte: { dernier: 9, fois: 2 } }, autre], oublies: [], ouvert: circuit(EN_L) })
    etat().basculerFavori(etat().ouvert!)
    etat().retournerOuvert()
    etat().basculerFavori(etat().ouvert!)
    expect(etat().favoris).toEqual([{ circuit: etat().ouvert, ajoute: 5, monte: { dernier: 9, fois: 2 } }, autre])
    expect(garde()).toBe(miroirDe(EN_L))
  })

  it('emmène le montage et le rangement en cours, aiguillages échangés ; un second « Miroir » rend tout', () => {
    const code = 'YCGGGGYCGGGG'
    const montage = { circuit: code, etape: 7, absentes: [0, 3], adapte: 'YCGGGGyCggGGG', appui: true as const, sansAppui: [2] }
    const rangement = { circuit: code, adapte: 'YCGGGGyCggGGG', manque: { 'aiguillage-gauche': 1, 'courbe-grande': 2 }, faits: ['aiguillage-droit', 'droite-courte'] }
    useMagasin.setState({ favoris: [], ouvert: circuit(code), montage, rangement })
    etat().retournerOuvert()
    const m = 'yCDDDDyCDDDD'
    expect(encoder(etat().ouvert!)).toBe(m)
    expect(etat().montage).toEqual({ ...montage, circuit: m, adapte: 'yCDDDDYCddDDD' })
    expect(etat().rangement).toEqual({ circuit: m, adapte: 'yCDDDDYCddDDD', manque: { 'aiguillage-droit': 1, 'courbe-grande': 2 }, faits: ['aiguillage-gauche', 'droite-courte'] })
    // Les rails échangés se retrouvent en rouvrant la fiche.
    expect(reprise(etat().montage, etat().ouvert!)?.elements).toEqual(decoder('yCDDDDYCddDDD'))
    etat().retournerOuvert()
    expect(etat().montage).toEqual(montage)
    expect(etat().rangement).toEqual(rangement)
  })

  it('retourné en plein montage, puis rouvert par le même lien : le montage en cours est là, du côté où on l’a laissé', () => {
    const c = circuit(EN_L)
    recevoir(c)
    etat().noterMontage(c, 8, [])
    etat().retournerOuvert()
    recevoir({ ...c })
    expect(encoder(etat().ouvert!)).toBe(miroirDe(EN_L))
    expect(etat().montage).toMatchObject({ circuit: miroirDe(EN_L), etape: 8 })
  })
  it('le montage d’un autre circuit ne bouge pas', () => {
    const montage = { circuit: 'GGGGGGGG', etape: 3, absentes: [] }
    const rangement = { circuit: 'GGGGGGGG', faits: ['courbe-grande'] }
    useMagasin.setState({ ouvert: circuit(EN_L), montage, rangement })
    etat().retournerOuvert()
    expect(etat().montage).toBe(montage)
    expect(etat().rangement).toBe(rangement)
  })

  it('retourné sous une autre écriture, le circuit gardé ne perd pas le montage commencé sous la sienne', () => {
    const montage = { circuit: EN_L, etape: 14, absentes: [2] }
    useMagasin.setState({ favoris: [{ circuit: circuit(EN_L), ajoute: 5 }], ouvert: gauche(TOURNE, 'partage-x'), montage, rangement: null })
    etat().retournerOuvert()
    expect(garde()).toBe(miroirDe(EN_L))
    expect(reprise(etat().montage, etat().favoris[0]!.circuit)?.etape).toBe(14)
    etat().retournerOuvert()
    expect(garde()).toBe(EN_L)
    expect(etat().montage).toEqual(montage)
  })

  it('un ovale aux rails échangés, retourné : rouvert depuis « Idées », il a encore ses échanges', () => {
    const ovale = 'LLGGGGLLGGGG'
    const adapte = 'LLggGGGLLGGGG'
    useMagasin.setState({ favoris: [{ circuit: circuit(ovale), ajoute: 5 }], ouvert: circuit(ovale), montage: { circuit: ovale, etape: 0, absentes: [], adapte }, rangement: null })
    etat().retournerOuvert()
    etat().ouvrir(null)
    etat().ouvrir(circuit(ovale))
    expect(encoder({ ...circuit(ovale), elements: reprise(etat().montage, etat().ouvert!)!.elements! })).toBe('LLddDDDLLDDDD')
  })
})
