import { beforeEach, describe, expect, it } from 'vitest'
import type { Caisses } from '../../src/domaine/caisses'
import { toutes } from '../../src/domaine/caisses'
import { decoder } from '../../src/domaine/partage'
import { CAISSES_MAX, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { suivre, useMagasin } from '../../src/etat/magasin'

/** Ce que la relecture du lot des cent tickets a trouvé là où deux corrections se croisaient. */
const m = () => useMagasin.getState()
const rails = (code: string) => decoder(code)!
const circuit = (code: string, nom: string) => ({ id: `c-${code}`, nom, elements: rails(code) })

beforeEach(() => useMagasin.setState({ ...DONNEES_DEFAUT, atelier: false, caisseSupprimee: null }))

describe('plus de vingt caisses, après deux fenêtres', () => {
  it('« Remettre » rend la caisse supprimée, sans la perdre', () => {
    const autres = Array.from({ length: CAISSES_MAX }, (_, i) => ({ id: i + 2, nom: `C${i + 2}`, inventaire: { arbre: 1 }, materiel: DONNEES_DEFAUT.materiel, avant: null, materielAvant: null, plusAvant: [] }))
    useMagasin.setState({ idCaisse: 1, nomCaisse: 'Salon', inventaire: { 'courbe-grande': 12 }, autresCaisses: autres })
    m().supprimerCaisse()
    m().remettreCaisse()
    expect(m().nomCaisse).toBe('Salon')
    expect(m().inventaire).toEqual({ 'courbe-grande': 12 })
    expect(toutes(m() as Caisses)).toHaveLength(CAISSES_MAX + 1)
  })
})

describe('l’atelier ouvert sur une copie encore intacte', () => {
  it('ne change pas de circuit quand une autre fenêtre écrit', () => {
    m().poser(rails('GGLL'))
    m().nommerBrouillon('Mon perso')
    m().ouvrirAtelier(circuit('GGGGLGGGGL', 'Le stade'))
    const ici = m()
    const perso = ici.brouillonAvant!
    // L'autre fenêtre, ouverte sur un lien, a rendu sa place au circuit personnel.
    const apres = { ...ici, ...suivre({ ...DONNEES_DEFAUT, brouillon: perso, brouillonAvant: null, cotesRevues: true }, ici) }
    expect(apres.brouillon).toEqual(ici.brouillon)
    expect(apres.brouillonAvant?.nom).toBe('Mon perso')
  })
})

describe('un circuit neuf vidé puis repris par « Annuler »', () => {
  it('reste neuf : il ne reprend pas les décors de l’ancien (issue 725)', () => {
    m().ouvrirAtelier(circuit('GG', 'Rond'))
    m().retirer()
    m().retirer()
    m().poser(rails('L'))
    expect(m().brouillon?.neuf).toBe(true)
    m().retirer()
    m().rejouerGeste('annuler')
    expect(m().brouillon?.elements).toHaveLength(1)
    expect(m().brouillon?.neuf).toBe(true)
  })
})

describe('le nom d’une copie (issue 153)', () => {
  it('garde le nombre que la famille a écrit', () => {
    m().ouvrirAtelier(circuit('GGGG', 'Le pont (2024)'))
    expect(m().brouillon?.nom).toBe('Le pont (2024) (2)')
  })
})
