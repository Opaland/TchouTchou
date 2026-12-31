import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { annulerConforts, confortsEnPlus, lesConforts, reprendreConforts } from '../../src/etat/conforts'
import { jeuTranquille, rangerRecompenses } from '../../src/etat/jeuTranquille'
import { useMagasin } from '../../src/etat/magasin'
import { useRefus } from '../../src/etat/refus'

beforeEach(() => {
  localStorage.clear()
  jeuTranquille.garder(false)
  useRefus.setState({ refuse: false })
  useMagasin.setState({ ...DONNEES_DEFAUT, defis: false, collection: false })
})

describe('« Jeu tranquille » : le réglage', () => {
  it('se garde sur l’appareil, éteint au départ, et ne laisse rien une fois coupé', () => {
    expect(jeuTranquille.actif()).toBe(false)
    jeuTranquille.garder(true)
    expect(localStorage.getItem(jeuTranquille.cle)).toBe('oui')
    jeuTranquille.garder(false)
    expect(localStorage.getItem(jeuTranquille.cle)).toBeNull()
  })

  it('mémoire refusée : il vaut pour cette visite, et l’écran le dira', () => {
    const refus = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('refusé', 'QuotaExceededError')
    })
    jeuTranquille.garder(true)
    refus.mockRestore()
    expect(jeuTranquille.actif()).toBe(true)
    expect(useRefus.getState().refuse).toBe(true)
  })

  it('suit un autre onglet ; une valeur abîmée ne l’allume pas', () => {
    localStorage.setItem(jeuTranquille.cle, 'oui')
    window.dispatchEvent(new StorageEvent('storage', { key: jeuTranquille.cle }))
    expect(jeuTranquille.actif()).toBe(true)
    localStorage.setItem(jeuTranquille.cle, '{"oui')
    window.dispatchEvent(new StorageEvent('storage', { key: jeuTranquille.cle }))
    expect(jeuTranquille.actif()).toBe(false)
  })

  it('part avec la copie de secours ; absent ou abîmé, il est éteint', () => {
    const lire = (texte: string) => {
      const l = lireCopie(texte, 0)
      return l.ok ? l.conforts : null
    }
    jeuTranquille.garder(true)
    const texte = ecrireCopie(DONNEES_DEFAUT, 0, {}, false, lesConforts())
    expect(lire(texte)).toEqual({ jeuTranquille: true })
    expect(lire(ecrireCopie(DONNEES_DEFAUT, 0, {}))).toEqual({})
    expect(ecrireCopie(DONNEES_DEFAUT, 0, {}, false, { jeuTranquille: false })).not.toContain('jeuTranquille')
    expect(lire(texte.replace('"jeuTranquille": true', '"jeuTranquille": "oui"'))).toEqual({})
  })

  it('une copie l’allume et s’annule ; elle ne l’éteint jamais', () => {
    expect(confortsEnPlus({ jeuTranquille: true })).toEqual(['« Jeu tranquille »'])
    reprendreConforts({ jeuTranquille: true })
    expect(jeuTranquille.actif()).toBe(true)
    annulerConforts()
    expect(jeuTranquille.actif()).toBe(false)
    jeuTranquille.garder(true)
    expect(confortsEnPlus({ jeuTranquille: true })).toEqual([])
    reprendreConforts({})
    annulerConforts()
    expect(jeuTranquille.actif()).toBe(true)
    // Déjà allumé avant la copie : annuler la copie ne l'éteint pas.
    reprendreConforts({ jeuTranquille: true })
    annulerConforts()
    expect(jeuTranquille.actif()).toBe(true)
  })
})

describe('« Jeu tranquille » : ce qui était ouvert se range sans rien perdre', () => {
  it('le défi ouvert se referme : l’essai est retenu, le circuit personnel revient', () => {
    const G = { piece: 'courbe-grande', sens: 1 as const }
    const perso = { elements: [G, G], nom: 'À moi' }
    useMagasin.setState({ brouillon: perso, defis: true, defisReussis: ['huit'] })
    useMagasin.getState().releverDefi('tunnel')
    useMagasin.getState().poser([G])
    rangerRecompenses()
    const s = useMagasin.getState()
    expect([s.atelier, s.defis, s.horsDefi]).toEqual([false, false, null])
    expect(s.brouillon).toEqual(perso)
    expect(s.essais).toHaveLength(1)
    expect(s.defisReussis).toEqual(['huit'])
  })

  it('l’atelier ouvert sur un circuit à soi reste ouvert', () => {
    useMagasin.setState({ atelier: true, brouillon: { elements: [], nom: '' }, collection: true })
    rangerRecompenses()
    expect(useMagasin.getState().atelier).toBe(true)
    expect(useMagasin.getState().collection).toBe(false)
  })
})
