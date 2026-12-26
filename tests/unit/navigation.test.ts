import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { ecranLu, geste, memeEcran, pourHistoire, profondeur, type Ecran } from '../../src/domaine/navigation'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'

const huit: Circuit = { id: 'idee-1', nom: 'Le huit', elements: [{ piece: 'droite-longue' }, { piece: 'courbe-grande', sens: -1 }, { piece: 'rampe', sens: 1 }] }
const accueil: Ecran = { onglet: 'idees', ouvert: null, atelier: false, montage: false }
const fiche: Ecran = { ...accueil, ouvert: huit }
const guide: Ecran = { ...fiche, montage: true }
const atelier: Ecran = { ...accueil, onglet: 'favoris', atelier: true }

describe('profondeur d’un écran', () => {
  it('compte les écrans ouverts par-dessus les onglets', () => {
    expect(profondeur(accueil)).toBe(0)
    expect(profondeur(fiche)).toBe(1)
    expect(profondeur(guide)).toBe(2)
    expect(profondeur(atelier)).toBe(1)
    // Sans circuit ouvert, il n'y a pas de guide.
    expect(profondeur({ ...accueil, montage: true })).toBe(0)
  })
  it('l’atelier ouvert depuis une fiche est posé sur elle : le retour y ramène, pas aux onglets', () => {
    const retouche: Ecran = { ...fiche, atelier: true }
    expect(profondeur(retouche)).toBe(2)
    expect(geste({ ecran: fiche, pile: 1 }, retouche)).toEqual({ type: 'empiler' })
    expect(geste({ ecran: retouche, pile: 2 }, fiche)).toEqual({ type: 'reculer', pas: 1 })
  })
  it('après un rechargement, l’historique resté sur le guide recule jusqu’aux onglets', () => {
    expect(geste({ ecran: guide, pile: 2 }, accueil)).toEqual({ type: 'reculer', pas: 2 })
  })
})

describe('ce que l’historique du navigateur doit faire', () => {
  it('empile quand on ouvre un écran : le bouton retour y ramènera', () => {
    expect(geste({ ecran: accueil, pile: 0 }, fiche)).toEqual({ type: 'empiler' })
    expect(geste({ ecran: fiche, pile: 1 }, guide)).toEqual({ type: 'empiler' })
    expect(geste({ ecran: accueil, pile: 0 }, atelier)).toEqual({ type: 'empiler' })
  })
  it('recule quand on referme un écran qu’on avait empilé', () => {
    expect(geste({ ecran: guide, pile: 2 }, fiche)).toEqual({ type: 'reculer', pas: 1 })
    expect(geste({ ecran: fiche, pile: 1 }, accueil)).toEqual({ type: 'reculer', pas: 1 })
    expect(geste({ ecran: guide, pile: 2 }, accueil)).toEqual({ type: 'reculer', pas: 2 })
  })
  it('ne recule jamais plus loin que ce qu’il a empilé : un lien reçu ne fait pas sortir de l’application', () => {
    expect(geste({ ecran: fiche, pile: 0 }, accueil)).toEqual({ type: 'remplacer' })
    expect(geste({ ecran: guide, pile: 1 }, accueil)).toEqual({ type: 'reculer', pas: 1 })
  })
  it('remplace quand on change d’onglet ou de circuit sans changer de profondeur', () => {
    expect(geste({ ecran: accueil, pile: 0 }, { ...accueil, onglet: 'rails' })).toEqual({ type: 'remplacer' })
    expect(geste({ ecran: fiche, pile: 1 }, { ...fiche, ouvert: { ...huit, id: 'autre', nom: 'Autre' } })).toEqual({ type: 'remplacer' })
    expect(geste({ ecran: atelier, pile: 1 }, { ...fiche, onglet: 'favoris' })).toEqual({ type: 'remplacer' })
  })
  it('ne touche à rien si l’écran est déjà le bon', () => {
    expect(geste({ ecran: fiche, pile: 1 }, { ...fiche, ouvert: { ...huit } })).toEqual({ type: 'rien' })
  })
  it('remplace une entrée qu’il ne connaît pas', () => {
    expect(geste(null, fiche)).toEqual({ type: 'remplacer' })
  })
})

describe('l’écran écrit dans l’historique', () => {
  it('se relit tel quel', () => {
    for (const e of [accueil, fiche, guide, atelier]) {
      const lu = ecranLu(pourHistoire(e, 2))
      expect(lu?.pile).toBe(2)
      expect(memeEcran(lu!.ecran, e)).toBe(true)
    }
    expect(ecranLu(pourHistoire(fiche, 0))?.ecran.ouvert).toEqual(huit)
  })
  it('refuse ce qui n’est pas un écran', () => {
    expect(ecranLu(null)).toBeNull()
    expect(ecranLu({})).toBeNull()
    expect(ecranLu({ tchoutchou: { onglet: 'ailleurs', pile: 0 } })).toBeNull()
    expect(ecranLu({ tchoutchou: { onglet: 'idees', pile: -1, atelier: false, montage: false, ouvert: null } })).toBeNull()
    // Un circuit illisible : l'écran s'ouvre sans lui plutôt que de planter.
    const abime = ecranLu({ tchoutchou: { onglet: 'idees', pile: 1, atelier: false, montage: true, ouvert: { id: 'x', nom: 'X', code: 'L?Z' } } })
    expect(abime?.ecran.ouvert).toBeNull()
    expect(profondeur(abime!.ecran)).toBe(0)
  })
})

describe('le montage en cours, gardé sur l’appareil', () => {
  it('survit à une relecture', () => {
    const lu = assainir({ ...DONNEES_DEFAUT, enMontage: { code: 'LDM', nom: ' Le huit ', etape: 2, absentes: [1] } })
    expect(lu.enMontage).toEqual({ code: 'LDM', nom: 'Le huit', etape: 2, absentes: [1] })
  })
  it('est oublié s’il est abîmé', () => {
    expect(assainir({ ...DONNEES_DEFAUT }).enMontage).toBeNull()
    expect(assainir({ ...DONNEES_DEFAUT, enMontage: { code: 'L?', etape: 1, absentes: [] } }).enMontage).toBeNull()
    expect(assainir({ ...DONNEES_DEFAUT, enMontage: { code: 'LDM', etape: 9, absentes: [] } }).enMontage).toBeNull()
    expect(assainir({ ...DONNEES_DEFAUT, enMontage: { code: 'LDM', etape: -1, absentes: [] } }).enMontage).toBeNull()
    // Une pièce « introuvable » qui n'est pas encore passée n'a pas de sens : elle est retirée.
    expect(assainir({ ...DONNEES_DEFAUT, enMontage: { code: 'LDM', etape: 2, absentes: [0, 0, 2, 7, 'a'] } }).enMontage).toEqual({ code: 'LDM', nom: 'Circuit', etape: 2, absentes: [0] })
  })
})
