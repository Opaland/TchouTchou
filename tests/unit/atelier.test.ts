import { describe, expect, it } from 'vitest'
import { depuisFragment } from '../../src/domaine/partage'
import { bilan, caisseAtelier, completer, PALETTE, possibilites, versGestes } from '../../src/domaine/atelier'
import { compter, piliersRequis, tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { seCroise, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const opt = { tol: TOLERANCE_DEFAUT, largeur: 40 }
const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const g: Element = { piece: 'courbe-petite', sens: 1 }
const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const M: Element = { piece: 'rampe', sens: 1 }
const N: Element = { piece: 'rampe', sens: -1 }
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
const stock: Inventaire = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 }

/** La suite proposée ferme-t-elle vraiment le circuit, avec les pièces de la caisse ? */
function ferme(debut: Element[], suite: Element[] | null, inv: Inventaire = stock): boolean {
  if (!suite) return false
  return valider(circuit([...debut, ...suite]), cat, inv, opt).ok
}

describe('finir tout seul', () => {
  it('termine un demi-ovale', () => {
    const debut = [G, G, G, G, L, L]
    const suite = completer(debut, stock, cat, { largeur: 40 })
    expect(ferme(debut, suite)).toBe(true)
    expect(suite).toHaveLength(6)
  })

  it('ramène le bout au départ, à plat et dans le bon sens', () => {
    const debut = [L, G, G, C, D]
    const suite = completer(debut, stock, cat, { largeur: 40 })!
    const { ecart, fin } = tracer(circuit([...debut, ...suite]), cat)
    expect(ecart.distance).toBeLessThanOrEqual(TOLERANCE_DEFAUT.distance)
    expect(ecart.angle).toBeLessThanOrEqual(TOLERANCE_DEFAUT.angle)
    expect(Math.abs(fin.z)).toBeLessThan(1)
  })

  it('renonce quand la caisse n’a plus de quoi tourner', () => {
    const debut = [G, G, G, G, L, L]
    expect(completer(debut, { 'courbe-grande': 4, 'droite-longue': 10 }, cat, { largeur: 40 })).toBeNull()
    expect(completer(debut, { 'courbe-grande': 7, 'droite-longue': 10 }, cat, { largeur: 40 })).toBeNull()
  })

  it('ne prend que ce qui reste dans la caisse', () => {
    const debut = [G, G, G, G, L, L]
    // Plus de grandes courbes : il faut finir avec les petites.
    const inv: Inventaire = { 'courbe-grande': 4, 'courbe-petite': 8, 'droite-longue': 4 }
    const suite = completer(debut, inv, cat, { largeur: 40 })
    expect(ferme(debut, suite, inv)).toBe(true)
    const pris = compter(circuit([...debut, ...suite!]))
    for (const [id, q] of Object.entries(pris)) expect(q, id).toBeLessThanOrEqual(inv[id] ?? 0)
    expect(suite!.some((e) => e.piece === 'courbe-grande')).toBe(false)
  })

  it('ne fait jamais chevaucher les voies', () => {
    // Une crosse : le chemin le plus court vers le départ repasserait sur la voie.
    const debuts = [
      [L, L, G, G, G, G, C, G],
      [L, G, G, G, C, D, D],
      [C, D, D, L, G, G, G, G, G],
    ]
    for (const debut of debuts) {
      const suite = completer(debut, stock, cat, { largeur: 40 })
      expect(suite, debut.map((e) => e.piece).join(' ')).not.toBeNull()
      expect(seCroise(circuit([...debut, ...suite!]), cat, 40)).toBe(false)
      expect(ferme(debut, suite)).toBe(true)
    }
  })

  it('refuse de finir un début qui se chevauche déjà', () => {
    const noeud = [L, L, G, G, G, G, G, G, L, L]
    expect(seCroise(circuit(noeud), cat, 40)).toBe(true)
    expect(completer(noeud, stock, cat, { largeur: 40 })).toBeNull()
  })

  it('donne toujours la même réponse', () => {
    const debut = [L, G, g, C, D]
    const a = completer(debut, stock, cat, { largeur: 40 })
    const b = completer(debut, stock, cat, { largeur: 40 })
    expect(a).not.toBeNull()
    expect(b).toEqual(a)
  })

  it('part de rien : propose une boucle entière, ou rien si la caisse est vide', () => {
    const suite = completer([], stock, cat, { largeur: 40 })
    expect(ferme([], suite)).toBe(true)
    expect(completer([], {}, cat, { largeur: 40 })).toBeNull()
  })

  it('redescend quand la voie est en haut', () => {
    for (const debut of [[M], [L, M, L], [G, G, M, C]]) {
      const suite = completer(debut, stock, cat, { largeur: 40 })
      expect(ferme(debut, suite), debut.map((e) => e.piece).join(' ')).toBe(true)
      expect(suite!.some((e) => e.piece === 'rampe' && e.sens === -1)).toBe(true)
      const tout = circuit([...debut, ...suite!])
      expect(piliersRequis(tout, cat)).toBeLessThanOrEqual(2)
      expect(Math.abs(tracer(tout, cat).fin.z)).toBeLessThan(1)
    }
  })

  it('renonce en haut s’il n’y a plus de rampe ou de pilier pour redescendre', () => {
    expect(completer([M], { ...stock, rampe: 1 }, cat, { largeur: 40 })).toBeNull()
    expect(completer([M, L], { ...stock, pilier: 1 }, cat, { largeur: 40 })).toBeNull()
  })

  it('s’arrête au budget d’essais plutôt que d’inventer un succès', () => {
    expect(completer([G, G, G, G, L, L], stock, cat, { largeur: 40, essais: 3 })).toBeNull()
  })

  it('n’ajoute rien à une boucle déjà fermée', () => {
    expect(completer(Array<Element>(8).fill(G), stock, cat, { largeur: 40 })).toEqual([])
  })

  it('ne modifie ni le début ni la caisse', () => {
    const debut = [G, G, G, G, L, L]
    const copie = JSON.stringify(debut)
    const inv = { ...stock }
    completer(debut, inv, cat, { largeur: 40 })
    expect(JSON.stringify(debut)).toBe(copie)
    expect(inv).toEqual(stock)
  })
})

describe('palette de l’atelier', () => {
  const choix = (debut: Element[], inv: Inventaire, e: Element) =>
    possibilites(debut, inv, cat).find((p) => p.element.piece === e.piece && (p.element.sens ?? 1) === (e.sens ?? 1))!

  it('propose les huit gestes, dans un ordre fixe', () => {
    expect(PALETTE).toHaveLength(8)
    expect(possibilites([], stock, cat).map((p) => p.element)).toEqual(PALETTE.map((p) => p.element))
  })

  it('compte ce qui reste dans la caisse', () => {
    expect(choix([], stock, G).reste).toBe(16)
    expect(choix([G, D, G], stock, D).reste).toBe(13)
    expect(choix([L, L], stock, L).reste).toBe(8)
    expect(choix([L, L], stock, C).reste).toBe(10)
  })

  it('bloque une pièce épuisée, et dit pourquoi', () => {
    const p = choix([L, L], { ...stock, 'droite-longue': 2 }, L)
    expect(p.reste).toBe(0)
    expect(p.possible).toBe(false)
    expect(p.raison).toMatch(/plus/i)
    expect(choix([L, L], { ...stock, 'droite-longue': 2 }, C).possible).toBe(true)
  })

  it('ne compte jamais moins que zéro', () => {
    expect(choix([L, L, L], { ...stock, 'droite-longue': 2 }, L).reste).toBe(0)
  })

  it('interdit les courbes et une seconde montée quand la voie est en haut', () => {
    for (const e of [G, D, g, M]) {
      const p = choix([M], stock, e)
      expect(p.possible, e.piece).toBe(false)
      expect(p.raison).toBeTruthy()
    }
    expect(choix([M], stock, N).possible).toBe(true)
    expect(choix([M], stock, L).possible).toBe(true)
  })

  it('ne descend que si la voie est en haut', () => {
    expect(choix([], stock, N).possible).toBe(false)
    expect(choix([L], stock, N).possible).toBe(false)
    expect(choix([M, N], stock, N).possible).toBe(false)
    expect(choix([M, N], stock, G).possible).toBe(true)
  })

  it('ne monte pas sans de quoi redescendre', () => {
    expect(choix([], { ...stock, rampe: 1 }, M).possible).toBe(false)
    expect(choix([], { ...stock, pilier: 0 }, M).possible).toBe(false)
    expect(choix([], stock, M).possible).toBe(true)
  })

  it('en haut, garde un pilier pour la descente', () => {
    // Deux piliers : une droite en haut, puis la descente. Pas deux droites.
    expect(choix([M], stock, L).possible).toBe(true)
    expect(choix([M, L], stock, L).possible).toBe(false)
    expect(choix([M, L], stock, L).raison).toMatch(/pilier/i)
    expect(choix([M, L], stock, N).possible).toBe(true)
    expect(choix([M], { ...stock, pilier: 1 }, L).possible).toBe(false)
    expect(choix([M], { ...stock, pilier: 1 }, N).possible).toBe(true)
  })

  it('tout ce que la palette permet reste une voie posée à une hauteur possible', () => {
    // On suit toujours le premier geste permis : aucune hauteur impossible ne doit apparaître.
    let debut: Element[] = []
    for (let i = 0; i < 12; i++) {
      const permis = possibilites(debut, stock, cat).filter((p) => p.possible)
      const suivant = permis[(i * 5) % permis.length]
      if (!suivant) break
      debut = [...debut, suivant.element]
      const codes = valider(circuit(debut), cat, stock, opt).problemes.map((p) => p.code)
      expect(codes).not.toContain('hauteur')
      expect(codes).not.toContain('manque')
      expect(codes).not.toContain('piliers')
    }
    expect(debut.length).toBeGreaterThan(8)
  })

  it('sans caisse saisie, tout est permis et rien n’est compté', () => {
    const libre = caisseAtelier({}, cat)
    expect(libre.illimitee).toBe(true)
    const p = possibilites([], libre.inventaire, cat, libre.illimitee)
    expect(p.filter((x) => x.possible).map((x) => x.element.piece)).toContain('rampe')
    expect(p.every((x) => x.reste === null)).toBe(true)
    // Une caisse qui ne contient que des décors ne dit rien des rails non plus.
    expect(caisseAtelier({ arbre: 3 }, cat).illimitee).toBe(true)
    expect(caisseAtelier(stock, cat)).toEqual({ inventaire: stock, illimitee: false })
  })
})

describe('modifier un circuit existant', () => {
  it('reprend ses rails, avec un sens explicite, et laisse le reste', () => {
    const recu: Element[] = [{ piece: 'courbe-grande' }, { piece: 'droite-longue', sens: 1 }, { piece: 'tunnel' }, { piece: 'rampe', sens: -1 }]
    expect(versGestes(recu)).toEqual([{ piece: 'courbe-grande', sens: 1 }, { piece: 'droite-longue' }, { piece: 'rampe', sens: -1 }])
  })
  it('ne partage aucun objet avec le circuit d’origine', () => {
    const recu: Element[] = [{ piece: 'courbe-grande', sens: 1 }]
    const copie = versGestes(recu)
    copie[0]!.sens = -1
    expect(recu[0]!.sens).toBe(1)
  })
})

describe('où en est la boucle', () => {
  it('dit qu’il n’y a encore rien', () => {
    expect(bilan([], cat, 40).etat).toBe('vide')
  })

  it('mesure ce qui manque pour fermer', () => {
    const b = bilan([L], cat, 40)
    expect(b.etat).toBe('ouvert')
    expect(b.etat === 'ouvert' && Math.round(b.distance)).toBe(216)
  })

  it('reconnaît une boucle fermée', () => {
    expect(bilan(Array<Element>(8).fill(G), cat, 40).etat).toBe('ferme')
    expect(bilan([G, G, G, G, L, L, G, G, G, G, L, L], cat, 40).etat).toBe('ferme')
  })

  it('ne dit pas « fermée » si le bout revient de travers ou en hauteur', () => {
    // Deux droites côte à côte ne font pas une boucle.
    const travers = bilan([G, G, G, G, G, G, G], cat, 40)
    expect(travers.etat).toBe('ouvert')
    const b = bilan([M], cat, 40)
    expect(b.etat === 'ouvert' && b.enHaut).toBe(true)
  })

  it('montre où les voies se chevauchent', () => {
    const noeud = [L, L, G, G, G, G, G, G, L, L]
    const b = bilan(noeud, cat, 40)
    expect(b.etat).toBe('chevauche')
    if (b.etat !== 'chevauche') return
    // Le croisement est sur la première ligne droite, entre 0 et 432 mm.
    expect(b.ou.x).toBeGreaterThan(0)
    expect(b.ou.x).toBeLessThan(432)
    expect(Math.abs(b.ou.y)).toBeLessThan(40)
  })

  it('est d’accord avec la validation sur le chevauchement', () => {
    const cas = [
      [L, L, G, G, G, G, G, G, L, L],
      [G, G, G, G, L, L, G, G, G, G, L, L],
      [M, L, N, D, D, C, D, D, C, D, D, L, L],
      [L, G, G, G, C, D, D],
    ]
    for (const e of cas) {
      expect(bilan(e, cat, 40).etat === 'chevauche', e.length.toString()).toBe(seCroise(circuit(e), cat, 40))
    }
  })
})

/**
 * Vingt-quatre débuts variés : des propositions du solveur amputées de leurs 6
 * ou 9 dernières pièces, et des voies posées au hasard (zigzags, ponts).
 * Deux d'entre eux restent hors de portée : le test fixe le niveau atteint.
 */
export const DEBUTS_VARIES = [
  'L', 'GG', 'ddGGCLLGCddGGCMNGCddGGCLLGCddG', 'ddGGCLLGCddGGCMNGCddGGCLLGC', 'MLNDDCDDCDDCCCLGG', 'MLNDDCDDCDDCCC',
  'CGGCLGCCGddddGLLLGCGGCLGCCGddd', 'CGGCLGCCGddddGLLLGCGGCLGCCG', 'GCCLGdLGdGCCLGdLGdGCCLGdLGdGCC', 'GCCLGdLGdGCCLGdLGd',
  'gGGGGdGDdLCggGGGGd', 'gGGGGdGDdLCggGG', 'LDMNCDgGdGGLG', 'GCDMCNGgLgCGdD', 'LDLdDDCCDCLgDd', 'GCLCDLMCNgGgdDgGG',
  'dCgLgdDMLNgDLG', 'LgCDLLMNCdG', 'LMN', 'gGggD', 'dLddgC', 'MNgGGCLLddL', 'DggdDLDgDDd', 'LgMLNgD',
]

/** Le processus Node, s'il y en a un : sert seulement à écrire la mesure demandée par `MESURE=1`. */
const noeud = (globalThis as { process?: { env: Record<string, string | undefined>; stderr: { write(s: string): void } } }).process
const mesure = noeud?.env.MESURE ? (s: string) => noeud.stderr.write(s) : null

describe('finir tout seul, sur des débuts variés', () => {
  it('réussit au moins 22 fois sur 24, sans jamais rendre un circuit faux', () => {
    let reussis = 0
    const durees: number[] = []
    for (const code of DEBUTS_VARIES) {
      const debut = depuisFragment(`#circuit=${code}`)!.elements
      const t0 = performance.now()
      const suite = completer(debut, stock, cat, { largeur: 40 })
      durees.push(performance.now() - t0)
      if (!suite) {
        mesure?.(`\nraté : ${code}`)
        continue
      }
      reussis++
      expect(ferme(debut, suite), code).toBe(true)
    }
    expect(DEBUTS_VARIES).toHaveLength(24)
    expect(reussis).toBeGreaterThanOrEqual(22)
    // Trace pour le rapport : `MESURE=1 npx vitest run tests/unit/atelier.test.ts`.
    const tri = [...durees].sort((a, b) => a - b)
    mesure?.(`\nfinir tout seul : ${reussis}/24, médiane ${tri[12]!.toFixed(0)} ms, moyenne ${(durees.reduce((a, b) => a + b, 0) / 24).toFixed(0)} ms, max ${tri[23]!.toFixed(0)} ms\n`)
  })
})
