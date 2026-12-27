import { beforeEach, describe, expect, it } from 'vitest'
import { bilan } from '../../src/domaine/atelier'
import { caisseDesDefis, defis, estDefi, manqueAuDefi, titreDefi } from '../../src/domaine/defis'
import { decoder } from '../../src/domaine/solveur'
import { catalogue, COFFRETS, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { manquantes } from '../../src/domaine/validation'
import { useMagasin } from '../../src/etat/magasin'
import { CAISSE_45, CAISSE_500 } from './caisses'

const cat = indexer(catalogue(COTES_DEFAUT))
const opt = { essais: 1500, largeur: 40 }
const coffret = (n: number) => COFFRETS.find((c) => c.nom.startsWith(`Lillabo ${n}`))!.contenu
const manque = (cle: string, lettres: string, caisse: Inventaire = coffret(20)) => manqueAuDefi(cle, decoder(lettres), cat, caisse, 40)

describe('les défis d’une caisse', () => {
  it('le coffret de vingt pièces : du rond au huit de la boîte, qui emploie tous les rails', () => {
    expect(defis(coffret(20), cat, opt).map((d) => d.cle)).toEqual(['virages', 'deux-cotes', 'pont', 'dessous', 'tous'])
  })
  it('chaque défi est possible : sa solution le réussit, se monte avec la caisse, et l’atelier la dit fermée', () => {
    for (const caisse of [coffret(20), coffret(45), coffret(50), CAISSE_45, CAISSE_500]) {
      const liste = defis(caisse, cat, opt)
      expect(liste.length).toBeGreaterThanOrEqual(3)
      for (const d of liste) {
        expect(manqueAuDefi(d.cle, d.solution, cat, caisse, 40), d.cle).toBe('')
        expect(manquantes(d.solution, cat, caisse), d.cle).toEqual({})
        expect(bilan(d.solution.elements, cat, 40, undefined, caisse['tunnel'] ?? 0).etat, d.cle).toBe('ferme')
      }
    }
  })
  it('sans rampe, pas de défi de pont ; sans de quoi fermer une boucle, aucun défi', () => {
    expect(defis({ 'courbe-grande': 12, 'droite-longue': 4 }, cat, opt).map((d) => d.cle)).not.toContain('pont')
    expect(defis({ 'droite-longue': 3 }, cat, opt)).toEqual([])
  })
  it('une pièce que l’atelier ne pose pas ne sert à aucune solution, et ne compte pas dans « tous tes rails »', () => {
    const caisse = { ...coffret(20), 'passage-a-niveau': 2, 'aiguillage-gauche': 1 }
    expect(caisseDesDefis(caisse)).toEqual(caisseDesDefis(coffret(20)))
    const tous = defis(caisse, cat, opt).find((d) => d.cle === 'tous')
    expect(tous?.solution.elements).toHaveLength(16)
  })
  it('une grosse caisse ne demande ni cent rails, ni plus de trois mètres', () => {
    const cles = defis(CAISSE_500, cat, opt).map((d) => d.cle)
    expect(cles).toContain('rails-40')
    expect(cles).toContain('long-300')
  })
  it('la caisse d’essai comme la même caisse rejouée donnent les mêmes défis', () => {
    expect(defis(coffret(50), cat, opt)).toEqual(defis(coffret(50), cat, opt))
  })
})

describe('ce qui manque à un circuit pour réussir', () => {
  it.each([
    ['virages', 'GGGGGGGG', ''],
    ['virages', 'LGGGGLGGGG', 'Il y a des droites.'],
    ['deux-cotes', 'DGGGGGDGGGGG', ''],
    ['deux-cotes', 'GGGGGGGG', 'Il tourne d’un seul côté.'],
    ['pont', 'LLGGGGMNGGGG', ''],
    ['pont', 'GGGGGGGG', 'Il n’y a pas de pont.'],
    ['dessous', 'LLGGGGGGMNDDDDDD', ''],
    ['dessous', 'LLGGGGMNGGGG', 'Rien ne passe sous le pont.'],
    ['dessous', 'GGGGGGGG', 'Il n’y a pas de pont.'],
    ['tous', 'LLGGGGGGMNDDDDDD', ''],
    ['tous', 'LLGGGGMNGGGG', 'Il reste 4 rails.'],
    ['rails-12', 'LLGGGGMNGGGG', ''],
    ['rails-15', 'LLGGGGMNGGGG', 'Il y a 12 rails, il en faut 15.'],
    ['long-100', 'LLLGGGGLLLGGGG', ''],
    ['long-100', 'GGGGGGGG', 'Il fait 45 cm de long.'],
  ])('%s, circuit %s : « %s »', (cle, lettres, attendu) => {
    expect(manque(cle, lettres)).toBe(attendu)
  })
  it('un reste d’un seul rail se dit au singulier', () => {
    expect(manque('tous', 'GGGGGGGG', { 'courbe-grande': 9 })).toBe('Il reste 1 rail.')
  })
  it('les titres se lisent, nombre compris', () => {
    expect(titreDefi('rails-25')).toBe('Au moins 25 rails')
    expect(titreDefi('long-150')).toBe('Au moins 1,5 m de long')
    expect(titreDefi('dessous')).toBe('Passe sous ton pont')
  })
})

describe('un défi dans l’atelier', () => {
  const m = () => useMagasin.getState()
  const G = { piece: 'courbe-grande', sens: 1 as const }
  beforeEach(() => useMagasin.setState({ ...DONNEES_DEFAUT, ouvert: null, onglet: 'idees', defis: false }))
  it('le circuit en cours est mis de côté, et revient si l’on quitte le défi sans rien poser', () => {
    m().ouvrirAtelier()
    m().poser([G, G])
    m().fermerAtelier()
    m().releverDefi('pont')
    expect(m().atelier).toBe(true)
    expect(m().brouillon).toEqual({ elements: [], nom: '', defi: 'pont' })
    m().fermerAtelier()
    expect(m().brouillon?.elements).toHaveLength(2)
    expect(m().brouillon?.defi).toBeUndefined()
  })
  it('« Tout effacer » garde le défi ; un défi déjà commencé se reprend', () => {
    m().releverDefi('pont')
    m().poser([G])
    m().effacerBrouillon()
    expect(m().brouillon).toEqual({ elements: [], nom: '', defi: 'pont' })
    m().poser([G, G])
    m().fermerAtelier()
    m().releverDefi('pont')
    expect(m().brouillon?.elements).toHaveLength(2)
    m().releverDefi('virages')
    expect(m().brouillon?.elements).toHaveLength(0)
    expect(m().brouillonAvant?.elements).toHaveLength(2)
  })
  it('« Inventer un circuit » après un défi abandonné à vide n’est plus un défi', () => {
    useMagasin.setState({ brouillon: { elements: [], nom: '', defi: 'pont' } })
    m().ouvrirAtelier()
    expect(m().brouillon?.defi).toBeUndefined()
  })
  it('réussi une fois, retenu une fois, et relu ; ce qui n’est pas un défi est écarté', () => {
    m().noterDefi('pont')
    m().noterDefi('pont')
    expect(m().defisReussis).toEqual(['pont'])
    const lu = assainir({ defisReussis: ['pont', 'pont', 'triche', 4, 'rails-20'], brouillon: { elements: [], nom: '', defi: 'nimporte' } })
    expect(lu.defisReussis).toEqual(['pont', 'rails-20'])
    expect(lu.brouillon?.defi).toBeUndefined()
    expect(assainir({ brouillon: { elements: [], nom: '', defi: 'rails-20' } }).brouillon?.defi).toBe('rails-20')
    expect([estDefi('rails-20'), estDefi('rails-'), estDefi(null)]).toEqual([true, false, false])
  })
})
