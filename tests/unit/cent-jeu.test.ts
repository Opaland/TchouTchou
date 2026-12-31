/** Constats bas du jeu « Chef de gare » : ce qui se vérifie sans écran. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { MATERIEL_VIDE } from '../../src/domaine/materiel'
import { SILENCE } from '../../src/domaine/melodie'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { useRefus } from '../../src/etat/refus'
import { garderAmbiance } from '../../src/jeu/ambiance'
import { garderTheme } from '../../src/jeu/theme'
import { aVenir } from '../../src/jeu/domaine/annonces'
import { clochettesCroisees } from '../../src/jeu/domaine/carillon'
import { mondeFiche, placeAssise, tailleAssis } from '../../src/jeu/domaine/monde-fiche'
import { NIVEAUX } from '../../src/jeu/domaine/niveaux'
import { avancer, basculer, commander, creerPartie, gareSous, rame } from '../../src/jeu/domaine/partie'
import { annulerReprise, garderEtoiles, jeuACopier, lireRecus, recevoir, reprendreJeu } from '../../src/jeu/progression'

const cat = indexer(catalogue(COTES_DEFAUT))
const niveau = (id: string) => NIVEAUX.find((n) => n.id === id)!

describe('« Arrêt » près d’un quai, un train tout seul en face (issue 570)', () => {
  const depart = niveau('depart')
  const moi = depart.trains[0]!
  const nez = depart.gares.find((g) => g.id === 'ville')!.s - 250
  const avec = (s: number, sens: 1 | -1) => {
    const p = creerPartie({ ...depart, trains: [{ ...moi, seg: 'bas', s: nez }, { ...moi, id: 'gris', seg: 'bas', s, sens, vehicules: ['locomotive'], pilote: 'auto', cran: 1 }] }, cat)
    const r = rame(p, 'rouge')
    r.vitesse = 25
    rame(p, 'gris').vitesse = 150
    commander(p, 'rouge', -1)
    return { p, r }
  }
  it('ne reprend pas d’allure à sa rencontre', () => {
    // Il est encore au-delà du quai, mais y sera avant nous.
    const { p, r } = avec(nez + 480, -1)
    for (let i = 0; i < 40; i++) {
      const avant = r.vitesse
      avancer(p, 0.05)
      expect(r.vitesse).toBeLessThanOrEqual(avant)
    }
    expect(r.vitesse).toBe(0)
  })
  it('va au quai si le train d’en face s’en va', () => {
    const { p, r } = avec(nez + 480, 1)
    for (let i = 0; i < 200; i++) avancer(p, 0.05)
    expect(gareSous(p, r)?.id).toBe('ville')
    expect(r.vitesse).toBe(0)
  })
})

describe('les passagers du train de la fiche (issue 828)', () => {
  it('ne se chevauchent pas, même sur un petit véhicule, et sont plus petits que dans les wagons ouverts du jeu', () => {
    // Le signe au-dessus de la tête est ce qu'un bonhomme a de plus large (`rendu/vehicules.ts`).
    const LARGE = 2.05
    for (const gabarit of [0.5, 0.75, 1]) {
      const places = [0, 1, 2, 3].map((j) => placeAssise(j, gabarit))
      for (const [i, a] of places.entries()) for (const b of places.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `gabarit ${gabarit}`).toBeGreaterThanOrEqual(LARGE * tailleAssis(gabarit, true))
    }
    expect(tailleAssis(1, true)).toBeLessThan(tailleAssis(1, false))
  })
})

describe('ce qui vient, pour qui ne voit pas la table (issue 916)', () => {
  it('la gare s’annonce assez tôt pour qu’« Arrêt » y mène, puis « à quai »', () => {
    // Celui qui appuie aussitôt, et celui qui met une seconde.
    for (const [cran, attente] of [[1, 0], [3, 0], [1, 50], [3, 50]] as const) {
      const p = creerPartie(niveau('depart'), cat)
      const r = rame(p, 'rouge')
      commander(p, 'rouge', cran)
      let i = 0
      while (!aVenir(p, r).some((a) => a.texte === 'Gare Ville, bientôt.') && i++ < 2000) avancer(p, 0.02)
      expect(i).toBeLessThan(2000)
      for (let k = 0; k < attente; k++) avancer(p, 0.02)
      commander(p, 'rouge', -1)
      for (let k = 0; k < 500; k++) avancer(p, 0.02)
      expect(gareSous(p, r)?.id, `cran ${cran}, ${attente}`).toBe('ville')
      expect(aVenir(p, r).map((a) => a.texte)).toEqual(['Gare Ville, à quai.'])
    }
  })
  it('l’aiguillage qui vient dit son numéro et la voie ouverte', () => {
    const p = creerPartie(niveau('aiguillage'), cat)
    const r = rame(p, 'rouge')
    const dit = () => aVenir(p, r).filter((a) => a.cle.startsWith('aiguillage')).map((a) => a.texte)
    commander(p, 'rouge', 1)
    for (let i = 0; i < 2000 && dit().length === 0; i++) avancer(p, 0.02)
    expect(dit()).toEqual(['Aiguillage 1 : tout droit.'])
    expect(basculer(p, 'p:avant')).toBe(true)
    expect(dit()).toEqual(['Aiguillage 1 : à gauche.'])
  })
  it('à l’arrêt loin de tout, rien', () => {
    const p = creerPartie(niveau('depart'), cat)
    expect(aVenir(p, rame(p, 'rouge'))).toEqual([])
  })
})

describe('les clochettes du circuit de la famille (issue 833)', () => {
  const places = [100, 500, 900]
  it('sonnent quand la locomotive passe devant, dans les deux sens et au bout du tour', () => {
    expect(clochettesCroisees(90, 110, 1000, places)).toEqual([0])
    expect(clochettesCroisees(110, 90, 1000, places)).toEqual([0])
    expect(clochettesCroisees(990, 105, 1000, places)).toEqual([0])
    expect(clochettesCroisees(20, 890, 1000, places)).toEqual([2])
    expect(clochettesCroisees(300, 310, 1000, places)).toEqual([])
    expect(clochettesCroisees(300, 300, 1000, places)).toEqual([])
  })
  it('sont aux places de la fiche, et nulle part sans mélodie', () => {
    const c: Circuit = { id: 'o', nom: 'o', elements: decoder('LLGGGGLLGGGG')! }
    const choix = { origine: c, decors: [], caisse: {}, tunnels: 1, materiel: MATERIEL_VIDE, modele: 'vapeur' as const }
    const m = mondeFiche(c, cat, COTES_DEFAUT.largeur, { ...choix, melodie: [0, 1, 2, SILENCE, 4, 5, 6, 0] })
    expect(m.clochettes.length).toBeGreaterThan(3)
    expect(mondeFiche(c, cat, COTES_DEFAUT.largeur, { ...choix, melodie: null }).clochettes).toEqual([])
  })
})

describe('les niveaux reçus par relais et la copie de secours (issue 934)', () => {
  beforeEach(() => localStorage.clear())
  it('partent dans la copie, reviennent, et s’annulent', () => {
    recevoir('colline', 'panda')
    garderEtoiles('depart', 2, 'renard')
    const lue = lireCopie(ecrireCopie(DONNEES_DEFAUT, 0, jeuACopier()), 0)
    if (!lue.ok) throw new Error(lue.raison)
    localStorage.clear()
    recevoir('trois-gares', 'panda')
    reprendreJeu(lue.jeu)
    expect(lireRecus('panda')).toEqual(['trois-gares', 'colline'])
    annulerReprise()
    expect(lireRecus('panda')).toEqual(['trois-gares'])
  })
  it('une copie retouchée n’apporte ni joueur inconnu ni faux niveau', () => {
    reprendreJeu({ recus: { dragon: ['a'], panda: [3, null, 'x'.repeat(500), 'colline'], renard: 'oups' } })
    expect(lireRecus('panda')).toEqual(['colline'])
    expect(lireRecus('renard')).toEqual([])
    reprendreJeu({ recus: 5 })
  })
  it('sans niveau reçu, la copie ne change pas de forme', () => {
    garderEtoiles('a', 1, 'renard')
    expect(jeuACopier()).toEqual({ renard: { a: 1 } })
  })
})

describe('mémoire pleine : le jeu le signale (issue 611)', () => {
  beforeEach(() => {
    localStorage.clear()
    useRefus.setState({ refuse: false, lu: false })
  })
  for (const [nom, ecrire] of [['les étoiles', () => garderEtoiles('a', 3, 'renard')], ['un niveau reçu', () => recevoir('a', 'panda')], ['le temps choisi', () => garderAmbiance('nuit')], ['le décor choisi', () => garderTheme('ville')]] as const) {
    it(nom, () => {
      const refus = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('plein', 'QuotaExceededError')
      })
      ecrire()
      refus.mockRestore()
      expect(useRefus.getState().refuse).toBe(true)
    })
  }
})
