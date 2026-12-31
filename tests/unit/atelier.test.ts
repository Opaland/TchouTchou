import { describe, expect, it } from 'vitest'
import { decoder, depuisFragment } from '../../src/domaine/partage'
import { bilan, caisseAtelier, completer, MAX_PIECES_ATELIER, PALETTE, blocDe, enlever, inserer, possibilites, railPres, raisonEchec, versGestes } from '../../src/domaine/atelier'
import { cotesDepuisMesures } from '../../src/domaine/calibrage'
import { encoder } from '../../src/domaine/partage'
import { compter, piliersRequis, tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { seCroise, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
/**
 * Les circuits écrits lettre à lettre pour les rails Brio (rayon 182, droites de 216 et 144) ne se referment
 * qu'avec eux. Ils éprouvent la recherche de « finir tout seul », pas les cotes : on les garde sur leur catalogue.
 */
const catBrio = indexer(catalogue(COTES_BRIO))
const opt = { tol: TOLERANCE_DEFAUT, largeur: 40 }
const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const g: Element = { piece: 'courbe-petite', sens: 1 }
const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const M: Element = { piece: 'rampe', sens: 1 }
const N: Element = { piece: 'rampe', sens: -1 }
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
/**
 * Des rails mesurés à la maison (20, 10 et 44 cm) : un pont serré, dont l'appui tombe sur la voie du dessous.
 * Elle y passe au milieu et en travers : un tunnel l'enjambe, pas un pilier.
 */
const cotesSerre = cotesDepuisMesures({ droiteLongue: 200, droiteCourte: 100, diametreCercle: 440 })!
const catSerre = indexer(catalogue(cotesSerre))
const SERRE: Element[] = [M0(), N0(), ...rep({ piece: 'courbe-grande', sens: -1 }, 6), ...rep({ piece: 'droite-courte' }, 4), ...rep({ piece: 'courbe-grande', sens: 1 }, 6)]
function M0(): Element { return { piece: 'rampe', sens: 1 } }
function N0(): Element { return { piece: 'rampe', sens: -1 } }
function rep(e: Element, n: number): Element[] { return Array<Element>(n).fill(e) }
/**
 * Un huit aux cotes de départ, dont le sommet du pont tombe 28 mm à côté de l'axe de la voie du dessous
 * (trois droites courtes d'un côté, deux longues de l'autre) : ni pilier ni tunnel ne tient là.
 */
const GENE: Element[] = [L, L, G, G, C, C, C, G, G, G, G, L, L, M, N, C, C, C, D, D, D, D, L, L, D, D]
const stock: Inventaire = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 }

/** La suite proposée ferme-t-elle vraiment le circuit, avec les pièces de la caisse ? */
function ferme(debut: Element[], suite: Element[] | null, inv: Inventaire = stock, c = cat): boolean {
  if (!suite) return false
  return valider(circuit([...debut, ...suite]), c, inv, opt).ok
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
    // Un début qui dépasse la caisse : la caisse reçue ne doit pas être gonflée pour autant.
    const petite = { 'courbe-grande': 2, 'courbe-petite': 8 }
    completer([G, G, G, G], petite, cat, { largeur: 40 })
    expect(petite).toEqual({ 'courbe-grande': 2, 'courbe-petite': 8 })
  })

  it('ne reproche pas à un circuit reçu les pièces qui dépassent la caisse : il finit avec le reste', () => {
    const petite = { 'courbe-grande': 2, 'courbe-petite': 8 }
    const suite = completer([G, G, G, G], petite, cat, { largeur: 40 })
    expect(suite).not.toBeNull()
    expect(suite!.length).toBeGreaterThan(0)
    expect(suite!.every((e) => e.piece === 'courbe-petite')).toBe(true)
  })

  it('choisit toujours la même fin, lettre pour lettre', () => {
    // Plusieurs fins existent pour ce début : la réponse est fixée, lettre pour lettre.
    const suite = completer([L, G, g, C, D], stock, cat, { largeur: 40 })!
    expect(encoder(circuit(suite))).toBe('GGGgLGgCDgGGG')
  })

  it('refuse de finir quand un pilier tomberait sur la voie du dessous', () => {
    // La voie revient bien au départ, mais l'appui du pont gêne : même avec un tunnel, rien à finir.
    expect(tracer(circuit(GENE), cat).ecart.distance).toBeLessThan(1)
    expect(completer(GENE, { ...stock, tunnel: 2 }, cat, { largeur: 40 })).toBeNull()
    // Privé de ses trois dernières pièces, il n'a pas d'autre fin : on renonce plutôt que de rendre un circuit faux.
    expect(completer(GENE.slice(0, -3), { ...compter(circuit(GENE)), pilier: 2, tunnel: 2 }, cat, { largeur: 40 })).toBeNull()
  })
})

describe('finir tout seul, sur un circuit en huit', () => {
  // Un huit avec pont : la voie tourne autant à droite qu'à gauche, et aucune droite ne reste dans la caisse.
  const huit = depuisFragment('#circuit=MLNDDCDDCDDCLCCGGCGGCGG')!.elements
  const caisse: Inventaire = { ...compter(circuit(huit)), pilier: piliersRequis(circuit(huit), catBrio) }
  it('le huit entier est un circuit valide', () => {
    expect(valider(circuit(huit), catBrio, caisse, opt).ok).toBe(true)
  })
  it.each([1, 2, 3])('à %i pièce(s) de la fin, il pose les courbes qui manquent', (coupe) => {
    const debut = huit.slice(0, huit.length - coupe)
    const suite = completer(debut, caisse, catBrio, { largeur: 40 })
    expect(suite).not.toBeNull()
    expect(suite).toHaveLength(coupe)
    expect(ferme(debut, suite, caisse, catBrio)).toBe(true)
  })
  it.each([1, 2, 3])('à %i pièce(s) de la fin, il n’accuse pas la caisse de manquer de courbes', (coupe) => {
    expect(raisonEchec(huit.slice(0, huit.length - coupe), caisse, catBrio)).toBe('autre')
  })
  // Le huit imprimé sur la boîte du train de base, aux cotes de départ : le pont repose sur le tunnel.
  const huitBoite = [L, L, ...rep(G, 6), M, N, ...rep(D, 6)]
  const coffret: Inventaire = { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 }
  it.each([1, 2, 3])('le huit de la boîte, à %i pièce(s) de la fin : il le finit avec le seul coffret de base', (coupe) => {
    const debut = huitBoite.slice(0, huitBoite.length - coupe)
    const suite = completer(debut, coffret, cat, { largeur: 40 })
    expect(suite).toHaveLength(coupe)
    expect(ferme(debut, suite, coffret)).toBe(true)
  })
  it('accuse encore les courbes quand un pont est posé et que la caisse ne peut ni faire le tour ni revenir sur ses pas', () => {
    // Après le pont, un quart de tour à droite : il faut 90° pour un huit, 270° pour une boucle ; il en reste 45.
    expect(raisonEchec([M, L, N, D, D], { 'courbe-grande': 3, 'droite-longue': 9, rampe: 2, pilier: 2 }, cat)).toBe('courbes')
  })
})

describe('finir tout seul : la validation a le dernier mot', () => {
  it('ne rend jamais une fin où la voie se croise ou qu’un pilier gêne, même si la recherche la trouve', () => {
    // Deux ponts de suite : sans la validation finale, la première fin trouvée croise la voie et pose un pilier dessus.
    const debut = depuisFragment('#circuit=MNLDDMNLgG')!.elements
    const caisse: Inventaire = { 'courbe-grande': 28, 'courbe-petite': 14, 'droite-longue': 16, 'droite-courte': 14, rampe: 4, pilier: 6 }
    const suite = completer(debut, caisse, cat, { largeur: 40, essais: 20000 })
    // Renoncer est permis ; rendre un circuit que la fiche refuserait ne l'est pas.
    const problemes = suite ? valider(circuit([...debut, ...suite]), cat, caisse, opt).problemes.map((p) => p.code) : []
    expect(problemes).toEqual([])
  })
})

describe('palette de l’atelier', () => {
  const choix = (debut: Element[], inv: Inventaire, e: Element) =>
    possibilites(debut, inv, cat).find((p) => p.element.piece === e.piece && (p.element.sens ?? 1) === (e.sens ?? 1))!

  it('propose les huit gestes, dans un ordre fixe', () => {
    expect(PALETTE).toHaveLength(8)
    expect(PALETTE.map((p) => p.cle).join('')).toBe('LCGDgdMN')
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

  it('interdit les courbes quand la voie est en haut', () => {
    for (const e of [G, D, g]) {
      const p = choix([M], stock, e)
      expect(p.possible, e.piece).toBe(false)
      expect(p.raison).toBeTruthy()
    }
    expect(choix([M], stock, N).possible).toBe(true)
    expect(choix([M], stock, L).possible).toBe(true)
    // Avec des rampes et des piliers à revendre, on monte encore d'un étage (issue 242).
    expect(choix([M], { ...stock, rampe: 4, pilier: 4 }, M).possible).toBe(true)
    expect(choix([M], stock, M).raison).toBe('Il reste 1 étage à descendre')
    expect(choix([M], stock, G).raison).toBe('Pas de virage en haut du pont')
    expect(choix([], stock, N).raison).toBe('Il faut d’abord monter')
  })

  it('distingue la pièce épuisée de celle que la caisse n’a jamais eue', () => {
    expect(choix([L, L], { ...stock, 'droite-longue': 2 }, L).raison).toBe('Il n’y en a plus dans la caisse')
    expect(choix([], { 'courbe-grande': 8 }, L).raison).toBe('Il n’y en a pas dans la caisse')
  })

  it('nomme chaque bouton sans doublon : la grande et la petite courbe ne portent pas le même mot', () => {
    const mots = PALETTE.map((p) => p.court)
    expect(new Set(mots).size).toBe(8)
    expect(mots.filter((m) => /grande/.test(m))).toHaveLength(2)
    expect(mots.filter((m) => /petite/.test(m))).toHaveLength(2)
  })

  it('s’arrête à 600 pièces : au-delà, le circuit ne tient plus dans un lien', () => {
    const libre = caisseAtelier({}, cat)
    expect(MAX_PIECES_ATELIER).toBe(600)
    expect(possibilites(Array<Element>(599).fill(C), libre.inventaire, cat, true).some((x) => x.possible)).toBe(true)
    const plein = possibilites(Array<Element>(600).fill(C), libre.inventaire, cat, true)
    expect(plein.every((x) => !x.possible && x.raison === 'Circuit trop long')).toBe(true)
    expect(versGestes(Array<Element>(700).fill(L))).toHaveLength(600)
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
    const palette = JSON.stringify(PALETTE)
    copie[0]!.sens = -1
    expect(recu[0]!.sens).toBe(1)
    // Ni avec la palette, que tout l'atelier partage.
    expect(JSON.stringify(PALETTE)).toBe(palette)
  })
})

describe('où en est la boucle', () => {
  it('dit qu’il n’y a encore rien', () => {
    expect(bilan([], cat, 40).etat).toBe('vide')
  })

  it('mesure ce qui manque pour fermer', () => {
    const b = bilan([L], cat, 40)
    expect(b.etat).toBe('ouvert')
    expect(b.etat === 'ouvert' && Math.round(b.distance)).toBe(205)
  })

  it('reconnaît une boucle fermée', () => {
    expect(bilan(Array<Element>(8).fill(G), cat, 40).etat).toBe('ferme')
    expect(bilan([G, G, G, G, L, L, G, G, G, G, L, L], cat, 40).etat).toBe('ferme')
  })

  it('ne dit pas « fermée » si le bout revient de travers ou en hauteur', () => {
    // Deux droites côte à côte ne font pas une boucle.
    const travers = bilan([G, G, G, G, G, G, G], cat, 40)
    expect(travers.etat).toBe('ouvert')
    // Assez près du départ, mais pas dans l'axe : c'est « de travers », pas « fermé ».
    expect(bilan(Array<Element>(7).fill(G), cat, 40, { ...TOLERANCE_DEFAUT, distance: 400 })).toMatchObject({ etat: 'ouvert', deTravers: true })
    expect(bilan([L], cat, 40)).toMatchObject({ etat: 'ouvert', deTravers: false })
    // Dans l'axe, mais à 205 mm : fermé seulement si la tolérance va jusque-là.
    expect(bilan([L], cat, 40, { ...TOLERANCE_DEFAUT, distance: 30 }).etat).toBe('ouvert')
    expect(bilan([L], cat, 40, { ...TOLERANCE_DEFAUT, distance: 220 }).etat).toBe('ferme')
    const b = bilan([M], cat, 40)
    expect(b.etat === 'ouvert' && b.enHaut).toBe(true)
  })

  it('montre où les voies se chevauchent', () => {
    const noeud = [L, L, G, G, G, G, G, G, L, L]
    const b = bilan(noeud, cat, 40)
    expect(b.etat).toBe('chevauche')
    if (b.etat !== 'chevauche') return
    // Le croisement est sur la première ligne droite, entre 0 et 410 mm.
    expect(b.ou.x).toBeGreaterThan(0)
    expect(b.ou.x).toBeLessThan(410)
    expect(Math.abs(b.ou.y)).toBeLessThan(40)
    // Là où la voie revient couper la première ligne droite, à 6 cm près.
    expect(Math.hypot(b.ou.x - 205, b.ou.y)).toBeLessThan(60)
  })

  it('signale une pièce posée à une hauteur impossible', () => {
    expect(bilan([M, G], cat, 40).etat).toBe('impossible')
  })

  it('dit « fermée » quand la voie du dessous passe en travers sous le pont : c’est la place d’un tunnel', () => {
    // Tous les gestes sont permis un par un, et le bout revient bien au départ.
    for (let i = 0; i < SERRE.length; i++) {
      const p = possibilites(SERRE.slice(0, i), stock, catSerre).find((x) => x.element.piece === SERRE[i]!.piece && (x.element.sens ?? 1) === (SERRE[i]!.sens ?? 1))!
      expect(p.possible, String(i)).toBe(true)
    }
    // Ici la voie du dessous passe au milieu et en travers : un tunnel porte le pont, la boucle est fermée.
    expect(bilan(SERRE, catSerre, cotesSerre.largeur).etat).toBe('ferme')
    // La fiche réclame ce tunnel à qui ne l'a pas, et s'en contente à qui l'a.
    const fiche = (inv: Inventaire) => valider(circuit(SERRE), catSerre, inv, { ...opt, largeur: cotesSerre.largeur }).problemes
    expect(fiche(stock)).toEqual([{ code: 'piliers', detail: 'Il manque 1 × Tunnel.' }])
    expect(fiche({ ...stock, tunnel: 1 })).toEqual([])
  })

  it('ne dit pas « fermée » quand l’appui du pont tombe sur le bord de la voie du dessous', () => {
    for (let i = 0; i < GENE.length; i++) {
      const p = possibilites(GENE.slice(0, i), stock, cat).find((x) => x.element.piece === GENE[i]!.piece && (x.element.sens ?? 1) === (GENE[i]!.sens ?? 1))!
      expect(p.possible, String(i)).toBe(true)
    }
    const b = bilan(GENE, cat, 40)
    expect(b.etat).toBe('pilier')
    // L'endroit montré est celui de l'appui : le haut de la rampe, 28 mm à côté de la voie du dessous.
    expect(b.etat === 'pilier' && Math.hypot(b.ou.x - 205, b.ou.y - 28)).toBeLessThan(1)
    // La validation, qui a le dernier mot sur la fiche, dit la même chose, tunnel dans la caisse ou pas.
    for (const inv of [stock, { ...stock, tunnel: 1 }]) {
      expect(valider(circuit(GENE), cat, inv, opt).problemes.map((x) => x.code)).toEqual(['pilier-gene'])
    }
  })
})

describe('pourquoi « finir tout seul » n’y arrive pas', () => {
  it('dit qu’il manque des courbes quand la caisse ne peut plus faire le tour', () => {
    // Quatre droites seulement : aucune courbe, qu'on ait posé une pièce ou aucune.
    expect(raisonEchec([], { 'droite-longue': 4 }, cat)).toBe('courbes')
    expect(raisonEchec([L], { 'droite-longue': 4 }, cat)).toBe('courbes')
    // Un demi-tour fait, il reste trois grandes courbes : 135° pour les 180° à faire.
    expect(raisonEchec([G, G, G, G, L], { 'courbe-grande': 7, 'droite-longue': 10 }, cat)).toBe('courbes')
  })
  it('dit qu’il manque des pièces quand le départ est trop loin pour ce qui reste', () => {
    const loin = Array<Element>(10).fill(L)
    expect(raisonEchec(loin, { 'droite-longue': 10, 'courbe-grande': 8 }, cat)).toBe('pieces')
  })
  it('ne devine pas quand la caisse a de quoi faire', () => {
    expect(raisonEchec([L, G, G], stock, cat)).toBe('autre')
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
 * Ces débuts ont été relevés avec les rails Brio : ils se jugent sur leur catalogue.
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
  // Vingt-quatre recherches d'affilée : sur une machine chargée, cinq secondes n'y suffisent pas.
  it('réussit au moins 22 fois sur 24, sans jamais rendre un circuit faux', { timeout: 60_000 }, () => {
    let reussis = 0
    const durees: number[] = []
    for (const code of DEBUTS_VARIES) {
      const debut = depuisFragment(`#circuit=${code}`)!.elements
      const t0 = performance.now()
      const suite = completer(debut, stock, catBrio, { largeur: 40 })
      durees.push(performance.now() - t0)
      if (!suite) {
        mesure?.(`\nraté : ${code}`)
        continue
      }
      reussis++
      expect(ferme(debut, suite, stock, catBrio), code).toBe(true)
    }
    expect(DEBUTS_VARIES).toHaveLength(24)
    expect(reussis).toBeGreaterThanOrEqual(22)
    // Trace pour le rapport : `MESURE=1 npx vitest run tests/unit/atelier.test.ts`.
    const tri = [...durees].sort((a, b) => a - b)
    mesure?.(`\nfinir tout seul : ${reussis}/24, médiane ${tri[12]!.toFixed(0)} ms, moyenne ${(durees.reduce((a, b) => a + b, 0) / 24).toFixed(0)} ms, max ${tri[23]!.toFixed(0)} ms\n`)
  })
})

describe('ce que l’atelier fait d’une caisse vide', () => {
  it('caisse vide, pièces à volonté : les tunnels aussi', () => {
    expect(caisseAtelier({}, cat).inventaire['tunnel']).toBeGreaterThan(0)
  })
})

/**
 * « Le T » aux cotes Brio se referme à 8 mm tout rond, que le calcul rend en 8,000000000000256 : la fiche
 * le juge fermé, l'atelier doit en dire autant (issue 343).
 */
describe('une boucle au bord du jeu toléré', () => {
  const T = decoder('LLLLCCGGLCCGGDDCCCGGLggggLLddddLgGgLCCGG')!

  it('est fermée pour l’atelier comme pour la fiche', () => {
    const { ecart } = tracer(circuit(T), catBrio)
    expect(ecart.distance).toBeGreaterThan(TOLERANCE_DEFAUT.distance)
    expect(ecart.distance).toBeLessThan(TOLERANCE_DEFAUT.distance + 1e-6)
    expect(valider(circuit(T), catBrio, compter(circuit(T)), opt).problemes.map((p) => p.code)).not.toContain('ouvert')
    expect(bilan(T, catBrio, COTES_BRIO.largeur)).toEqual({ etat: 'ferme' })
    expect(completer(T, stock, catBrio, { largeur: COTES_BRIO.largeur })).toEqual([])
  })
})

describe('revenue au-dessus du départ (issue 154)', () => {
  const elements = [...'LGGGGLLGGGGM'].map((l) => PALETTE.find((g) => g.cle === l)!.element)

  it('dit qu’il faut redescendre avant le départ, pas qu’il manque 0 cm', () => {
    const etat = bilan(elements, cat, 40)
    expect(etat).toMatchObject({ etat: 'ouvert', enHaut: true, auDepart: true })
  })

  it('en haut mais loin du départ, il reste du chemin à faire', () => {
    expect(bilan([L, M], cat, 40)).toMatchObject({ etat: 'ouvert', enHaut: true, auDepart: false })
  })
})

describe('retoucher au milieu (issue 171)', () => {
  const trous: Element = { piece: 'droite-54-trous' }
  const tenons: Element = { piece: 'droite-54-tenons' }
  const paire = [L, trous, tenons, C]

  it('le bloc d’un rail : lui seul, ou les deux d’une paire, quelle que soit la moitié touchée', () => {
    expect(blocDe(paire, 0)).toEqual([0, 1])
    expect(blocDe(paire, 1)).toEqual([1, 3])
    expect(blocDe(paire, 2)).toEqual([1, 3])
    expect(blocDe(paire, 3)).toEqual([3, 4])
    expect(blocDe([trous, tenons, trous, tenons], 2)).toEqual([2, 4])
  })

  it('insère après un rail, jamais au milieu d’une paire, et au départ avec -1', () => {
    expect(inserer([L, C], 0, [G])).toEqual([L, G, C])
    expect(inserer(paire, 1, [G])).toEqual([L, trous, tenons, G, C])
    expect(inserer([L, C], -1, [G])).toEqual([G, L, C])
  })

  it('enlève un rail et rend le rang d’avant : reposer au même endroit remet le circuit', () => {
    expect(enlever([L, G, C], 1)).toEqual({ elements: [L, C], choisi: 0 })
    expect(enlever([L, G, C], 0)).toEqual({ elements: [G, C], choisi: -1 })
    expect(enlever(paire, 2)).toEqual({ elements: [L, C], choisi: 0 })
  })

  it('juge une pièce insérée à la hauteur de sa place, avec la caisse du circuit entier', () => {
    const caisse: Inventaire = { 'droite-longue': 1, 'droite-courte': 4, 'courbe-grande': 4, rampe: 2, pilier: 4 }
    const elements = [C, M, C, N, L]
    const de = (cle: string, apres: number) => possibilites(elements, caisse, cat, false, PALETTE, apres).find((p) => p.geste.cle === cle)!
    // Au milieu du pont, pas de virage ; au bout, à plat, oui.
    expect(de('G', 2)).toMatchObject({ possible: false, raison: 'Pas de virage en haut du pont' })
    expect(de('G', 4)).toMatchObject({ possible: true })
    // La droite longue posée plus loin ne se repose pas une seconde fois.
    expect(de('L', 0)).toMatchObject({ possible: false, reste: 0 })
  })
})

describe('le rail touché sur le plan (issue 171)', () => {
  it('rend le rail le plus proche du doigt, rien au large', () => {
    const e = [L, L, L]
    const long = cat.get('droite-longue')!.longueur!
    expect(railPres(e, cat, { x: long * 1.5, y: 10 }, 60)).toBe(1)
    expect(railPres(e, cat, { x: long * 2.9, y: -40 }, 60)).toBe(2)
    expect(railPres(e, cat, { x: long * 1.5, y: 200 }, 60)).toBeNull()
    expect(railPres([], cat, { x: 0, y: 0 }, 60)).toBeNull()
  })

  it('sous un pont, c’est le rail du dessus qu’on voit, donc qu’on touche', () => {
    // Un huit : la voie repasse au-dessus d'elle-même.
    const e = [...'LGGGGLLGGGGM'].map((l) => PALETTE.find((g) => g.cle === l)!.element)
    expect(railPres([...e, L], cat, { x: cat.get('droite-longue')!.longueur! / 2, y: 0 }, 60)).toBe(12)
  })
})
