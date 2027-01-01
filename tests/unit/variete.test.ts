import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CAISSE_20, CAISSE_45, CAISSE_50, CAISSE_500, caisses50 } from './caisses'
import { creerAlea, entier } from '../../src/domaine/alea'
import { echantillonner, emprise, type Catalogue, type Circuit, type Element } from '../../src/domaine/circuit'
import * as formes from '../../src/domaine/formes'
import { MAX_PIECES } from '../../src/domaine/partage'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, inventaireDepuisCoffrets, totalVoie, type Inventaire } from '../../src/domaine/pieces'
import { difficulte, ECART_JUMEAUX, proposer, retenir, signature, squelette, calculsDeSquelette, tailleDuCache, type Memoire, type Proposition } from '../../src/domaine/solveur'
import * as validation from '../../src/domaine/validation'
import { seCroise, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'
import { useMagasin } from '../../src/etat/magasin'

// Jusqu'à 4 s de calcul pour un test seul, mais plus de 90 s quand quatorze programmes se disputent le même cœur
// (les 20 s et 60 s d'avant tombaient alors). Ce délai ne ralentit rien ; il arrête encore un calcul sans fin.
vi.setConfig({ testTimeout: 300_000 })

const cat = indexer(catalogue(COTES_DEFAUT))
const opt = { tol: TOLERANCE_DEFAUT, largeur: 40 }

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
  return Math.abs(a0! - b0!) + Math.abs(a1! - b1!) < ECART_JUMEAUX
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
    const moyens = new Set(appuis(caisses50(3), 10).flat().map((p) => p.famille))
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

  it('ne tire pas plus de deux cents circuits au hasard pour une grande caisse, et ne valide que ce qu’il retient', () => {
    const tirer = vi.spyOn(formes, 'engendrer')
    const juger = vi.spyOn(validation, 'valider')
    try {
      const lot = proposer(CAISSE_500, cat, { graine: 3, essais: 2500, nombre: 6, largeur: 40 })
      expect(lot.length).toBe(6)
      expect(tirer).toHaveBeenCalledTimes(1)
      expect(tirer.mock.calls[0]![2]).toBe(200)
      // Des centaines de candidats, mais la validation n'est demandée que pour ceux qu'on s'apprête à montrer.
      expect(tirer.mock.results[0]!.value.length).toBeGreaterThan(300)
      expect(juger.mock.calls.length).toBeLessThan(40)
      // Une petite caisse vit du hasard : elle garde ses mille deux cents tirages.
      tirer.mockClear()
      proposer(CAISSE_50, cat, { graine: 3, essais: 2500, nombre: 6, largeur: 40 })
      expect(tirer.mock.calls[0]![2]).toBe(1200)
    } finally {
      tirer.mockRestore()
      juger.mockRestore()
    }
  })

  it('le chevauchement se calcule en travail proportionnel à la longueur de la voie', () => {
    // Un long couloir de droites : huit fois plus de rails ne doivent pas coûter soixante-quatre fois plus.
    // On compte les comparaisons de points au lieu de chronométrer : une machine chargée n'y change rien.
    const couloir = (n: number): Circuit => {
      const cote = Array<Element>(n).fill({ piece: 'droite-longue' })
      const demi = Array<Element>(4).fill({ piece: 'courbe-grande', sens: 1 })
      return { id: '', nom: '', elements: [...cote, ...demi, ...cote, ...demi] }
    }
    const travail = (c: Circuit) => {
      const mesure = { comparaisons: 0 }
      expect(seCroise(c, cat, 40, false, mesure)).toBe(false)
      return mesure.comparaisons
    }
    const [petit, grand] = [travail(couloir(300)), travail(couloir(2400))]
    expect(petit).toBeGreaterThan(0)
    // Huit fois plus de rails : huit fois plus de comparaisons, à peu de chose près. Tout comparer à tout en ferait soixante-quatre.
    expect(grand / petit).toBeGreaterThan(6)
    expect(grand / petit).toBeLessThan(10)
    // Et chaque point n'est comparé qu'à ses voisins de grille : une poignée, pas des centaines.
    expect(grand / echantillonner(couloir(2400), cat, 40 * 0.6).length).toBeLessThan(12)
  })

  it('ne recalcule pas le squelette des circuits déjà montrés d’un appui au suivant', () => {
    // Des circuits déjà montrés longs et tordus : leur squelette coûte cher la première fois, rien ensuite.
    const alea = creerAlea(5)
    const dejaVus = Array.from({ length: 150 }, () => Array.from({ length: 300 }, () => 'GDgdLC'[entier(alea, 0, 5)]).join(''))
    const inv = { 'courbe-grande': 8 }
    const appui = () => proposer(inv, cat, { graine: 1, essais: 10, nombre: 6, largeur: 40, dejaVus })
    // Compté et non chronométré : sur une machine lente, quelques millisecondes de bruit faisaient mentir la durée.
    const avant = calculsDeSquelette()
    appui()
    const premier = calculsDeSquelette()
    expect(premier - avant).toBeGreaterThanOrEqual(150)
    appui()
    appui()
    expect(calculsDeSquelette()).toBe(premier)
    expect(tailleDuCache()).toBeGreaterThanOrEqual(150)
  })

  it('le cache des squelettes ne grossit pas sans fin', () => {
    for (let lot = 0; lot < 6; lot++) {
      // Mille circuits jamais vus à chaque appui : le numéro s'écrit en droites longues et courtes.
      const dejaVus = Array.from({ length: 1000 }, (_, i) => `GGGGGGGG${'g'.repeat(lot + 1)}${(i + 1024).toString(2).replace(/0/g, 'L').replace(/1/g, 'C')}`)
      proposer({ 'courbe-grande': 8 }, cat, { graine: 1, essais: 10, nombre: 6, largeur: 40, dejaVus })
      expect(tailleDuCache()).toBeLessThanOrEqual(4800)
    }
    expect(tailleDuCache()).toBeGreaterThan(0)
  })

  it('répond en moins d’une seconde une fois lancé', () => {
    const dejaVus = lots.slice(0, 9).flat().map((p) => p.circuit.id)
    // Le temps de calcul, pas celui de la montre : sur une machine occupée, la montre compte aussi l'attente des autres.
    const durees = [10, 11, 12].map((graine) => {
      const debut = process.cpuUsage()
      proposer(CAISSE_500, cat, { graine, essais: 2500, nombre: 6, largeur: 40, dejaVus })
      const { user, system } = process.cpuUsage(debut)
      return (user + system) / 1000
    })
    expect(Math.min(...durees)).toBeLessThan(1000)
  })

  it('dessine pour la place libre : avec des rails Brio, plus de cent rails dans 4,5 m²', () => {
    // Avec les cotes Lillabo, un grand circuit y entre aussi par hasard ; ici, il faut l'avoir dessiné pour la place.
    for (const lot of appuis(CAISSE_500, 3, indexer(catalogue(COTES_BRIO)), { largeur: 2500, profondeur: 1800 })) {
      expect(Math.max(...lot.map((p) => p.rails))).toBeGreaterThanOrEqual(100)
    }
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
      // 4,5 m² : de quoi poser plus de quatre-vingts rails, pas seulement un ovale. (Une centaine avec les
      // cotes Brio : le virage Lillabo, rayon 205 mm contre 182, prend un quart de place en plus.)
      expect(Math.max(...lot.map((p) => p.rails))).toBeGreaterThanOrEqual(80)
    }
  })
})

describe('tout ce qui sort est montable', () => {
  const caisses: Record<string, Inventaire> = {
    'coffret de 20': CAISSE_20,
    'coffret de 50': CAISSE_50,
    'trois coffrets de 50': caisses50(3),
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
    })
  }

  it('les petites caisses gardent leurs six propositions par lot', () => {
    // Les vrais coffrets Ikea, tels que la caisse les reçoit.
    for (const coffret of ['lillabo-20', 'lillabo-45', 'lillabo-50']) {
      for (const lot of appuis(inventaireDepuisCoffrets({ [coffret]: 1 }), 3)) expect(lot.length, coffret).toBe(6)
    }
    for (const [nom, caisse] of Object.entries({ CAISSE_20, CAISSE_45, CAISSE_50 })) {
      for (const lot of appuis(caisse, 3)) expect(lot.length, nom).toBe(6)
    }
  })

  it('quand tout a été vu, le lot reste plein et le dit', () => {
    const lots = appuis(CAISSE_20, 3)
    expect(lots[2]!.length).toBe(6)
    expect(new Set(lots[2]!.map((p) => signature(p.circuit))).size).toBe(6)
    expect(lots[2]!.every((p) => p.dejaVue)).toBe(true)
    expect(lots[0]!.some((p) => p.dejaVue)).toBe(false)
  })

  it('le premier lot ouvre par son grand circuit, puis le plus petit rond, et garde le huit', () => {
    const lot = appuis(CAISSE_50, 1)[0]!
    expect(lot[0]!.rails).toBe(Math.max(...lot.map((p) => p.rails)))
    expect(lot[1]).toMatchObject({ etiquette: 'Le petit tour', famille: 'cercle', rails: 8, difficulte: 1 })
    expect(lot.map((p) => p.etiquette)).toContain('Le huit')
    // Avec 500 rails aussi, le pont du premier lot est un huit qui tient sur un tapis.
    const huit = appuis(CAISSE_500, 1)[0]!.find((p) => p.famille === 'huit')
    expect(huit && Math.max(huit.emprise.largeur, huit.emprise.profondeur)).toBeLessThan(1200)
  })
})

describe('les règles du choix, une par une', () => {
  const TROIS_COFFRETS = caisses50(3)
  const GROUPES: Record<string, string> = { doublehuit: 'huit', triplehuit: 'huit', chenille: 'huit', colimacon: 'escargot', galet: 'stade' }
  const plusNombreux = (lot: Proposition[]) => {
    const groupes = lot.map((p) => GROUPES[p.famille] ?? p.famille)
    return Math.max(...groupes.map((g) => groupes.filter((x) => x === g).length))
  }

  it('le grand circuit emploie les trois quarts de la caisse quand une forme y arrive', () => {
    for (const [inv, voie] of [[CAISSE_45, 28], [CAISSE_50, 48], [TROIS_COFFRETS, 144]] as const) {
      for (const lot of appuis(inv, 4)) expect(lot[0]!.rails, `${voie} rails : ${lot.map((p) => p.rails).join()}`).toBeGreaterThanOrEqual(0.75 * voie)
    }
  })

  it('le coffret de base a son circuit à pont dès le premier lot', () => {
    const [premier] = appuis(CAISSE_20, 1)
    const colline = premier!.filter((p) => p.avecPont)
    // Une seule colline : un second circuit tiré au hasard de la même sorte n'entre qu'en dernier recours.
    expect(colline.map((p) => p.etiquette)).toEqual(['La colline'])
    expect(colline[0]!.rails).toBe(12)
    expect(valider(colline[0]!.circuit, cat, CAISSE_20, opt).problemes).toEqual([])
    expect(premier!.length).toBe(6)
  })

  it('seize petites courbes : le lot est plein, quitte à montrer deux galets', () => {
    const [premier] = appuis({ 'courbe-petite': 16, 'droite-courte': 4 }, 1)
    expect(premier!.length).toBe(6)
    expect(premier!.filter((p) => p.famille === 'galet').length).toBe(2)
  })

  it('d’une graine à l’autre, ce n’est pas la même forme qui ouvre le lot', () => {
    const ouvertures = [1, 2, 3, 4, 5, 6].map((graine) => proposer(CAISSE_500, cat, { graine, essais: 2500, nombre: 6, largeur: 40 })[0]!.famille)
    expect(new Set(ouvertures).size, ouvertures.join()).toBeGreaterThanOrEqual(3)
  })

  it('trois coffrets : chacun des huit premiers lots a un pont qui enjambe une voie', () => {
    for (const [i, lot] of appuis(TROIS_COFFRETS, 8).entries()) {
      expect(lot.some((p) => p.avecPont && seCroise(p.circuit, cat, 40, true)), `lot ${i + 1} : ${lot.map((p) => p.etiquette).join()}`).toBe(true)
    }
  })

  it('coffret de 45 : jamais trois circuits de la même forme tant qu’un circuit déjà vu d’une autre forme peut revenir', () => {
    const lots = appuis(CAISSE_45, 8)
    for (const [i, lot] of lots.entries()) expect(plusNombreux(lot), `lot ${i + 1} : ${lot.map((p) => p.etiquette).join()}`).toBeLessThanOrEqual(2)
    expect(lots.some((lot) => lot.some((p) => p.dejaVue))).toBe(true)
  })

  it('quand le tour est fait, tous les circuits reviennent à tour de rôle, les plus anciens d’abord', () => {
    const lots = appuis(CAISSE_20, 10)
    const debut = new Set(lots.slice(0, 5).flat().map((p) => p.circuit.id))
    const suite = new Set(lots.slice(5).flat().map((p) => p.circuit.id))
    expect(debut.size).toBeGreaterThan(6)
    for (const cle of debut) expect([...suite], cle).toContain(cle)
  })

  it('quand tout a été vu, le circuit montré il y a le plus longtemps revient le premier', () => {
    const tout = [...new Set(appuis(CAISSE_20, 6).flat().map((p) => p.circuit.id))]
    expect(tout.length).toBeGreaterThan(6)
    // Chacun à son tour est le plus ancien de la mémoire : il est dans le lot, quel que soit son rang de fabrication.
    for (const ancien of tout) {
      const dejaVus = [ancien, ...tout.filter((cle) => cle !== ancien)]
      const lot = proposer(CAISSE_20, cat, { graine: 9, essais: 2500, nombre: 6, largeur: 40, dejaVus })
      expect(lot.map((p) => p.circuit.id), ancien).toContain(ancien)
      // Et le plus récemment montré attend : le lot ne peut pas tout reprendre.
      expect(lot.filter((p) => p.dejaVue).length).toBeLessThan(tout.length)
    }
  })

  it('un rond tiré au hasard est un petit tour, pas un galet', () => {
    // Six grandes courbes et quatre petites : tout circuit est un rond, quel que soit l'ordre des courbes.
    const lot = proposer({ 'courbe-grande': 6, 'courbe-petite': 4 }, cat, { graine: 1, essais: 300, nombre: 6, largeur: 40 })
    expect(lot.length).toBeGreaterThan(1)
    for (const p of lot) expect(p.famille, p.circuit.id).toBe('cercle')
    for (const p of lot) expect(p.etiquette).toMatch(/^Le petit tour/)
  })

  it('un rectangle aux côtés égaux s’appelle « Le carré », les autres non', () => {
    const rectangles = [...appuis(CAISSE_20, 2), ...appuis(CAISSE_45, 6)].flat().filter((p) => p.famille === 'rectangle')
    const carres = rectangles.filter((p) => Math.abs(p.emprise.largeur - p.emprise.profondeur) < 80)
    expect(carres.length).toBeGreaterThan(0)
    expect(rectangles.length).toBeGreaterThan(carres.length)
    for (const p of rectangles) expect(/^Le carré/.test(p.etiquette), `${p.etiquette} ${Math.round(p.emprise.largeur)} × ${Math.round(p.emprise.profondeur)}`).toBe(carres.includes(p))
  })

  it('mille rails : aucun circuit ne dépasse ce qu’un lien sait porter', () => {
    const lot = proposer(caisses50(20), cat, { graine: 1, essais: 2500, nombre: 6, largeur: 40 })
    expect(lot.length).toBe(6)
    for (const p of lot) expect(p.rails, p.etiquette).toBeLessThanOrEqual(MAX_PIECES)
    expect(Math.max(...lot.map((p) => p.rails))).toBeGreaterThan(300)
  })

  it('chaque forme faite de cases sort au moins une fois en trente lots, le U et le T compris', () => {
    const sorties = new Set(appuis(CAISSE_500, 30).flat().map((p) => p.famille))
    for (const famille of Object.keys(formes.GRILLES)) expect([...sorties], famille).toContain(famille)
    const noms = new Set(appuis(CAISSE_50, 6).flat().map((p) => p.etiquette))
    expect([...noms]).toContain('Le U')
    expect([...noms]).toContain('Le T')
  })

  it('avec les mesures de départ, un U se referme à 8 mm près : le jeu accepté, pas plus', () => {
    const us = appuis(CAISSE_500, 30).flat().filter((p) => p.famille === 'u' || p.famille === 't')
    expect(us.length).toBeGreaterThan(3)
    for (const p of us) expect(valider(p.circuit, cat, CAISSE_500, opt).problemes, p.circuit.id).toEqual([])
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
  const lot = (graine: number) => proposer(CAISSE_50, cat, { graine, essais: 300, nombre: 3, largeur: 40 })
  beforeEach(() => useMagasin.setState({ dejaVus: [], recentes: [], propositions: null }))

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

  const remplir = () => useMagasin.getState().definirPropositions(lot(1), 1)

  const canape = { id: 'm1', genre: 'canape' as const, x: 0, y: 0, largeur: 800, profondeur: 400 }

  it('repart de zéro quand les mesures ou la pièce changent vraiment', () => {
    useMagasin.setState({ piece: null, pieceAvant: null, cotes: COTES_DEFAUT })
    const actions: Array<[string, () => void]> = [
      ['autres mesures de rails', () => useMagasin.getState().definirCotes({ ...COTES_DEFAUT, rayon: 200 })],
      ['une pièce dessinée', () => useMagasin.getState().definirPiece({ largeur: 2000, profondeur: 2000, meubles: [] })],
      ['un mur déplacé', () => useMagasin.getState().definirPiece({ largeur: 2000, profondeur: 1500, meubles: [] })],
      ['un meuble ajouté', () => useMagasin.getState().definirPiece({ largeur: 2000, profondeur: 1500, meubles: [canape] })],
      ['un meuble déplacé', () => useMagasin.getState().definirPiece({ largeur: 2000, profondeur: 1500, meubles: [{ ...canape, x: 300 }] })],
      ['un meuble agrandi', () => useMagasin.getState().definirPiece({ largeur: 2000, profondeur: 1500, meubles: [{ ...canape, x: 300, largeur: 900 }] })],
      ['un meuble retiré', () => useMagasin.getState().definirPiece({ largeur: 2000, profondeur: 1500, meubles: [] })],
      ['la pièce effacée', () => useMagasin.getState().definirPiece(null)],
      ['la pièce effacée remise', () => useMagasin.getState().remettrePiece()],
      ['la pièce effacée sans rattrapage', () => useMagasin.getState().definirPiece(null, false)],
    ]
    for (const [nom, action] of actions) {
      remplir()
      expect(useMagasin.getState().dejaVus.length, nom).toBe(3)
      action()
      expect(useMagasin.getState().dejaVus, nom).toEqual([])
      expect(useMagasin.getState().recentes, nom).toEqual([])
      expect(useMagasin.getState().propositions, nom).toBeNull()
    }
    useMagasin.setState({ piece: null, pieceAvant: null, cotes: COTES_DEFAUT })
  })

  it('garde la mémoire quand rien ne change : un chiffre tapé dans la pièce, la même mesure, la même quantité', () => {
    useMagasin.setState({ piece: null, pieceAvant: null, cotes: COTES_DEFAUT, inventaire: { 'droite-longue': 3, 'courbe-grande': 8 } })
    const immobiles: Array<[string, () => void]> = [
      ['pièce toujours absente', () => useMagasin.getState().definirPiece(null)],
      ['pièce toujours absente, saisie en cours', () => useMagasin.getState().definirPiece(null, false)],
      ['rien à remettre', () => useMagasin.getState().remettrePiece()],
      ['mêmes mesures', () => useMagasin.getState().definirCotes({ ...COTES_DEFAUT })],
      ['même quantité', () => useMagasin.getState().regler('droite-longue', 3)],
    ]
    for (const [nom, action] of immobiles) {
      remplir()
      const avant = useMagasin.getState()
      action()
      expect(useMagasin.getState().dejaVus, nom).toEqual(avant.dejaVus)
      expect(useMagasin.getState().recentes, nom).toEqual(avant.recentes)
      // Rien n'a changé : le lot à l'écran reste, il n'est pas recalculé.
      expect(useMagasin.getState().propositions, nom).toBe(avant.propositions)
    }
    // La même pièce rendue par un autre objet : c'est ce que fait l'écran à chaque touche tapée.
    const piece = () => ({ largeur: 2000, profondeur: 1500, meubles: [{ ...canape }, { ...canape, id: 'm2', x: 1000 }] })
    useMagasin.getState().definirPiece(piece())
    const memes: Array<[string, () => void]> = [
      ['même pièce', () => useMagasin.getState().definirPiece(piece())],
      ['mêmes meubles dans un autre ordre', () => useMagasin.getState().definirPiece({ ...piece(), meubles: piece().meubles.reverse() })],
      // Un canapé devenu « table » sans bouger : ce qui tenait tient toujours.
      ['un meuble renommé', () => useMagasin.getState().definirPiece({ ...piece(), meubles: [{ ...canape, genre: 'table' }, { ...canape, id: 'm2', x: 1000 }] })],
    ]
    for (const [nom, action] of memes) {
      remplir()
      const avant = useMagasin.getState()
      action()
      expect(useMagasin.getState().dejaVus, nom).toEqual(avant.dejaVus)
      expect(useMagasin.getState().recentes, nom).toEqual(avant.recentes)
      expect(useMagasin.getState().propositions, nom).toBe(avant.propositions)
    }
    expect(useMagasin.getState().piece?.meubles[0]?.genre, 'le nouveau nom du meuble est bien retenu').toBe('table')
    useMagasin.setState({ piece: null, pieceAvant: null })
  })

  it('revenir au même sol avant d’avoir vu un autre lot rend la mémoire et le lot : une mesure dont on efface un chiffre, un meuble déplacé puis remis', () => {
    const salon = () => ({ largeur: 3000, profondeur: 2500, meubles: [{ ...canape }] })
    useMagasin.setState({ piece: salon(), pieceAvant: null, cotes: COTES_DEFAUT, inventaire: { 'courbe-grande': 8 } })
    const allers: Array<[string, Array<() => void>]> = [
      // « 300 » dont on efface le zéro : « 30 » est une mesure, la pièce fait un instant 30 cm de large.
      ['un chiffre effacé puis retapé', [() => useMagasin.getState().definirPiece({ ...salon(), largeur: 300, meubles: [] })]],
      ['un meuble déplacé puis remis', [() => useMagasin.getState().definirPiece({ ...salon(), meubles: [{ ...canape, x: 500 }] }), () => useMagasin.getState().definirPiece({ ...salon(), meubles: [{ ...canape, x: 900 }] })]],
      ['la pièce effacée puis remise', [() => useMagasin.getState().definirPiece(null)]],
    ]
    for (const [nom, gestes] of allers) {
      useMagasin.getState().definirPiece(salon())
      remplir()
      const avant = useMagasin.getState()
      expect(avant.dejaVus.length, nom).toBe(3)
      for (const geste of gestes) {
        geste()
        // Tant qu'on est ailleurs, rien de ce qui a été montré ne vaut : la recherche repartirait de zéro.
        expect(useMagasin.getState().dejaVus, nom).toEqual([])
        expect(useMagasin.getState().propositions, nom).toBeNull()
      }
      if (nom === 'la pièce effacée puis remise') useMagasin.getState().remettrePiece()
      else useMagasin.getState().definirPiece(salon())
      expect(useMagasin.getState().dejaVus, nom).toEqual(avant.dejaVus)
      expect(useMagasin.getState().recentes, nom).toEqual(avant.recentes)
      expect(useMagasin.getState().propositions, nom).toBe(avant.propositions)
    }
    // Un lot vu dans l'autre pièce : c'est elle qui compte désormais, y revenir plus tard repart de zéro.
    useMagasin.getState().definirPiece(salon())
    remplir()
    useMagasin.getState().definirPiece({ ...salon(), largeur: 2000 })
    remplir()
    useMagasin.getState().definirPiece(salon())
    expect(useMagasin.getState().dejaVus).toEqual([])
    // La caisse a changé pendant qu'on était ailleurs : la mémoire revient, mais le lot est à recalculer.
    remplir()
    const vus = useMagasin.getState().dejaVus
    useMagasin.getState().definirPiece({ ...salon(), largeur: 2000 })
    useMagasin.getState().regler('droite-longue', 2)
    useMagasin.getState().definirPiece(salon())
    expect(useMagasin.getState().dejaVus).toEqual(vus)
    expect(useMagasin.getState().propositions).toBeNull()
    // D'autres mesures de rails pendant qu'on était ailleurs : plus rien ne vaut, rien ne revient.
    remplir()
    useMagasin.getState().definirPiece({ ...salon(), largeur: 2000 })
    useMagasin.getState().definirCotes({ ...COTES_DEFAUT, rayon: 200 })
    useMagasin.getState().definirPiece(salon())
    expect(useMagasin.getState().dejaVus).toEqual([])
    useMagasin.setState({ piece: null, pieceAvant: null, cotes: COTES_DEFAUT, memoireAvant: null })
  })

  it('« D’autres idées » fait partir l’avis de boîte pleine avec le lot qu’il accompagnait', () => {
    remplir()
    const carte = useMagasin.getState().propositions![0]!.circuit.id
    useMagasin.setState({ marquage: { id: carte, sens: 'plein', avant: [], avantOublies: [], annule: false } })
    useMagasin.getState().definirPropositions(null, 2)
    // Sur une petite caisse le même circuit revient au lot suivant : l'avis ne doit pas y être resté collé.
    expect(useMagasin.getState().marquage).toBeNull()
    expect(useMagasin.getState().graine).toBe(2)
  })

  it('garde la mémoire quand la caisse change : un rail de plus ne fait pas revenir ce qui a été montré', () => {
    const changements: Array<[string, () => void]> = [
      ['un rail de plus', () => useMagasin.getState().regler('droite-longue', 4)],
      ['un arbre', () => useMagasin.getState().regler('arbre', 3)],
      ['un coffret', () => useMagasin.getState().ajouter({ 'courbe-grande': 8 })],
      ['caisse remplacée par un comptage', () => useMagasin.getState().remplacerInventaire({ 'courbe-grande': 8 })],
      ['caisse vidée', () => useMagasin.getState().viderInventaire()],
      ['vidage annulé', () => useMagasin.getState().annuler()],
    ]
    for (const [nom, action] of changements) {
      remplir()
      const avant = useMagasin.getState()
      action()
      expect(useMagasin.getState().dejaVus, nom).toEqual(avant.dejaVus)
      expect(useMagasin.getState().recentes, nom).toEqual(avant.recentes)
      // La caisse a changé : les idées sont recalculées.
      expect(useMagasin.getState().propositions, nom).toBeNull()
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
      // Penché, il déborderait : 2 rayons et une largeur de voie, pas plus.
      expect(Math.min(e.largeur, e.profondeur)).toBeCloseTo(2 * COTES_DEFAUT.rayon + 40, 0)
      expect(p.emprise).toEqual(e)
    }
  })
})
