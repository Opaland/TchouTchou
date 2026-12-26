import { beforeEach, describe, expect, it } from 'vitest'
import { creerAlea, entier } from '../../src/domaine/alea'
import { echantillonner, emprise, type Catalogue, type Circuit, type Element } from '../../src/domaine/circuit'
import { MAX_PIECES } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer, inventaireDepuisCoffrets, totalVoie, type Inventaire } from '../../src/domaine/pieces'
import { difficulte, proposer, retenir, signature, squelette, type Memoire, type Proposition } from '../../src/domaine/solveur'
import { seCroise, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'
import { useMagasin } from '../../src/etat/magasin'

const cat = indexer(catalogue(COTES_DEFAUT))
const opt = { tol: TOLERANCE_DEFAUT, largeur: 40 }
const CAISSE_500 = inventaireDepuisCoffrets({ 'lillabo-50': 10 })

/** Appuie `fois` fois sur « D'autres idées », avec la règle de mémoire du magasin : ce qui a été montré est écarté. */
function appuis(inv: Inventaire, fois: number, c: Catalogue = cat, espace?: { largeur: number; profondeur: number }): Proposition[][] {
  const lots: Proposition[][] = []
  let memoire: Memoire = { dejaVus: [], recentes: [] }
  for (let graine = 1; graine <= fois; graine++) {
    const lot = proposer(inv, c, { graine, essais: 2500, nombre: 6, largeur: 40, ...memoire, espace })
    lots.push(lot)
    memoire = retenir(memoire, lot)
  }
  return lots
}

/** Même suite de virages et même encombrement à une droite près : le même dessin. */
function memeDessin(a: Proposition, b: Proposition): boolean {
  if (squelette(a.circuit) !== squelette(b.circuit)) return false
  const cotes = (p: Proposition) => [Math.min(p.emprise.largeur, p.emprise.profondeur), Math.max(p.emprise.largeur, p.emprise.profondeur)]
  const [a0, a1] = cotes(a)
  const [b0, b1] = cotes(b)
  return Math.abs(a0! - b0!) + Math.abs(a1! - b1!) < 150
}

describe('variété avec une caisse de 500 rails', () => {
  const lots = appuis(CAISSE_500, 10)
  const tout = lots.flat()
  const voie = totalVoie(CAISSE_500, cat)

  it('dix appuis sur « D’autres idées » donnent au moins 50 circuits tous différents', () => {
    expect(voie).toBe(480)
    expect(tout.length).toBe(60)
    expect(tout.some((p) => p.dejaVue)).toBe(false)
    expect(new Set(tout.map((p) => signature(p.circuit))).size).toBe(tout.length)
    const sosies: string[] = []
    for (let i = 0; i < tout.length; i++) {
      for (let j = i + 1; j < tout.length; j++) if (memeDessin(tout[i]!, tout[j]!)) sosies.push(`${tout[i]!.etiquette} / ${tout[j]!.etiquette}`)
    }
    expect(sosies).toEqual([])
  })

  it('aucun lot ne montre deux fois la même famille ni le même nom', () => {
    for (const lot of lots) {
      expect(new Set(lot.map((p) => p.famille)).size, lot.map((p) => p.famille).join()).toBe(lot.length)
      expect(new Set(lot.map((p) => p.etiquette)).size).toBe(lot.length)
      // Les chaînes de huit se ressemblent : une seule par lot.
      expect(lot.filter((p) => /huit|chenille/.test(p.famille)).length).toBeLessThanOrEqual(1)
    }
  })

  it('propose bien plus que des ronds : au moins douze familles de formes nommées', () => {
    const familles = new Set(tout.map((p) => p.famille))
    expect(familles.size).toBeGreaterThanOrEqual(12)
    for (const attendue of ['stade', 'rectangle', 'croix', 'zigzag', 'escargot', 'millepattes', 'trefle', 'huit']) {
      expect([...familles], attendue).toContain(attendue)
    }
    // Avec trois coffrets, d'autres formes ont leur tour.
    const moyens = new Set(appuis(inventaireDepuisCoffrets({ 'lillabo-50': 3 }), 10).flat().map((p) => p.famille))
    for (const attendue of ['l', 'haricot', 'boucle', 'etoile', 'escalier']) expect([...moyens], attendue).toContain(attendue)
    expect(tout.every((p) => !/surprise n°|^La surprise n/.test(p.etiquette))).toBe(true)
  })

  it('emploie la caisse : un grand circuit, un moyen et un petit facile dans chaque lot', () => {
    for (const lot of lots) {
      const rails = lot.map((p) => p.rails)
      expect(Math.max(...rails), rails.join()).toBeGreaterThan(voie / 2)
      expect(rails.some((n) => n >= voie * 0.18 && n <= voie * 0.36), rails.join()).toBe(true)
      expect(lot.some((p) => p.difficulte === 1 && p.rails <= 16), rails.join()).toBe(true)
    }
    // Thomas veut les trois quarts de ses rails dans un circuit : au moins un lot le lui offre.
    expect(Math.max(...tout.map((p) => p.rails))).toBeGreaterThanOrEqual(voie * 0.7)
    for (const p of tout) {
      expect(p.rails).toBe(p.circuit.elements.length)
      expect(p.rails).toBeLessThanOrEqual(MAX_PIECES)
    }
  })

  it('garde une difficulté honnête : un circuit de 260 rails est « pour les grands »', () => {
    for (const p of tout) {
      expect(p.difficulte).toBe(difficulte(p.circuit))
      if (p.rails > 28 || p.avecPont) expect(p.difficulte).toBe(3)
    }
  })

  it('fait enjamber une voie par un pont dans chaque lot', () => {
    for (const lot of lots) {
      expect(lot.some((p) => p.avecPont && seCroise(p.circuit, cat, 40, true)), lot.map((p) => p.etiquette).join()).toBe(true)
    }
  })

  it('rend les mêmes circuits pour la même graine et les mêmes options', () => {
    const dejaVus = lots[0]!.map((p) => p.circuit.id)
    const o = { graine: 2, essais: 2500, nombre: 6, largeur: 40, dejaVus, recentes: lots[0]!.map((p) => p.famille) }
    expect(proposer(CAISSE_500, cat, o)).toEqual(proposer(CAISSE_500, cat, o))
    expect(proposer(CAISSE_500, cat, o).map((p) => p.circuit.id)).toEqual(lots[1]!.map((p) => p.circuit.id))
  })

  it('répond en moins d’une seconde une fois lancé', () => {
    const dejaVus = lots.slice(0, 9).flat().map((p) => p.circuit.id)
    // Le meilleur de trois essais : une machine occupée ne fait pas échouer la mesure.
    const durees = [10, 11, 12].map((graine) => {
      const debut = performance.now()
      proposer(CAISSE_500, cat, { graine, essais: 2500, nombre: 6, largeur: 40, dejaVus })
      return performance.now() - debut
    })
    expect(Math.min(...durees)).toBeLessThan(1000)
  })

  it('remplit la place libre quand elle est indiquée', () => {
    const espace = { largeur: 2500, profondeur: 1800 }
    const serres = appuis(CAISSE_500, 3, cat, espace)
    for (const lot of serres) {
      expect(lot.length).toBe(6)
      for (const p of lot) {
        expect(Math.max(p.emprise.largeur, p.emprise.profondeur)).toBeLessThanOrEqual(2500)
        expect(Math.min(p.emprise.largeur, p.emprise.profondeur)).toBeLessThanOrEqual(1800)
      }
      // 4,5 m² : de quoi poser une bonne centaine de rails, pas seulement un ovale.
      expect(Math.max(...lot.map((p) => p.rails))).toBeGreaterThanOrEqual(100)
    }
  })
})

describe('tout ce qui sort est montable', () => {
  const caisses: Record<string, Inventaire> = {
    'coffret de 20': inventaireDepuisCoffrets({ 'lillabo-20': 1 }),
    'coffret de 50': inventaireDepuisCoffrets({ 'lillabo-50': 1 }),
    'trois coffrets de 50': inventaireDepuisCoffrets({ 'lillabo-50': 3 }),
    '500 rails': CAISSE_500,
    'sans droites': { 'courbe-grande': 24, 'courbe-petite': 12, rampe: 2, pilier: 2 },
    'sans petites courbes': { 'courbe-grande': 40, 'droite-longue': 20, 'droite-courte': 20, rampe: 4, pilier: 6 },
    'une seule rampe': { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 1, pilier: 2 },
  }
  const mesures = [
    COTES_DEFAUT,
    { ...COTES_DEFAUT, rayon: 200 },
    { ...COTES_DEFAUT, rayon: 202 },
    { ...COTES_DEFAUT, rayon: 216 },
    { ...COTES_DEFAUT, droiteLongue: 200, droiteCourte: 100, rayon: 200, rampe: 200 },
  ]
  for (const [nom, inv] of Object.entries(caisses)) {
    it(`${nom} : chaque proposition passe la validation, quelles que soient les mesures`, () => {
      for (const cotes of mesures) {
        const c = indexer(catalogue(cotes))
        const lots = appuis(inv, 3, c)
        expect(lots[0]!.length, `${nom} rayon ${cotes.rayon}`).toBeGreaterThanOrEqual(3)
        for (const p of lots.flat()) {
          expect(valider(p.circuit, c, inv, opt).problemes, `${nom} rayon ${cotes.rayon} ${p.etiquette} ${p.circuit.id}`).toEqual([])
        }
        if (nom === 'une seule rampe') expect(lots.flat().some((p) => p.avecPont)).toBe(false)
      }
    }, 20_000)
  }

  it('les petites caisses gardent leurs six propositions par lot', () => {
    for (const coffret of ['lillabo-20', 'lillabo-45', 'lillabo-50']) {
      for (const lot of appuis(inventaireDepuisCoffrets({ [coffret]: 1 }), 3)) expect(lot.length, coffret).toBe(6)
    }
  })

  it('quand tout a été vu, le lot reste plein et le dit', () => {
    const lots = appuis(inventaireDepuisCoffrets({ 'lillabo-20': 1 }), 2)
    expect(lots[1]!.length).toBe(6)
    expect(new Set(lots[1]!.map((p) => signature(p.circuit))).size).toBe(6)
    expect(lots[1]!.every((p) => p.dejaVue)).toBe(true)
    expect(lots[0]!.some((p) => p.dejaVue)).toBe(false)
  })

  it('le premier lot garde le petit tour et le huit', () => {
    const noms = appuis(inventaireDepuisCoffrets({ 'lillabo-50': 1 }), 1)[0]!.map((p) => p.etiquette)
    expect(noms).toContain('Le petit tour')
    expect(noms).toContain('Le huit')
  })
})

describe('chevauchement des voies', () => {
  /** L'ancien calcul, point contre point : la référence. */
  function reference(c: Circuit, largeur: number, aPlat: boolean): boolean {
    const pts = echantillonner(c, cat, largeur * 0.6)
    const n = c.elements.length
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i]!
        const b = pts[j]!
        const d = Math.abs(a.element - b.element)
        if (d <= 1 || d >= n - 1) continue
        if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < largeur * largeur && (aPlat || Math.abs(a.z - b.z) < 50)) return true
      }
    }
    return false
  }

  it('la grille donne les mêmes réponses que le calcul point contre point', () => {
    const alea = creerAlea(42)
    const pieces: Element[] = [
      { piece: 'courbe-grande', sens: 1 }, { piece: 'courbe-grande', sens: -1 }, { piece: 'courbe-petite', sens: 1 }, { piece: 'courbe-petite', sens: -1 },
      { piece: 'droite-longue' }, { piece: 'droite-courte' }, { piece: 'rampe', sens: 1 }, { piece: 'rampe', sens: -1 },
    ]
    let croises = 0
    let libres = 0
    for (let essai = 0; essai < 400; essai++) {
      // Beaucoup de virages à gauche : la voie revient souvent sur elle-même.
      const elements = Array.from({ length: entier(alea, 3, 12 + (essai % 60)) }, () => pieces[entier(alea, 0, pieces.length + 3)] ?? pieces[0]!)
      const c: Circuit = { id: '', nom: '', elements }
      for (const aPlat of [false, true]) {
        const attendu = reference(c, 40, aPlat)
        expect(seCroise(c, cat, 40, aPlat), JSON.stringify(elements)).toBe(attendu)
        if (attendu) croises++
        else libres++
      }
    }
    expect(croises).toBeGreaterThan(50)
    expect(libres).toBeGreaterThan(50)
    for (const p of appuis(CAISSE_500, 2).flat()) {
      expect(seCroise(p.circuit, cat, 40, true)).toBe(reference(p.circuit, 40, true))
      expect(seCroise(p.circuit, cat, 40)).toBe(false)
    }
  })
})

describe('mémoire des circuits montrés', () => {
  const lot = (graine: number) => proposer(inventaireDepuisCoffrets({ 'lillabo-50': 1 }), cat, { graine, essais: 300, nombre: 3, largeur: 40 })
  beforeEach(() => useMagasin.setState({ dejaVus: [], recentes: [], faits: [], propositions: null }))

  it('retient ce qui a été montré, lot après lot', () => {
    const [a, b] = [lot(1), lot(2)]
    useMagasin.getState().definirPropositions(a, 1)
    useMagasin.getState().definirPropositions(null, 2)
    expect(useMagasin.getState().dejaVus).toEqual(a.map((p) => p.circuit.id))
    useMagasin.getState().definirPropositions(b, 2)
    // Ce qui est montré une seconde fois passe en fin de liste, sans doublon.
    const deB = b.map((p) => p.circuit.id)
    expect(useMagasin.getState().dejaVus).toEqual([...a.map((p) => p.circuit.id).filter((cle) => !deB.includes(cle)), ...deB])
    expect(useMagasin.getState().recentes).toEqual([...a, ...b].map((p) => p.famille))
  })

  it('repart de zéro quand la caisse, les mesures ou la place changent', () => {
    const remplir = () => useMagasin.getState().definirPropositions(lot(1), 1)
    const actions: Array<() => void> = [
      () => useMagasin.getState().regler('droite-longue', 3),
      () => useMagasin.getState().ajouter({ 'courbe-grande': 8 }),
      () => useMagasin.getState().viderInventaire(),
      () => useMagasin.getState().annuler(),
      () => useMagasin.getState().definirCotes({ ...COTES_DEFAUT, rayon: 200 }),
      () => useMagasin.getState().definirEspace({ largeur: 2000, profondeur: 2000 }),
    ]
    for (const action of actions) {
      remplir()
      expect(useMagasin.getState().dejaVus.length).toBe(3)
      action()
      expect(useMagasin.getState().dejaVus).toEqual([])
      expect(useMagasin.getState().recentes).toEqual([])
    }
  })

  it('n’oublie rien quand le solveur ressort un circuit déjà vu', () => {
    const a = lot(1)
    useMagasin.getState().definirPropositions(a, 1)
    const revu = lot(2).map((p, i) => (i === 0 ? { ...p, dejaVue: true } : p))
    useMagasin.getState().definirPropositions(revu, 2)
    const { dejaVus } = useMagasin.getState()
    for (const p of a) expect(dejaVus).toContain(p.circuit.id)
    expect(dejaVus.slice(-3)).toEqual(revu.map((p) => p.circuit.id))
    expect(new Set(dejaVus).size).toBe(dejaVus.length)
  })
})

describe('encombrement', () => {
  it('un stade proposé est dessiné d’aplomb : son petit côté vaut un demi-tour de large', () => {
    const stades = appuis(CAISSE_500, 10).flat().filter((p) => p.famille === 'stade')
    expect(stades.length).toBeGreaterThan(0)
    for (const p of stades) {
      const e = emprise(p.circuit, cat, 40)
      // Penché, il déborderait : 2 rayons de 182 mm et une largeur de voie, pas plus.
      expect(Math.min(e.largeur, e.profondeur)).toBeCloseTo(2 * 182 + 40, 0)
      expect(p.emprise).toEqual(e)
    }
  })
})
