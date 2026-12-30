import { describe, expect, it } from 'vitest'
import { cotesDepuisMesures, erreursMesures, mesuresDepuisCotes } from '../../src/domaine/calibrage'
import { COTES_BRIO, COTES_DEFAUT } from '../../src/domaine/pieces'
import { PALETTE } from '../../src/domaine/atelier'
import { MAX_PIECES } from '../../src/domaine/partage'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'

describe('calibrage', () => {
  it('déduit le rayon du diamètre du cercle', () => {
    const c = cotesDepuisMesures({ droiteLongue: 200, droiteCourte: 100, diametreCercle: 440 })
    expect(c).toMatchObject({ droiteLongue: 200, droiteCourte: 100, rayon: 200, rampe: 200 })
  })
  it('retrouve les mesures à partir des cotes', () => {
    expect(cotesDepuisMesures(mesuresDepuisCotes(COTES_DEFAUT))).toEqual(COTES_DEFAUT)
  })
  it('refuse les mesures invraisemblables', () => {
    const bon = { droiteLongue: 216, droiteCourte: 144, diametreCercle: 404 }
    expect(cotesDepuisMesures({ ...bon, droiteLongue: 0 })).toBeNull()
    expect(cotesDepuisMesures({ ...bon, droiteCourte: -5 })).toBeNull()
    expect(cotesDepuisMesures({ ...bon, diametreCercle: Number.NaN })).toBeNull()
    expect(cotesDepuisMesures({ ...bon, droiteCourte: 300 })).toBeNull()
    expect(cotesDepuisMesures({ ...bon, diametreCercle: Infinity })).toBeNull()
  })
})

describe('message de mesure fausse', () => {
  const bon = { droiteLongue: 216, droiteCourte: 144, diametreCercle: 404 }
  it('désigne le champ fautif', () => {
    expect(erreursMesures(bon)).toEqual([])
    expect(erreursMesures({ ...bon, droiteLongue: Number.NaN })[0]?.champ).toBe('droiteLongue')
    expect(erreursMesures({ ...bon, droiteCourte: 300 })[0]?.texte).toContain('plus petite')
    expect(erreursMesures({ ...bon, diametreCercle: 50 })[0]?.champ).toBe('diametreCercle')
  })
  it('refuse exactement ce que le calcul des cotes refuse', () => {
    for (const m of [bon, { ...bon, droiteLongue: 0 }, { ...bon, droiteCourte: -5 }, { ...bon, diametreCercle: 190 }, { ...bon, diametreCercle: 2000 }]) {
      expect(erreursMesures(m).length === 0, JSON.stringify(m)).toBe(cotesDepuisMesures(m) !== null)
    }
  })
})

describe('données enregistrées', () => {
  it('repart des valeurs par défaut quand tout est abîmé', () => {
    for (const brut of [null, undefined, 'x', 3, [], { inventaire: 'oups', cotes: { rayon: -1 }, favoris: 4, espace: [] }]) {
      expect(assainir(brut)).toEqual(DONNEES_DEFAUT)
    }
  })
  it('garde ce qui est sain et écarte le reste', () => {
    const d = assainir({
      inventaire: { 'courbe-grande': 8.7, rampe: -2, pilier: 'deux', 'droite-longue': 1e9 },
      cotes: { ...COTES_DEFAUT, rayon: 190 },
      favoris: [
        { circuit: { id: 'a', nom: 'Bon', elements: [{ piece: 'courbe-grande', sens: 1 }, { piece: 'droite-longue', sens: 7 }] }, ajoute: 5 },
        { circuit: { id: 'b', nom: 'Cassé', elements: [{ sens: 1 }] } },
        'n’importe quoi',
      ],
      espace: { largeur: 2000, profondeur: 1500 },
    })
    expect(d.inventaire).toEqual({ 'courbe-grande': 8, 'droite-longue': 999 })
    expect(d.cotes.rayon).toBe(190)
    expect(d.favoris).toHaveLength(1)
    expect(d.favoris[0]?.circuit.elements).toEqual([{ piece: 'courbe-grande', sens: 1 }, { piece: 'droite-longue' }])
    expect(d.piece).toEqual({ largeur: 2000, profondeur: 1500, meubles: [] })
  })
})

describe('les cotes de départ ont changé le 27/12/2026', () => {
  it('une caisse jamais mesurée, gardée avec les anciennes cotes de départ, passe aux cotes Lillabo', () => {
    expect(assainir({ cotes: { ...COTES_BRIO } }).cotes).toEqual(COTES_DEFAUT)
  })

  it('des rails mesurés aux cotes Brio depuis ce jour-là les gardent, rechargement après rechargement', () => {
    const premier = assainir({ cotes: { ...COTES_BRIO } })
    const mesure = { ...premier, cotes: { ...COTES_BRIO } }
    expect(assainir(mesure).cotes).toEqual(COTES_BRIO)
    expect(assainir(assainir(mesure)).cotes).toEqual(COTES_BRIO)
  })

  it('des rails mesurés par le parent restent tels quels', () => {
    const mesurees = { ...COTES_BRIO, droiteLongue: 214 }
    expect(assainir({ cotes: mesurees }).cotes).toEqual(mesurees)
  })
})

describe('le matériel roulant dans la sauvegarde', () => {
  it('une sauvegarde d’avant « Mes trains » se relit en entier, avec aucun véhicule compté', () => {
    const d = assainir({ inventaire: { 'courbe-grande': 8 }, cotes: COTES_DEFAUT, favoris: [] })
    expect(d.inventaire).toEqual({ 'courbe-grande': 8 })
    expect(d.materiel).toEqual({ locomotive: 0, wagon: 0, voiture: 0 })
  })
  it('garde les véhicules comptés, et écarte ce qui est abîmé sans toucher au reste', () => {
    expect(assainir({ materiel: { locomotive: 1, wagon: 2, voiture: 4 } }).materiel).toEqual({ locomotive: 1, wagon: 2, voiture: 4 })
    const d = assainir({ inventaire: { rampe: 2 }, materiel: { locomotive: -1, wagon: 'deux', voiture: 2.6, avion: 3 } })
    expect(d.materiel).toEqual({ locomotive: 0, wagon: 0, voiture: 2 })
    expect(d.inventaire).toEqual({ rampe: 2 })
    expect(assainir({ materiel: 'un train' }).materiel).toEqual({ locomotive: 0, wagon: 0, voiture: 0 })
  })
})

describe('brouillon de l’atelier', () => {
  it('n’existe pas tant qu’on n’a rien construit', () => {
    expect(assainir({}).brouillon).toBeNull()
    expect(assainir({}).atelier).toBe(false)
    for (const brut of ['x', 3, [], { elements: 'oups' }, null]) expect(assainir({ brouillon: brut }).brouillon).toBeNull()
  })
  it('revient tel qu’il a été rangé', () => {
    const brouillon = { elements: [{ piece: 'droite-longue' }, { piece: 'courbe-grande', sens: -1 }, { piece: 'rampe', sens: 1 }], nom: 'Le circuit de Nora' }
    const d = assainir({ brouillon, atelier: true })
    expect(d.brouillon).toEqual(brouillon)
    expect(d.atelier).toBe(true)
  })
  it('écarte une pièce inconnue, un décor ou un sens absurde', () => {
    const d = assainir({
      brouillon: {
        elements: [
          { piece: 'droite-longue', sens: 7 },
          { piece: 'fusee', sens: 1 },
          { piece: 'tunnel' },
          { piece: 'pilier' },
          { piece: 'courbe-grande', sens: 3 },
          { piece: 'courbe-petite' },
          { piece: 'rampe', sens: '1' },
          'n’importe quoi',
          null,
          { piece: 'courbe-petite', sens: -1 },
        ],
        nom: 12,
      },
      atelier: 'oui',
    })
    expect(d.brouillon).toEqual({ elements: [{ piece: 'droite-longue' }, { piece: 'courbe-petite', sens: -1 }], nom: '' })
    expect(d.atelier).toBe(false)
  })
  it('borne le nombre de pièces et la longueur du nom', () => {
    const d = assainir({ brouillon: { elements: Array(1000).fill({ piece: 'droite-courte' }), nom: 'x'.repeat(500) } })
    expect(d.brouillon?.elements).toHaveLength(MAX_PIECES)
    expect(d.brouillon?.nom).toHaveLength(40)
  })
  it('rend des pièces à soi : rien n’est partagé avec la palette', () => {
    const d = assainir({ brouillon: { elements: [{ piece: 'courbe-grande', sens: 1 }, { piece: 'droite-longue' }], nom: '' } })
    for (const e of d.brouillon!.elements) expect(PALETTE.some((p) => p.element === e)).toBe(false)
  })
  it('ne coupe jamais un émoji en deux dans le nom', () => {
    const d = assainir({ brouillon: { elements: [], nom: `${'a'.repeat(39)}🚂🚂` } })
    expect(d.brouillon!.nom).toBe('a'.repeat(39) + '🚂')
    expect(/\p{Surrogate}/u.test(d.brouillon!.nom)).toBe(false)
  })
  it('garde le circuit mis de côté, et le circuit d’origine d’une retouche', () => {
    const d = assainir({
      brouillon: { elements: [{ piece: 'droite-longue' }], nom: 'Rond', origine: 'GGGGGGGG' },
      brouillonAvant: { elements: [{ piece: 'droite-courte' }, { piece: 'fusee' }], nom: 'Avant' },
    })
    expect(d.brouillon).toEqual({ elements: [{ piece: 'droite-longue' }], nom: 'Rond', origine: 'GGGGGGGG' })
    expect(d.brouillonAvant).toEqual({ elements: [{ piece: 'droite-courte' }], nom: 'Avant' })
    expect(assainir({ brouillon: { elements: [], nom: '', origine: 'GG<script>' } }).brouillon).toEqual({ elements: [], nom: '' })
    expect(assainir({}).brouillonAvant).toBeNull()
  })
})

import { consigne, consigneAppui } from '../../src/domaine/montage'
import { couperNom, depuisFragment, encoder, versFragment } from '../../src/domaine/partage'
import { catalogue, indexer } from '../../src/domaine/pieces'
import type { Circuit } from '../../src/domaine/circuit'

const pont: Circuit = {
  id: 'x',
  nom: 'Le pont d’Élise & Tom',
  elements: [
    { piece: 'rampe', sens: 1 }, { piece: 'droite-longue' }, { piece: 'rampe', sens: -1 },
    { piece: 'courbe-grande', sens: -1 }, { piece: 'courbe-petite', sens: 1 }, { piece: 'droite-courte' },
  ],
}

describe('partage', () => {
  it('retrouve le circuit et son nom à partir du lien', () => {
    expect(encoder(pont)).toBe('MLNDgC')
    const lu = depuisFragment(versFragment(pont))
    expect(lu?.elements).toEqual(pont.elements)
    expect(lu?.nom).toBe(pont.nom)
  })
  it('refuse un lien qui ne décrit pas un circuit', () => {
    for (const f of ['', '#', '#circuit=', '#circuit=GGZ', '#autre=GG', `#circuit=${'G'.repeat(601)}`]) {
      expect(depuisFragment(f), f).toBeNull()
    }
  })
  it('donne un nom par défaut et borne sa longueur', () => {
    expect(depuisFragment('#circuit=GG')?.nom).toBe('Circuit partagé')
    expect(depuisFragment(`#circuit=GG&nom=${'a'.repeat(200)}`)?.nom).toHaveLength(60)
  })
})

describe('guide de montage', () => {
  const cat = indexer(catalogue(COTES_DEFAUT))
  it('décrit chaque pièce à poser', () => {
    expect(consigne(pont, cat, 0)).toContain('monte')
    expect(consigneAppui(pont, cat, 1)).toContain('pilier')
    expect(consigne(pont, cat, 2)).toContain('descend')
    expect(consigne(pont, cat, 3)).toContain('droite')
    expect(consigne(pont, cat, 4)).toContain('gauche')
    expect(consigne(pont, cat, 5)).toContain('tout droit')
    expect(consigne(pont, cat, 99)).toBe('')
  })
})

describe('noms hostiles', () => {
  it('un nom coupé au milieu d’un émoji ne casse ni le lien ni la page', () => {
    const nom = encodeURIComponent('a' + '😀'.repeat(30))
    const c = depuisFragment(`#circuit=GGGGGGGG&nom=${nom}`)
    expect(c).not.toBeNull()
    expect(() => versFragment(c!)).not.toThrow()
    expect([...c!.nom].length).toBeLessThanOrEqual(60)
  })
  it('les favoris relus sont bornés, uniques et non vides', () => {
    const el = { piece: 'courbe-grande', sens: 1 }
    const f = (id: string, n: number) => ({ circuit: { id, nom: 'x' + '😀'.repeat(40), elements: Array(n).fill(el) }, ajoute: 1 })
    const d = assainir({ favoris: [f('a', 8), f('a', 8), f('b', 0), f('c', 5000)] })
    expect(d.favoris.map((x) => x.circuit.id)).toEqual(['a'])
    expect(() => encodeURIComponent(d.favoris[0]!.circuit.nom)).not.toThrow()
  })
})

describe('nom coupé à la saisie', () => {
  it('garde les espaces en cours de frappe, et les caractères entiers', () => {
    expect(couperNom('Le tour ', 40)).toBe('Le tour ')
    expect(couperNom(`${'a'.repeat(39)}🚂 du dimanche`, 40)).toBe('a'.repeat(39) + '🚂')
    expect(couperNom('ab\ud83d', 40)).toBe('ab')
  })
})
