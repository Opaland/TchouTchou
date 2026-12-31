import { describe, expect, it } from 'vitest'
import { echantillonner, type Circuit, type Element } from '../../src/domaine/circuit'
import {
  ajouterMeuble, assainirPiece, encombrement, lireCm, MEUBLES_MAX, nomMeuble, phrasePose, placer, poser, recouvreUnAutre, recouvrements, redimensionner,
  reglerMeuble, retirerMeuble, tournerMeuble, type Meuble, type Piece, type PoseCircuit,
} from '../../src/domaine/piece'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { assainir } from '../../src/domaine/sauvegarde'
import { diagnostiquer, proposer } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const catDefaut = indexer(catalogue(COTES_DEFAUT))
/**
 * Le placement se juge au millimètre, sur des pièces et des meubles dessinés autour d'un cercle de 404 mm
 * et d'un ovale de 836 × 404 mm : ceux des rails Brio (rayon 182, droite de 216). Ce qui est éprouvé est la
 * recherche d'une place, pas les cotes : ces tests gardent leur catalogue.
 */
const catBrio = indexer(catalogue(COTES_BRIO))
/** Une caisse écrite en clair : de quoi faire des circuits variés, avec un pont et ses deux piliers. */
const CAISSE: Inventaire = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 }
const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const L: Element = { piece: 'droite-longue' }
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
/** Cercle de 404 mm, voie comprise. */
const cercle = circuit([G, G, G, G, G, G, G, G])
/** Ovale de 836 × 404 mm, voie comprise. */
const ovale = circuit([G, G, G, G, L, L, G, G, G, G, L, L])
/** Un « L » : sa boîte englobante a un coin vide. */
const enL = circuit([L, L, L, G, G, L, G, G, L, D, D, L, G, G, L, G, G, L, L, L, G, G])

const piece = (largeur: number, profondeur: number, meubles: Array<Omit<Meuble, 'id' | 'genre'>> = []): Piece => ({
  largeur,
  profondeur,
  meubles: meubles.map((m, i) => ({ ...m, id: `m${i + 1}`, genre: 'meuble' })),
})

/** Vérification indépendante : aucun point de la voie ne sort de la pièce ni n'entre dans un meuble. */
function voieLibreAvec(cat: typeof catDefaut, c: Circuit, p: Piece, pose: PoseCircuit, largeur = 40): boolean {
  const r = largeur / 2
  return echantillonner(c, cat, 10).every((pt) => {
    const { x, y } = poser(pt, pose)
    if (x < r - 0.01 || y < r - 0.01 || x > p.largeur - r + 0.01 || y > p.profondeur - r + 0.01) return false
    return p.meubles.every((m) => {
      if (m.largeur <= 0 || m.profondeur <= 0) return true
      const dx = Math.max(m.x - x, 0, x - (m.x + m.largeur))
      const dy = Math.max(m.y - y, 0, y - (m.y + m.profondeur))
      return Math.hypot(dx, dy) >= r - 0.01
    })
  })
}

describe('placement dans la pièce', () => {
  const cat = catBrio
  const voieLibre = (c: Circuit, p: Piece, pose: PoseCircuit, largeur = 40) => voieLibreAvec(cat, c, p, pose, largeur)
  it('pose tel quel un ovale qui tient', () => {
    const p = piece(900, 500)
    const pose = placer(ovale, cat, p, 40)
    expect(pose?.rotation).toBe(0)
    expect(voieLibre(ovale, p, pose!)).toBe(true)
  })
  it('tourne d’un quart de tour un ovale qui ne tient que tourné', () => {
    const p = piece(500, 900)
    const pose = placer(ovale, cat, p, 40)
    expect(pose?.rotation).toBe(90)
    expect(voieLibre(ovale, p, pose!)).toBe(true)
  })
  it('pose en biais quand c’est la seule façon', () => {
    const p = piece(720, 720)
    const pose = placer(ovale, cat, p, 40)
    expect(pose && pose.rotation % 90).toBe(45)
    expect(voieLibre(ovale, p, pose!)).toBe(true)
  })
  it('rend null quand la pièce est plus petite que le circuit', () => {
    expect(placer(ovale, cat, piece(500, 500), 40)).toBeNull()
    expect(placer(ovale, cat, piece(300, 300), 40)).toBeNull()
    expect(placer(circuit([]), cat, piece(3000, 3000), 40)).toBeNull()
  })
  it('tient compte de la largeur de la voie', () => {
    expect(placer(ovale, cat, piece(840, 410), 40)).not.toBeNull()
    expect(placer(ovale, cat, piece(840, 410), 60)).toBeNull()
  })
  it('décale le circuit pour éviter un meuble contre un mur', () => {
    const p = piece(1100, 500, [{ x: 0, y: 0, largeur: 200, profondeur: 500 }])
    const pose = placer(ovale, cat, p, 40)
    expect(pose?.rotation).toBe(0)
    expect(voieLibre(ovale, p, pose!)).toBe(true)
  })
  it('contourne un meuble que la voie n’atteint pas, même au milieu de son emprise', () => {
    // Un pouf de 15 cm au centre : la boîte englobante le touche, la voie passe autour.
    const p = piece(900, 500, [{ x: 375, y: 175, largeur: 150, profondeur: 150 }])
    const pose = placer(ovale, cat, p, 40)
    expect(pose).not.toBeNull()
    expect(voieLibre(ovale, p, pose!)).toBe(true)
  })
  it('refuse quand le meuble du milieu coupe la voie', () => {
    expect(placer(ovale, cat, piece(900, 500, [{ x: 375, y: 50, largeur: 150, profondeur: 400 }]), 40)).toBeNull()
  })
  it('glisse un circuit en L autour d’un meuble posé dans son coin vide', () => {
    const libre = placer(enL, cat, piece(3000, 3000), 40)!
    const pts = echantillonner(enL, cat, 30).map((pt) => poser(pt, { x: 0, y: 0, rotation: 0 }))
    const minX = Math.min(...pts.map((q) => q.x)) - 20
    const maxX = Math.max(...pts.map((q) => q.x)) + 20
    const minY = Math.min(...pts.map((q) => q.y)) - 20
    const maxY = Math.max(...pts.map((q) => q.y)) + 20
    expect(libre.rotation).toBe(0)
    // Une pièce à la taille exacte de l'emprise : le circuit n'a qu'une position possible à 0°.
    const juste = piece(maxX - minX, maxY - minY)
    const coins = [
      { x: 0, y: 0 }, { x: juste.largeur - 250, y: 0 }, { x: 0, y: juste.profondeur - 250 }, { x: juste.largeur - 250, y: juste.profondeur - 250 },
    ]
    const resultats = coins.map((coin) => {
      const p = { ...juste, meubles: [{ id: 'm1', genre: 'meuble' as const, ...coin, largeur: 250, profondeur: 250 }] }
      const pose = placer(enL, cat, p, 40)
      if (pose) expect(voieLibre(enL, p, pose)).toBe(true)
      return pose
    })
    // Au moins un coin est vide (c'est un L), au moins un est occupé par la voie.
    expect(resultats.some((r) => r !== null)).toBe(true)
    expect(resultats.some((r) => r === null || r.rotation !== 0)).toBe(true)
  })
  it('ignore les meubles hors de la pièce ou de taille nulle', () => {
    const vide = placer(ovale, cat, piece(900, 500), 40)
    const p = piece(900, 500, [
      { x: 5000, y: 5000, largeur: 500, profondeur: 500 },
      { x: -900, y: 100, largeur: 300, profondeur: 300 },
      { x: 450, y: 40, largeur: 0, profondeur: 400 },
      { x: 450, y: 250, largeur: -50, profondeur: 20 },
      { x: Number.NaN, y: 250, largeur: 300, profondeur: 300 },
    ])
    expect(placer(ovale, cat, p, 40)).toEqual(vide)
  })
  it('rend toujours la même pose', () => {
    const p = piece(2000, 1500, [{ x: 800, y: 600, largeur: 400, profondeur: 300 }])
    const pose = placer(ovale, cat, p, 40)
    expect(pose).not.toBeNull()
    expect(placer(ovale, cat, p, 40)).toEqual(pose)
    expect(voieLibre(ovale, p, pose!)).toBe(true)
  })
  it('trouve le passage entre deux meubles d’une grande pièce, là où la grille seule sautait par-dessus', () => {
    // Une fenêtre de 90 cm entre deux meubles, dans une pièce de 10 m : le pas de la grille y dépasse 20 cm.
    const couloir = piece(10000, 500, [{ x: 0, y: 0, largeur: 1000, profondeur: 500 }, { x: 1900, y: 0, largeur: 8100, profondeur: 500 }])
    const pose = placer(ovale, cat, couloir, 40)
    expect(pose).not.toBeNull()
    expect(voieLibre(ovale, couloir, pose!)).toBe(true)
    // Une fente de 50 cm pour un cercle de 40, dans une pièce de 4 m.
    const fente = piece(4000, 430, [{ x: 0, y: 0, largeur: 1703, profondeur: 430 }, { x: 2207, y: 0, largeur: 1793, profondeur: 430 }])
    const dansLaFente = placer(cercle, cat, fente, 40)
    expect(dansLaFente).not.toBeNull()
    expect(voieLibre(cercle, fente, dansLaFente!)).toBe(true)
    // Partout où la fenêtre est assez large, on la trouve.
    for (let x = 500; x <= 8500; x += 100) {
      const p = piece(10000, 500, [{ x: 0, y: 0, largeur: x, profondeur: 500 }, { x: x + 900, y: 0, largeur: 10000 - x - 900, profondeur: 500 }])
      const trouvee = placer(ovale, cat, p, 40)
      expect(trouvee, `fenêtre à ${x}`).not.toBeNull()
      expect(voieLibre(ovale, p, trouvee!), `fenêtre à ${x}`).toBe(true)
    }
  })
  it('essaie la grille tous les 5 cm : un cercle n’a qu’une place, autour d’un pouf décentré', () => {
    // Pièce de 704 × 404 : le cercle de 404 a 30 cm de jeu en largeur. Le pouf de 20 cm ne lui laisse que 2 mm.
    const p = piece(704, 404, [{ x: 152, y: 102, largeur: 200, profondeur: 200 }])
    const pose = placer(cercle, cat, p, 40)
    expect(pose).toEqual({ x: 252, y: 384, rotation: 0 })
    expect(voieLibre(cercle, p, pose!)).toBe(true)
  })
  it('tient au millimètre près, et préfère le quart de tour au biais', () => {
    expect(placer(ovale, cat, piece(836, 404.001), 40)).toMatchObject({ rotation: 0 })
    expect(placer(ovale, cat, piece(404.001, 836), 40)).toMatchObject({ rotation: 90 })
    expect(placer(ovale, cat, piece(835.9, 404.001), 40)).toBeNull()
    expect(placer(ovale, cat, piece(831, 409), 40)).toBeNull()
    // 720 × 900 : l'ovale tient tourné d'un quart de tour comme en biais.
    expect(placer(ovale, cat, piece(720, 900), 40)?.rotation).toBe(90)
  })
  it('ignore un meuble sans épaisseur ou aux mesures abîmées, même en travers de la voie', () => {
    const vide = placer(ovale, cat, piece(900, 500), 40)
    expect(placer(ovale, cat, piece(900, 500, [{ x: 300, y: 68, largeur: 300, profondeur: 0 }]), 40)).toEqual(vide)
    expect(placer(ovale, cat, piece(900, 500, [{ x: 300, y: 68, largeur: 300, profondeur: 1 }]), 40)).not.toEqual(vide)
    expect(placer(ovale, cat, piece(900, 500, [{ x: 300, y: 100, largeur: 300, profondeur: Number.NaN }]), 40)).toEqual(vide)
    expect(placer(ovale, cat, piece(900, 500, [{ x: 300, y: Number.NaN, largeur: 300, profondeur: 300 }]), 40)).toEqual(vide)
    expect(placer(ovale, cat, piece(900, 500, [{ x: 300, y: 100, largeur: Infinity, profondeur: 300 }]), 40)).toEqual(vide)
  })
  it('pose le circuit à la place libre la plus proche du centre', () => {
    // Le meuble du milieu est trop haut pour passer dans la boucle : le circuit se décale juste ce qu'il faut.
    const p = piece(2000, 1500, [{ x: 800, y: 500, largeur: 400, profondeur: 500 }])
    const pose = placer(ovale, cat, p, 40)!
    expect(pose.rotation).toBe(0)
    expect(pose.x).toBeCloseTo(1216, 6)
    expect(pose.y).toBeCloseTo(384 + 1096 / 22, 6)
    expect(voieLibre(ovale, p, pose)).toBe(true)
  })
  it('ne laisse jamais la voie mordre sur un meuble, où qu’il soit', () => {
    // Un petit meuble promené partout dans la pièce : chaque pose rendue est revérifiée point par point.
    let poses = 0
    for (let x = 0; x <= 800; x += 37) {
      for (let y = 0; y <= 400; y += 29) {
        const p = piece(900, 520, [{ x, y, largeur: 100, profondeur: 100 }])
        const pose = placer(ovale, cat, p, 40)
        if (!pose) continue
        poses++
        expect(voieLibre(ovale, p, pose), `meuble en ${x}, ${y}`).toBe(true)
      }
    }
    expect(poses).toBeGreaterThan(50)
  })
  it('donne la place prise une fois tourné', () => {
    expect(encombrement(ovale, cat, 0, 40).largeur).toBeCloseTo(836, 6)
    expect(encombrement(ovale, cat, 90, 40).largeur).toBeCloseTo(404, 6)
    expect(encombrement(ovale, cat, 90, 40).profondeur).toBeCloseTo(836, 6)
    expect(encombrement(ovale, cat, 45, 40).largeur).toBeCloseTo(709.47, 1)
    expect(encombrement(ovale, cat, 0, 60).profondeur).toBeCloseTo(424, 6)
  })
})

describe('temps de calcul', () => {
  it('douze meubles ne multiplient pas le temps de recherche', () => {
    // Le pire cas relevé à l'audit : 12 meubles en damier, des couloirs de 30 cm, presque rien ne tient.
    const cat = catDefaut
    const inv = CAISSE
    const damier = piece(4000, 3000, Array.from({ length: 12 }, (_, i) => ({ x: 30 + (i % 4) * 1000, y: 30 + Math.floor(i / 4) * 1000, largeur: 700, profondeur: 700 })))
    const reglages = { graine: 1, essais: 2500, nombre: 6, largeur: 40 }
    const duree = (p?: Piece) => {
      // Le temps de calcul de ce processus, pas l'heure qui passe : une machine occupée ailleurs n'y compte pas (issue 178).
      const debut = process.cpuUsage()
      expect(proposer(inv, cat, { ...reglages, piece: p }).length).toBeGreaterThan(0)
      return process.cpuUsage(debut).user
    }
    // Tour à tour, et le meilleur de chacun : une machine qui se charge en cours de route ralentit les deux.
    let [avec, sans] = [Infinity, Infinity]
    for (let i = 0; i < 4; i++) {
      sans = Math.min(sans, duree())
      avec = Math.min(avec, duree(damier))
    }
    // Mesuré : 5 fois le temps sans pièce (13 fois avant la correction). La même machine sert d'étalon.
    expect(avec / sans).toBeLessThan(9)
  }, 60_000)
})

describe('phrase de pose', () => {
  it('ne dit rien quand le circuit est posé tel quel', () => expect(phrasePose(0)).toBeNull())
  it('dit le quart de tour, le demi-tour et le biais', () => {
    expect(phrasePose(90)).toContain('quart de tour')
    expect(phrasePose(270)).toContain('quart de tour')
    expect(phrasePose(180)).toContain('demi-tour')
    expect(phrasePose(45)).toContain('biais')
  })
  it('lit un angle hors de 0 à 360', () => {
    expect(phrasePose(-90)).toContain('quart de tour')
    expect(phrasePose(450)).toContain('quart de tour')
    expect(phrasePose(360)).toBeNull()
  })
})

describe('meubles', () => {
  const vide = piece(1200, 1500)
  it('ajoute un meuble entier dans la pièce, avec un identifiant neuf', () => {
    const a = ajouterMeuble(vide, 'canape')
    const b = ajouterMeuble(a, 'table')
    expect(b.meubles).toHaveLength(2)
    expect(new Set(b.meubles.map((m) => m.id)).size).toBe(2)
    for (const m of b.meubles) {
      expect(m.x).toBeGreaterThanOrEqual(0)
      expect(m.y).toBeGreaterThanOrEqual(0)
      expect(m.x + m.largeur).toBeLessThanOrEqual(1200)
      expect(m.y + m.profondeur).toBeLessThanOrEqual(1500)
    }
  })
  it('n’en ajoute pas au-delà de la limite', () => {
    let p = vide
    for (let i = 0; i < MEUBLES_MAX + 5; i++) p = ajouterMeuble(p, 'autre')
    expect(p.meubles).toHaveLength(MEUBLES_MAX)
  })
  it('garde un meuble déplacé ou agrandi à l’intérieur des murs', () => {
    const p = ajouterMeuble(vide, 'table')
    const id = p.meubles[0]!.id
    const loin = reglerMeuble(p, id, { x: 9999, y: -50 }).meubles[0]!
    expect(loin.x + loin.largeur).toBe(1200)
    expect(loin.y).toBe(0)
    const grand = reglerMeuble(p, id, { largeur: 5000, profondeur: 1 }).meubles[0]!
    expect(grand.largeur).toBe(1200)
    expect(grand.x).toBe(0)
    expect(grand.profondeur).toBeGreaterThanOrEqual(100)
    expect(reglerMeuble(p, id, { x: Number.NaN }).meubles[0]).toEqual(p.meubles[0])
  })
  it('ajoute le second meuble à côté du premier, pas dessus', () => {
    const p = ajouterMeuble(ajouterMeuble(piece(3000, 3000), 'autre'), 'autre')
    expect(p.meubles.map((m) => [m.x, m.y])).toEqual([[1250, 1250], [0, 0]])
    expect(recouvreUnAutre(p, 'm1')).toBe(false)
    expect(recouvreUnAutre(p, 'm2')).toBe(false)
    // Sans place libre, il se pose au milieu et on sait qu'il recouvre.
    const plein = ajouterMeuble(ajouterMeuble(piece(600, 600), 'autre'), 'autre')
    expect(recouvreUnAutre(plein, 'm2')).toBe(true)
    expect(recouvreUnAutre(plein, 'm1')).toBe(true)
    expect(recouvreUnAutre(plein, 'absent')).toBe(false)
  })
  it('sans place libre, ne les empile pas : chacun va là où il en recouvre le moins', () => {
    let p = piece(1200, 1500)
    for (const g of ['lit', 'autre', 'autre', 'autre', 'autre'] as const) p = ajouterMeuble(p, g)
    const places = p.meubles.slice(1).map((m) => `${m.x} ${m.y}`)
    expect(new Set(places).size).toBe(4)
    // Le lit prend tout le sol : les quatre autres sont dessus, mais pas les uns sur les autres.
    expect(recouvrements(p)).toHaveLength(4)
  })
  it('dit où deux meubles se recouvrent', () => {
    const p = piece(2000, 2000, [{ x: 0, y: 0, largeur: 500, profondeur: 500 }, { x: 400, y: 300, largeur: 500, profondeur: 500 }, { x: 900, y: 300, largeur: 500, profondeur: 500 }])
    // Côte à côte (le troisième touche le deuxième), ils ne se recouvrent pas.
    expect(recouvrements(p)).toEqual([expect.objectContaining({ x: 400, y: 300, largeur: 100, profondeur: 200 })])
  })
  it('pose un meuble au centimètre, au milieu de la pièce', () => {
    expect(ajouterMeuble(piece(1234, 1777), 'autre').meubles[0]).toMatchObject({ x: 370, y: 640 })
  })
  it('ne règle que le meuble visé', () => {
    const p = ajouterMeuble(ajouterMeuble(piece(3000, 3000), 'autre'), 'table')
    const q = reglerMeuble(p, 'm1', { x: 100, y: 2000 })
    expect(q.meubles[0]).toMatchObject({ x: 100, y: 2000 })
    expect(q.meubles[1]).toEqual(p.meubles[1])
  })
  it('tourne un meuble sans le raboter, et le rend tel quel au second quart de tour', () => {
    const p = reglerMeuble(ajouterMeuble(piece(3000, 3000), 'canape'), 'm1', { x: 500, y: 1000 })
    const un = tournerMeuble(p, 'm1')!
    expect(un.meubles[0]).toMatchObject({ largeur: 900, profondeur: 2000, x: 1050, y: 450 })
    expect(tournerMeuble(un, 'm1')!.meubles[0]).toEqual(p.meubles[0])
    // Tourné, il ne tiendrait pas : on refuse au lieu de le rétrécir.
    const etroit = reglerMeuble(ajouterMeuble(piece(3000, 1500), 'canape'), 'm1', { x: 500, y: 300 })
    expect(tournerMeuble(etroit, 'm1')).toBeNull()
    expect(tournerMeuble(etroit, 'absent')).toBeNull()
    // Contre un mur, il se décale mais garde sa taille.
    const auMur = tournerMeuble(reglerMeuble(p, 'm1', { x: 0, y: 0 }), 'm1')!.meubles[0]!
    expect(auMur).toMatchObject({ largeur: 900, profondeur: 2000, y: 0 })
    expect(auMur.x).toBeGreaterThanOrEqual(0)
  })
  it('nomme chaque meuble : un numéro quand il y en a plusieurs du même genre', () => {
    const p = ajouterMeuble(ajouterMeuble(ajouterMeuble(piece(3000, 3000), 'autre'), 'table'), 'autre')
    expect(p.meubles.map((m) => nomMeuble(p, m))).toEqual(['Autre 1', 'Table', 'Autre 2'])
  })
  it('lit une mesure tapée en centimètres, et rien d’autre', () => {
    expect(lireCm('120')).toBe(1200)
    expect(lireCm(' 120,5 ')).toBe(1205)
    expect(lireCm('120.5')).toBe(1205)
    expect(lireCm('12,')).toBe(120)
    for (const texte of ['', ' ', 'abc', '1e2', '0x40', '1 200', '300 cm', '3 m', '-5', '+5', ',5', '1,2,3', 'Infinity']) {
      expect(lireCm(texte), texte).toBeNull()
    }
  })
  it('retire un meuble', () => {
    const p = ajouterMeuble(ajouterMeuble(vide, 'lit'), 'table')
    expect(retirerMeuble(p, p.meubles[0]!.id).meubles.map((m) => m.genre)).toEqual(['table'])
  })
  it('ramène les meubles dans une pièce rétrécie', () => {
    const p = reglerMeuble(ajouterMeuble(piece(3000, 3000), 'table'), 'm1', { x: 2000, y: 2000 })
    const petit = redimensionner(p, 1000, 800)
    expect(petit).toMatchObject({ largeur: 1000, profondeur: 800 })
    const m = petit.meubles[0]!
    expect(m.x + m.largeur).toBeLessThanOrEqual(1000)
    expect(m.y + m.profondeur).toBeLessThanOrEqual(800)
    // Plus petite que le meuble : il prend toute la pièce, sans en sortir ni passer sous 10 cm.
    expect(redimensionner(p, 300, 300).meubles[0]).toMatchObject({ x: 0, y: 0, largeur: 300, profondeur: 300 })
  })
})

describe('pièce enregistrée', () => {
  it('reprend l’ancienne place libre comme une pièce sans meuble', () => {
    expect(assainir({ espace: { largeur: 1200, profondeur: 1500 } }).piece).toEqual({ largeur: 1200, profondeur: 1500, meubles: [] })
  })
  it('préfère la pièce à l’ancienne place libre quand les deux existent', () => {
    const d = assainir({ espace: { largeur: 1200, profondeur: 1500 }, piece: { largeur: 3000, profondeur: 4000, meubles: [] } })
    expect(d.piece?.largeur).toBe(3000)
  })
  it('retombe sur l’ancienne place libre quand la pièce est abîmée', () => {
    expect(assainir({ espace: { largeur: 1200, profondeur: 1500 }, piece: { largeur: 'grand' } }).piece?.largeur).toBe(1200)
  })
  it('écarte une pièce invraisemblable', () => {
    for (const brut of [null, 3, 'x', [], {}, { largeur: 10, profondeur: 2000 }, { largeur: 2000, profondeur: 1e9 }, { largeur: Number.NaN, profondeur: 2000 }]) {
      expect(assainirPiece(brut), JSON.stringify(brut)).toBeNull()
    }
    expect(assainir({ piece: 'salon' }).piece).toBeNull()
  })
  it('accepte une pièce de 30 cm à 20 m, bornes comprises', () => {
    const cote = (n: number) => assainirPiece({ largeur: n, profondeur: 2000, meubles: [] })
    expect(cote(299)).toBeNull()
    expect(cote(300)?.largeur).toBe(300)
    expect(cote(20000)?.largeur).toBe(20000)
    expect(cote(20001)).toBeNull()
    expect(assainirPiece({ largeur: 2000, profondeur: 299 })).toBeNull()
    expect(assainirPiece({ largeur: 2000, profondeur: 20001 })).toBeNull()
    expect(assainirPiece([3000, 4000])).toBeNull()
    expect(assainirPiece(Object.assign([], { largeur: 3000, profondeur: 4000 }))).toBeNull()
  })
  it('écarte un meuble dont une mesure n’est pas un nombre, et redonne un identifiant à ceux qui n’en ont pas de bon', () => {
    const sain = { x: 0, y: 0, largeur: 500, profondeur: 500 }
    const p = assainirPiece({
      largeur: 3000,
      profondeur: 3000,
      meubles: [
        { ...sain, y: 'a' }, { ...sain, largeur: null }, { ...sain, profondeur: Infinity }, { ...sain, x: Number.NaN }, 'un tapis', 12,
        { ...sain, id: 'x'.repeat(50) }, { ...sain, id: '' }, { ...sain, id: 7 }, { ...sain, id: 'salon' },
      ],
    })!
    expect(p.meubles.map((m) => m.id)).toEqual(['m1', 'm2', 'm3', 'salon'])
  })
  it('garde les meubles sains, borne les autres et en limite le nombre', () => {
    const p = assainirPiece({
      largeur: 3000,
      profondeur: 4000,
      meubles: [
        { id: 'a', genre: 'canape', x: 100, y: 200, largeur: 2000, profondeur: 900 },
        { id: 'a', genre: 'vaisseau', x: 9999, y: -30, largeur: 99999, profondeur: 3 },
        { genre: 'lit', x: 'loin', y: 0, largeur: 900, profondeur: 1900 },
        'un tapis',
        null,
        ...Array.from({ length: 40 }, () => ({ genre: 'autre', x: 0, y: 0, largeur: 500, profondeur: 500 })),
      ],
    })!
    expect(p.meubles).toHaveLength(MEUBLES_MAX)
    expect(p.meubles[0]).toEqual({ id: 'a', genre: 'canape', x: 100, y: 200, largeur: 2000, profondeur: 900 })
    expect(p.meubles[1]).toMatchObject({ genre: 'autre', x: 0, y: 0, largeur: 3000, profondeur: 100 })
    expect(new Set(p.meubles.map((m) => m.id)).size).toBe(MEUBLES_MAX)
    for (const m of p.meubles) {
      expect(m.x + m.largeur).toBeLessThanOrEqual(3000)
      expect(m.y + m.profondeur).toBeLessThanOrEqual(4000)
    }
    expect(assainirPiece({ largeur: 3000, profondeur: 4000, meubles: 'aucun' })?.meubles).toEqual([])
  })
})

describe('la pièce dans la validation et le solveur', () => {
  const cat = catDefaut
  const voieLibre = (c: Circuit, p: Piece, pose: PoseCircuit) => voieLibreAvec(cat, c, p, pose)
  const stock = { 'courbe-grande': 16, 'droite-longue': 10 }
  const opt = { tol: TOLERANCE_DEFAUT, largeur: 40 }
  const codes = (p: Piece) => valider(ovale, cat, stock, { ...opt, piece: p }).problemes.map((x) => x.code)
  it('accepte un circuit qui tient tourné, refuse celui que le meuble coupe', () => {
    expect(codes(piece(500, 900))).toEqual([])
    expect(codes(piece(500, 500))).toEqual(['trop-grand'])
    expect(codes(piece(900, 500, [{ x: 375, y: 50, largeur: 150, profondeur: 400 }]))).toEqual(['trop-grand'])
  })

  const inv = CAISSE
  const reglages = { graine: 7, essais: 1500, nombre: 6, largeur: 40 }
  const salon = piece(1200, 1500)
  it('ne propose que des circuits qui tiennent dans le salon de Camille', () => {
    const p = proposer(inv, cat, { ...reglages, piece: salon })
    expect(p.length).toBeGreaterThanOrEqual(3)
    for (const x of p) {
      const pose = placer(x.circuit, cat, salon, 40)
      expect(pose, x.etiquette).not.toBeNull()
      expect(voieLibre(x.circuit, salon, pose!)).toBe(true)
    }
    // Sans pièce, le solveur propose aussi des circuits plus grands que le salon.
    expect(proposer(inv, cat, reglages).some((x) => placer(x.circuit, cat, salon, 40) === null)).toBe(true)
  })
  it('évite le meuble posé au milieu du salon', () => {
    const encombre = piece(1200, 1500, [{ x: 400, y: 550, largeur: 400, profondeur: 400 }])
    const sans = proposer(inv, cat, { ...reglages, piece: salon })
    const avec = proposer(inv, cat, { ...reglages, piece: encombre })
    for (const x of avec) expect(voieLibre(x.circuit, encombre, placer(x.circuit, cat, encombre, 40)!)).toBe(true)
    expect(avec.map((x) => x.circuit.id)).not.toEqual(sans.map((x) => x.circuit.id))
  })
  it('ne propose rien dans une pièce où rien ne tient', () => {
    expect(proposer(inv, cat, { ...reglages, piece: piece(350, 350) })).toEqual([])
  })
  it('dit pourquoi rien ne tient : les meubles, la taille de la pièce, ou la caisse', () => {
    const coupe = piece(1200, 1500, [{ x: 0, y: 300, largeur: 1200, profondeur: 900 }])
    expect(proposer(inv, cat, { ...reglages, piece: coupe })).toEqual([])
    expect(diagnostiquer(inv, cat, { ...reglages, piece: coupe })).toBe('meubles')
    expect(diagnostiquer(inv, cat, { ...reglages, piece: piece(350, 350) })).toBe('taille')
    expect(diagnostiquer(inv, cat, { ...reglages, piece: piece(350, 350, [{ x: 0, y: 0, largeur: 100, profondeur: 100 }]) })).toBe('taille')
    expect(diagnostiquer({ 'droite-longue': 4 }, cat, { ...reglages, piece: salon })).toBe('caisse')
  })
})
