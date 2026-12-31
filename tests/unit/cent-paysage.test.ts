import { describe, expect, it } from 'vitest'
import type { Mesh, MeshStandardMaterial } from 'three'
import { jouet } from '../../src/babylon/coffret'
import { construireDecor, FLOTTE, lointain } from '../../src/babylon/decors'
import { construireHabit } from '../../src/babylon/habits'
import type { Solide } from '../../src/babylon/solides'
import { tissu } from '../../src/babylon/voie'
import { emprise, tracer, type Circuit } from '../../src/domaine/circuit'
import { placerCoffret, type GenreJouet } from '../../src/domaine/coffret'
import { placerDecor } from '../../src/domaine/decor'
import { MAXIMA, poser, situer, type DecorPose } from '../../src/domaine/decor-pose'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { ranger } from '../../src/domaine/voisins'
import { creerCoffret } from '../../src/trois/coffret'
import { grossirCloche } from '../../src/vues/Plan2D'

// Lot « cent tickets », groupe paysage : les formes et les places, sans rien peindre.
const cat = indexer(catalogue(COTES_DEFAUT))
const LARGEUR = COTES_DEFAUT.largeur
const circuit = (code: string): Circuit => ({ id: code, nom: 'essai', elements: decoder(code)! })

/** Du plus bas au plus haut de ces solides, et leur emprise au sol. */
const bornes = (s: readonly Pick<Solide, 'positions'>[]) => {
  const axe = (k: number) => s.flatMap((x) => x.positions.filter((_, i) => i % 3 === k))
  const [x, y, z] = [axe(0), axe(1), axe(2)]
  const de = (l: number[]) => ({ min: Math.min(...l), max: Math.max(...l) })
  return { x: de(x), y: de(y), z: de(z) }
}
const nappes = (s: readonly Solide[], couleur: string) => s.filter((x) => x.matiere.couleur === couleur)

describe('les formes du paysage', () => {
  it('l’enclos de la ferme tient sur des poteaux plantés dans l’herbe, un à chaque coin', () => {
    const coins = [[-10, -40], [70, -40], [-10, 30], [70, 30]] as const
    const { fixe } = construireDecor({ genre: 'ferme', variante: 0 })
    for (const [x, z] of coins) {
      const poteaux = fixe.map((s) => bornes([s])).filter((b) => b.x.max - b.x.min < 8 && b.z.max - b.z.min < 8 && b.x.min <= x && b.x.max >= x && b.z.min <= z && b.z.max >= z)
      expect(poteaux.map((b) => b.y.min), `${x}, ${z}`).toEqual([0])
      expect(poteaux[0]!.y.max).toBeGreaterThan(9)
    }
  })

  it('l’eau de l’étang passe un bon millimètre au-dessus de la berge, sous les canards', () => {
    const { fixe } = construireDecor({ genre: 'etang', variante: 0 })
    const berge = bornes(nappes(fixe, '#d9c79a')).y.max
    const eau = bornes(fixe.filter((s) => s.matiere.sorte === 'eau')).y.max
    expect(eau - berge).toBeGreaterThanOrEqual(1)
    // Le nénuphar reste au-dessus de l'eau, et le canard y trempe à peine.
    expect(bornes(nappes(fixe, '#5fb060')).y.max).toBeGreaterThan(eau + 0.5)
    expect(FLOTTE).toBeLessThanOrEqual(eau)
    expect(eau - FLOTTE).toBeLessThan(1.5)
  })

  it('un bouquet est posé sur ses feuilles, et chaque fleur a un cœur d’une autre couleur', () => {
    for (let v = 0; v < 5; v++) {
      const { fixe } = construireDecor({ genre: 'fleurs', variante: v })
      const feuilles = nappes(fixe, '#4f9a4a')
      expect(feuilles).toHaveLength(1)
      expect(bornes(feuilles).y.min).toBeLessThanOrEqual(0)
      const fleurs = fixe.filter((s) => s !== feuilles[0])
      expect(fleurs).toHaveLength(12)
      for (let i = 0; i < 12; i += 2) {
        const [petales, coeur] = [fleurs[i]!, fleurs[i + 1]!]
        expect(coeur.matiere.couleur).not.toBe(petales.matiere.couleur)
        expect(bornes([coeur]).y.max).toBeGreaterThan(bornes([petales]).y.max)
      }
    }
  })

  it('autour d’un petit circuit, aucune colline ne monte sur un arbre', () => {
    const petit = circuit('GGGGGGGG')
    const e = emprise(petit, cat, LARGEUR)
    const taille = Math.max(e.largeur, e.profondeur)
    const milieu = { x: e.minX + e.largeur / 2, y: e.minY + e.profondeur / 2 }
    // Le coin le plus lointain où le paysage pose un arbre, feuillage compris.
    const loin = Math.max(...placerDecor(petit, cat, LARGEUR).map((d) => Math.hypot(d.x - milieu.x, d.y - milieu.y) + d.rayon))
    const pire = Math.hypot(taille / 2 + 230, taille / 2 + 230)
    for (const s of lointain(taille).slice(0, 9)) {
      const pres = Math.min(...Array.from({ length: s.positions.length / 3 }, (_, i) => (s.positions[3 * i + 1]! > 1 ? Math.hypot(s.positions[3 * i]!, s.positions[3 * i + 2]!) : Infinity)))
      expect(pres).toBeGreaterThan(Math.max(loin, pire))
    }
  })

  it('sur l’herbe, une rivière passe sous le petit pont à arcs ; en hauteur, non', () => {
    const [bas, haut] = [construireHabit('pont-arcs', 210, LARGEUR, 12, false, true), construireHabit('pont-arcs', 210, LARGEUR, 12)]
    const eau = bornes(nappes(bas, '#4aa3d8'))
    expect(eau.y.max).toBeLessThan(4)
    // Elle se voit des deux côtés de la voie, sans dépasser le bout du pont.
    expect(eau.z.min).toBeLessThan(-60)
    expect(eau.z.max).toBeGreaterThan(60)
    expect(eau.x.max).toBeLessThan(105)
    expect(nappes(haut, '#4aa3d8')).toEqual([])
    // Et rien n'y pousse : ni arbre, ni maison, ni jouet.
    const pont = circuit('LAGGGGLKGGGG')
    const rang = pont.elements.findIndex((x) => cat.get(x.piece)?.habit === 'pont-arcs')
    expect(rang).toBeGreaterThanOrEqual(0)
    const p = tracer(pont, cat).poses[rang]!
    const long = cat.get('pont-arcs')!.longueur!
    const cap = (p.cap * Math.PI) / 180
    const milieu = { x: p.x + (Math.cos(cap) * long) / 2, y: p.y + (Math.sin(cap) * long) / 2 }
    const decor = placerDecor(pont, cat, LARGEUR).filter((d) => d.genre !== 'tunnel' && d.genre !== 'passage')
    for (const d of [...decor, ...placerCoffret(pont, cat, LARGEUR, decor)]) {
      const [dx, dy] = [d.x - milieu.x, d.y - milieu.y]
      const le = Math.abs(dx * Math.cos(cap) + dy * Math.sin(cap))
      const travers = Math.abs(-dx * Math.sin(cap) + dy * Math.cos(cap))
      expect(le > long * 0.33 || travers > 95, `${d.genre} en ${d.x}, ${d.y}`).toBe(true)
    }
  })
})

describe('les jouets', () => {
  const GENRES: GenreJouet[] = ['grue', 'eglise', 'boutique', 'voiture', 'camion', 'bus', 'promeneurs', 'sapin', 'boule', 'feu', 'banc']
  it('aucun ne prend le rouge du pont ni le bleu des piliers, sauf les pompiers', () => {
    const teintes = (genre: GenreJouet, variante: number) => jouet({ genre, variante, x: 0, y: 0, cap: 0, rayon: 40 }).map((s) => s.matiere.couleur)
    for (const genre of GENRES) for (let v = 0; v < 5; v++) for (const t of ['#d63a2f', '#2a5fb0']) expect(teintes(genre, v), `${genre} ${v}`).not.toContain(t)
    expect(teintes('pompiers', 0)).toContain('#d63a2f')
  })

  it('leurs fenêtres s’allument la nuit et s’éteignent le jour', () => {
    const huit = circuit('MLNDDCDDCDDCCCLGGCGGCGG')
    const c = creerCoffret(huit, cat, LARGEUR, placerDecor(huit, cat, LARGEUR))
    const matieres = c.groupe.children.map((o) => (o as Mesh).material as MeshStandardMaterial)
    const allumees = () => matieres.filter((m) => m.emissiveIntensity > 0 && m.emissive.getHex() > 0).length
    expect(allumees()).toBe(0)
    c.definirNuit(true)
    // Les vitres seulement : le bois ne brille pas.
    expect(allumees()).toBe(1)
    expect(matieres.length).toBeGreaterThan(1)
    c.definirNuit(false)
    expect(allumees()).toBe(0)
  })
})

describe('un très grand circuit', () => {
  it('le rail le plus proche se trouve sans lire toute la voie, et c’est le bon', () => {
    let lus = 0
    const point = (x: number, y: number) => ({ get x() { return lus++, x }, y })
    const points = Array.from({ length: 4000 }, (_, i) => point(1500 * Math.cos(i / 90) * (1 + (i % 7) / 9), 2400 * Math.sin(i / 90)))
    const v = ranger(points)
    const force = (x: number, y: number) => Math.min(...points.map((p) => (p.x - x) ** 2 + (p.y - y) ** 2))
    const questions = Array.from({ length: 60 }, (_, i) => [((i * 733) % 5000) - 2500, ((i * 391) % 6000) - 3000] as const)
    lus = 0
    const trouves = questions.map(([x, y]) => v.proche(x, y))
    expect(lus / questions.length).toBeLessThan(points.length / 10)
    trouves.forEach((d, i) => expect(d).toBe(force(...questions[i]!)))
    expect(v.proche(0, 9000, 100)).toBe(Infinity)
  })

  it('sa voie pèse moins de la moitié de celle dessinée finement', () => {
    const parPiece = (c: Circuit) => tissu(c, cat, LARGEUR).indices.length / 3 / c.elements.length
    // La même forme, trop petite pour être simplifiée.
    const fin = parPiece(circuit('LGLGLGM'.repeat(10)))
    expect(parPiece(circuit('LGLGLGM'.repeat(60)))).toBeLessThan(fin / 2)
  })

  it('sur sa carte, la clochette grossit moins que le reste, et ne mord pas sur la voie d’à côté', () => {
    const m = { x: 0, y: 0, cap: 0 }
    const seule = grossirCloche(m, 0, [], 200, LARGEUR, 25)
    expect(seule).toBeLessThanOrEqual(6)
    expect(grossirCloche(m, 0, [], 20, LARGEUR, 3)).toBe(3)
    // Une voie passe à sa droite, à 150 mm.
    const voisine = Array.from({ length: 40 }, (_, i) => ({ x: i * 12 - 240, y: -150, z: 0, cap: 0, element: 90, t: 0 }))
    const k = grossirCloche(m, 0, voisine, 200, LARGEUR, 5)
    expect(LARGEUR / 2 + 2.5 * 0.56 * LARGEUR * k).toBeLessThan(150 - LARGEUR / 2)
    // De l'autre côté, elle ne gêne pas.
    expect(grossirCloche(m, 0, voisine.map((p) => ({ ...p, y: 150 })), 200, LARGEUR, 5)).toBe(5)
  })
})

describe('« Décorer »', () => {
  it('« Il n’y a plus de place » ne se dit pas tant qu’il en reste, même en touchant toujours le même coin', () => {
    for (const code of ['GGGGGGGG', 'CCCCCCCC', 'LGGGGLGGGG']) {
      const c = circuit(code)
      const e = emprise(c, cat, LARGEUR)
      for (const ou of [{ x: e.minX - 400, y: e.maxY + 400 }, { x: e.minX - 400, y: (e.minY + e.maxY) / 2 }]) {
        let liste: DecorPose[] = []
        for (let i = 0; i < MAXIMA.arbre; i++) liste = poser(liste, 'arbre', ou, c, cat, LARGEUR) ?? liste
        expect(liste, code).toHaveLength(MAXIMA.arbre)
        // Et ils se voient tous.
        expect(situer(liste, c, cat, LARGEUR), code).toHaveLength(MAXIMA.arbre)
      }
    }
  })
})
