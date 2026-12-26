import { describe, expect, it } from 'vitest'
import { echantillonner, type Circuit, type Element } from '../../src/domaine/circuit'
import {
  ajouterMeuble, assainirPiece, MEUBLES_MAX, phrasePose, placer, poser, redimensionner, reglerMeuble, retirerMeuble,
  type Meuble, type Piece, type PoseCircuit,
} from '../../src/domaine/piece'
import { catalogue, COTES_DEFAUT, indexer, inventaireDepuisCoffrets } from '../../src/domaine/pieces'
import { assainir } from '../../src/domaine/sauvegarde'
import { diagnostiquer, proposer } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const L: Element = { piece: 'droite-longue' }
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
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
function voieLibre(c: Circuit, p: Piece, pose: PoseCircuit, largeur = 40): boolean {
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
  it('reste rapide dans le pire cas : grande pièce encombrée où rien ne tient', () => {
    const meubles = []
    for (let i = 0; i < 12; i++) meubles.push({ x: 200 + (i % 4) * 700, y: 200 + Math.floor(i / 4) * 700, largeur: 400, profondeur: 400 })
    const p = piece(3000, 2300, meubles)
    const debut = performance.now()
    for (let i = 0; i < 20; i++) expect(placer(ovale, cat, p, 40)).toBeNull()
    expect((performance.now() - debut) / 20).toBeLessThan(40)
  })
})

describe('phrase de pose', () => {
  it('ne dit rien quand le circuit est posé tel quel', () => expect(phrasePose(0)).toBeNull())
  it('dit le quart de tour, le demi-tour et le biais', () => {
    expect(phrasePose(90)).toContain('quart de tour')
    expect(phrasePose(270)).toContain('quart de tour')
    expect(phrasePose(180)).toContain('demi-tour')
    expect(phrasePose(45)).toContain('biais')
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
  const stock = { 'courbe-grande': 16, 'droite-longue': 10 }
  const opt = { tol: TOLERANCE_DEFAUT, largeur: 40 }
  const codes = (p: Piece) => valider(ovale, cat, stock, { ...opt, piece: p }).problemes.map((x) => x.code)
  it('accepte un circuit qui tient tourné, refuse celui que le meuble coupe', () => {
    expect(codes(piece(500, 900))).toEqual([])
    expect(codes(piece(500, 500))).toEqual(['trop-grand'])
    expect(codes(piece(900, 500, [{ x: 375, y: 50, largeur: 150, profondeur: 400 }]))).toEqual(['trop-grand'])
  })

  const inv = inventaireDepuisCoffrets({ 'lillabo-50': 1 })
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
