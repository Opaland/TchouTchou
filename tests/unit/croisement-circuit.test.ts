import { describe, expect, it } from 'vitest'
import { compter, dejaPoses, emprise, longueurTotale, nombreDeRails, tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { croisement, enCircuit } from '../../src/domaine/croisement'
import { preparerDeuxTrains } from '../../src/domaine/deux-trains'
import { proposerEchange } from '../../src/domaine/echange'
import { compterPas, consigne, etapeAPoser, reprise } from '../../src/domaine/montage'
import { placerAutour } from '../../src/domaine/autour'
import { creerTrajet } from '../../src/domaine/trajet'
import { decoder, depuisFragment, encoder, versFragment } from '../../src/domaine/partage'
import { catalogue, COFFRETS, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { assainir } from '../../src/domaine/sauvegarde'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { resigner, signature } from '../../src/domaine/signature'
import { proposer, type OptionsSolveur } from '../../src/domaine/solveur'
import { compacter, relire } from '../../src/etat/lot'
import { defautsDeMontage, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'
import { piecesPosees } from '../../src/babylon/voie'
import * as THREE from 'three'
import { ouvrages } from '../../src/trois/ouvrages'
import { refusDeJouer } from '../../src/jeu/domaine/libre'

const cat = indexer(catalogue(COTES_DEFAUT))
const CINQUANTE = COFFRETS.find((c) => c.id === 'lillabo-50')!.contenu
const c = enCircuit(croisement(cat, CINQUANTE)!)
const Y = ['aiguillage-y', 'aiguillage-y-boutons']
const codes = (x: Circuit, largeur = 40) => defautsDeMontage(x, cat, largeur).map((p) => p.code)
const options: OptionsSolveur = { graine: 1, essais: 800, nombre: 6, largeur: 40 }

describe('le croisement en Y, dit comme un circuit', () => {
  it('se monte avec le coffret de 50 rails : il se referme, et aucune voie n’en gêne une autre', () => {
    expect(valider(c, cat, CINQUANTE, { tol: TOLERANCE_DEFAUT, largeur: 40 })).toEqual({ ok: true, problemes: [] })
  })

  it('compte chaque Y une fois, bien que le train y passe deux fois', () => {
    expect(c.elements.filter((e) => Y.includes(e.piece))).toHaveLength(4)
    expect(compter(c)).toEqual(croisement(cat, CINQUANTE)!.besoin)
    expect(nombreDeRails(c.elements)).toBe(Object.values(compter(c)).reduce((s, n) => s + n, 0))
  })

  it('se trouve encore avec des rails un peu plus longs ou un peu plus courts (issue 895)', () => {
    for (const rayon of [180, 190, 200, 210, 220]) {
      for (const [droiteLongue, droiteCourte] of [[200, 140], [205, 146], [216, 150]] as const) {
        const k = indexer(catalogue({ ...COTES_DEFAUT, rayon, droiteLongue, droiteCourte }))
        const x = croisement(k, CINQUANTE)
        expect(x, `${rayon} / ${droiteLongue} / ${droiteCourte}`).not.toBeNull()
        expect(defautsDeMontage(enCircuit(x!), k, 40)).toEqual([])
      }
    }
  })

  it('dans un Y le train change de côté, et il repasse au même endroit dans l’autre sens', () => {
    const t = creerTrajet(c, cat)
    const longs = c.elements.map((_, i) => longueurTotale({ ...c, elements: c.elements.slice(0, i) }, cat))
    const retour = c.elements.findIndex((e, i) => i > 1 && Y.includes(e.piece))
    const [aller, apres] = [0, retour].map((i) => [t.a(longs[i]!), t.a(longs[i + 2]! - 0.01)] as const)
    // La voie du bas d'un côté, celle du haut de l'autre : il a traversé.
    expect(aller![1].y - aller![0].y).toBeCloseTo(41, 0)
    expect(apres![1].y - apres![0].y).toBeCloseTo(41, 0)
    // Les deux passages se coupent au milieu des Y, au jeu des boucles près.
    const milieux = [longs[1]!, longs[retour + 1]!].map((d) => t.a(d))
    expect(Math.hypot(milieux[0]!.x - milieux[1]!.x, milieux[0]!.y - milieux[1]!.y)).toBeLessThanOrEqual(8)
    // Et le train ne saute nulle part.
    for (let d = 0; d < t.total; d += 5) expect(Math.hypot(t.a(d).x - t.a(d + 5).x, t.a(d).y - t.a(d + 5).y)).toBeLessThanOrEqual(8.1)
  })

  it('un Y mal placé, un seul Y ou un Y de trop ne se monte pas', () => {
    const sans = (i: number) => ({ ...c, elements: c.elements.filter((_, k) => k !== i) })
    expect(codes(sans(0))).toContain('croisement')
    const debut = c.elements.slice(0, 2)
    expect(codes({ ...c, elements: [...debut, ...debut, ...debut] })).toContain('croisement')
    // Bien quatre Y, mais la boucle de droite n'y revient pas.
    const change = c.elements.map((e, i): Element => (i === 2 ? { piece: 'droite-courte' } : e))
    expect(codes({ ...c, elements: change })).toContain('croisement')
  })

  it('un vrai chevauchement ailleurs se voit toujours', () => {
    // Une boucle serrée qui se mord, à la place de la boucle de gauche.
    const fin = c.elements.findIndex((e, i) => i > 1 && Y.includes(e.piece)) + 2
    const tour = Array.from({ length: 8 }, (): Element => ({ piece: 'courbe-grande', sens: 1 }))
    expect(codes({ ...c, elements: [...c.elements.slice(0, fin), ...tour, ...c.elements.slice(fin)] })).toContain('croisement')
  })

  it('des voies mesurées plus larges ne le font pas passer pour impossible', () => {
    expect(codes(c, 45)).toEqual([])
  })
})

describe('le croisement gardé, partagé, rouvert', () => {
  it('un lien le rend tel quel', () => {
    expect(depuisFragment(versFragment(c))!.elements).toEqual(c.elements)
    expect(decoder(encoder(c))).toEqual(c.elements)
  })

  it('un Y pris tout droit garde sa lettre d’avant : les anciens liens et circuits gardés ne changent pas', () => {
    expect(encoder({ id: '', nom: '', elements: [{ piece: 'aiguillage-y-boutons' }, { piece: 'aiguillage-y' }] })).toBe('HF')
    expect(decoder('HF')).toEqual([{ piece: 'aiguillage-y-boutons' }, { piece: 'aiguillage-y' }])
    expect(compter({ id: '', nom: '', elements: decoder('HFHF')! })).toEqual({ 'aiguillage-y': 2, 'aiguillage-y-boutons': 2 })
  })

  it('sa signature ne change ni en miroir, ni d’un autre départ, ni à la relecture', () => {
    const miroir = { ...c, elements: c.elements.map((e): Element => (e.sens ? { ...e, sens: e.sens === 1 ? -1 : 1 } : e)) }
    const tourne = { ...c, elements: [...c.elements.slice(5), ...c.elements.slice(0, 5)] }
    expect(signature(miroir)).toBe(c.id)
    expect(signature(tourne)).toBe(c.id)
    expect(resigner(c.id)).toBe(c.id)
    // Écrit autrement, il se monte toujours.
    for (const x of [miroir, tourne, { ...c, elements: decoder(c.id)! }]) expect(codes(x)).toEqual([])
  })

  it('gardé sur l’appareil et dans une copie, il revient entier', () => {
    const donnees = assainir({ favoris: [{ circuit: c, ajoute: 1 }], ecartes: [c], dejaVus: [c.id], inventaire: CINQUANTE })
    expect(donnees.favoris[0]!.circuit.elements).toEqual(c.elements)
    expect(donnees.dejaVus).toEqual([c.id])
    const lue = lireCopie(ecrireCopie(donnees, 1), 1)
    expect(lue.ok && lue.donnees.favoris[0]!.circuit.elements).toEqual(c.elements)
  })
})

describe('le croisement parmi les idées', () => {
  const lot = proposer(CINQUANTE, cat, options)
  const lui = lot.find((p) => p.famille === 'croisement')

  it('la caisse le permet : il est dans le premier lot, une fois, avec le bon compte de rails', () => {
    for (const graine of [1, 2, 3, 4]) expect(proposer(CINQUANTE, cat, { ...options, graine }).filter((p) => p.famille === 'croisement')).toHaveLength(1)
    expect(lui).toMatchObject({ etiquette: 'Le croisement', rails: 30, pieces: 30, difficulte: 3, avecPont: false })
    expect(lot).toHaveLength(6)
    expect(lui!.restantes['aiguillage-y']).toBe(1)
    expect(relire(JSON.parse(JSON.stringify(compacter(lot))))!.find((p) => p.famille === 'croisement')!.circuit).toEqual(lui!.circuit)
  })

  it('sans les deux Y, ou sans de quoi faire les boucles, il n’est pas proposé', () => {
    const manques: Inventaire[] = [{ 'aiguillage-y': 0 }, { 'aiguillage-y-boutons': 0 }, { 'droite-54-trous': 0 }, { 'courbe-petite': 0 }]
    for (const m of manques) expect(proposer({ ...CINQUANTE, ...m }, cat, options).some((p) => p.famille === 'croisement')).toBe(false)
  })

  it('déjà montré, il laisse sa place ; il revient quand il n’y a plus rien d’autre', () => {
    expect(proposer(CINQUANTE, cat, { ...options, graine: 2, dejaVus: [c.id] }).some((p) => p.famille === 'croisement')).toBe(false)
    // Juste de quoi le monter : peu d'autres circuits.
    const juste = compter(c)
    const vus: string[] = []
    let revenu = false
    for (let graine = 1; graine <= 60 && !revenu; graine++) {
      const suite = proposer(juste, cat, { ...options, essais: 200, graine, dejaVus: vus })
      revenu = suite.some((p) => p.famille === 'croisement' && p.dejaVue)
      for (const p of suite) if (!vus.includes(p.circuit.id)) vus.push(p.circuit.id)
    }
    expect(revenu).toBe(true)
  })

  it('écarté par la famille, il ne revient pas, même si la caisse en donne un autre', () => {
    const autre = { ...CINQUANTE, 'droite-240': 0 }
    expect(enCircuit(croisement(cat, autre)!).id).not.toBe(c.id)
    expect(proposer(autre, cat, { ...options, ecartes: [c.id] }).some((p) => p.famille === 'croisement')).toBe(false)
    // Même quand il reste de la place dans le lot, et que celui de cette caisse n'a pas la même écriture.
    const juste = compter(c)
    const autreId = enCircuit(croisement(cat, autre)!).id
    const vus: string[] = []
    for (let graine = 1; graine <= 12; graine++) {
      const suite = proposer(juste, cat, { ...options, essais: 200, graine, dejaVus: vus, ecartes: [autreId] })
      expect(suite.some((p) => p.famille === 'croisement')).toBe(false)
      for (const p of suite) if (!vus.includes(p.circuit.id)) vus.push(p.circuit.id)
    }
  })

  it('les pièces à part de la caisse ne le chassent pas du lot', () => {
    const riche = { ...CINQUANTE, 'passage-a-niveau': 1, 'clochette-brio': 1, 'pont-arcs': 1, 'grand-pont': 1, rampe: 4, tunnel: 1, pilier: 6, 'aiguillage-gauche': 1, 'aiguillage-droit': 1 }
    for (let graine = 1; graine <= 8; graine++) expect(proposer(riche, cat, { ...options, graine }).filter((p) => p.famille === 'croisement')).toHaveLength(1)
  })

  it('l’idée qui fait le tour d’un meuble ne le chasse pas non plus', () => {
    const piece = { largeur: 4000, profondeur: 3500, meubles: [{ id: 'm1', genre: 'table' as const, x: 1500, y: 1500, largeur: 1200, profondeur: 400 }] }
    // Deux paires de Y : une autre idée les emploie aussi, et rien d'autre ne retiendrait le croisement.
    const caisse = { ...CINQUANTE, 'aiguillage-y': 2, 'aiguillage-y-boutons': 2, 'droite-longue': 8 }
    for (let graine = 1; graine <= 6; graine++) {
      const idees = proposer(caisse, cat, { ...options, graine, piece })
      expect(idees.filter((p) => p.famille === 'croisement'), `graine ${graine}`).toHaveLength(1)
      expect(idees.some((p) => placerAutour(p.circuit, cat, piece, 40)), `graine ${graine}`).toBe(true)
    }
  })

  it('« Je veux… » et la place au sol comptent pour lui aussi', () => {
    expect(proposer({ ...CINQUANTE, rampe: 2, tunnel: 1, pilier: 4 }, cat, { ...options, voulu: { rampe: 2 } }).some((p) => p.famille === 'croisement')).toBe(false)
    expect(proposer(CINQUANTE, cat, { ...options, espace: { largeur: 1200, profondeur: 1200 } }).some((p) => p.famille === 'croisement')).toBe(false)
  })
})

describe('le croisement, pièce par pièce', () => {
  /** Les rangs que le guide montre, l'un après l'autre. */
  const suite = (x: Circuit) => {
    const rangs = []
    for (let i = etapeAPoser(x.elements, 0); i < x.elements.length; i = etapeAPoser(x.elements, i + 1)) rangs.push(i)
    return rangs
  }

  it('le guide fait poser chaque rail une fois, et son compte tombe juste', () => {
    const rangs = suite(c)
    expect(rangs).toHaveLength(30)
    expect(rangs.map((i) => compterPas(c, cat, CINQUANTE, i).numero)).toEqual(rangs.map((_, k) => k + 1))
    expect(compterPas(c, cat, CINQUANTE, 0).total).toBe(30)
    const poses: Inventaire = {}
    for (const i of rangs) poses[c.elements[i]!.piece] = (poses[c.elements[i]!.piece] ?? 0) + 1
    expect(poses).toEqual(compter(c))
  })

  it('l’ordre se monte : chaque rail touche un rail déjà posé', () => {
    const { poses, fin } = tracer(c, cat)
    const bouts = suite(c).map((i) => [poses[i]!, poses[i + 1] ?? fin])
    bouts.slice(1).forEach(([debut], k) => {
      // Un Y a deux voies à son bout large : la seconde boucle part de celle que rien ne prolonge encore, à 41 mm.
      const loin = Math.min(...bouts.slice(0, k + 1).flat().map((p) => Math.hypot(p!.x - debut!.x, p!.y - debut!.y)))
      expect(loin).toBeLessThanOrEqual(49)
    })
  })

  it('les deux Y d’abord, par leur bout étroit ; puis on dit où repart la seconde boucle', () => {
    const [un, deux] = suite(c)
    expect(c.elements[un!]!.piece).toBe('aiguillage-y')
    expect(consigne(c, cat, un!)).toBe('Y à un bouton : pose-le le premier.')
    expect(consigne(c, cat, deux!)).toBe('Y à deux boutons : emboîte les deux bouts étroits.')
    const reprend = suite(c).find((i, k) => k > 0 && i !== suite(c)[k - 1]! + 1)!
    expect(consigne(c, cat, deux! + 1)).toBe('Très grande droite : voie de gauche du Y.')
    expect(consigne(c, cat, reprend)).toBe('Très grande droite : voie de droite de l’autre Y.')
    // Le dernier rail de chaque boucle.
    expect(consigne(c, cat, reprend - 3)).toBe('Droite courte : rejoins le Y.')
    expect(consigne(c, cat, c.elements.length - 1)).toBe('Droite courte : rejoins le Y.')
  })

  it('le côté annoncé au départ de chaque boucle est celui du plan, en miroir aussi ; dix mots au plus', () => {
    const miroir = (x: Circuit): Circuit => ({ ...x, elements: x.elements.map((e): Element => (e.sens ? { ...e, sens: e.sens === 1 ? -1 : 1 } : e)) })
    const caisses = [CINQUANTE, { ...CINQUANTE, 'droite-240': 0 }, { ...CINQUANTE, 'droite-240': 0, 'droite-longue': 2 }, { 'droite-108': 40, 'droite-54-trous': 2, 'droite-54-tenons': 2 }]
    // Et des boucles qui partent d'un Y, ou y reviennent, par une courbe ou par le nom le plus long.
    const bords = (['courbe-grande', 'droite-54-tenons'] as const).map((piece): Circuit => {
      const bord: Element = piece === 'courbe-grande' ? { piece, sens: -1 } : { piece }
      const [y, z] = [c.elements.slice(0, 2), c.elements.slice(15, 17)]
      return { ...c, elements: [...y, bord, { piece: 'droite-courte' }, bord, ...z, bord, { piece: 'droite-courte' }, bord] }
    })
    const tous = [...caisses.map((k) => enCircuit(croisement(cat, k)!)), ...bords]
    for (const x of [...tous, ...tous.map(miroir)]) {
      const { poses } = tracer(x, cat)
      const cotes: string[] = []
      suite(x).forEach((i) => {
        const dit = consigne(x, cat, i)
        expect(dit.split(/\s+/).filter((m) => m !== ':').length, dit).toBeLessThanOrEqual(10)
        const avant = x.elements[i - 1]
        if (!avant || !Y.includes(avant.piece) || Y.includes(x.elements[i]!.piece)) return
        // On est entré dans ce Y par son bout étroit, sur son axe : le rail part à gauche ou à droite de cet axe.
        const axe = poses[i - 1]!
        const cap = (poses[i]!.cap * Math.PI) / 180
        const ecart = -(poses[i]!.x - axe.x) * Math.sin(cap) + (poses[i]!.y - axe.y) * Math.cos(cap)
        expect(Math.abs(ecart)).toBeCloseTo(20.5, 0)
        const cote = ecart > 0 ? 'gauche' : 'droite'
        expect(dit).toMatch(new RegExp(`(de|à) ${cote} (du Y|de l’autre Y)`))
        cotes.push(cote)
      })
      expect(cotes).toHaveLength(2)
    }
  })

  it('reculer saute aussi les Y déjà posés, et un guide laissé en route reprend au bon rail', () => {
    const rangs = suite(c)
    for (let k = 1; k < rangs.length; k++) expect(etapeAPoser(c.elements, rangs[k]! - 1, true)).toBe(rangs[k - 1])
    const lu = assainir({ montage: { circuit: encoder(c), etape: rangs[20], absentes: [3] } }).montage
    expect(reprise(lu, c)).toEqual({ etape: rangs[20], absentes: [3] })
  })

  it('un Y ne s’échange pas ; une droite s’échange, et le circuit se monte encore', () => {
    const riche = { ...CINQUANTE, 'droite-72': 9, 'droite-108': 9, 'droite-longue': 9, 'droite-courte': 9 }
    c.elements.forEach((e, i) => {
      const x = proposerEchange(c, cat, i, riche, new Set())
      if (Y.includes(e.piece)) expect(x).toBeNull()
      else if (x) expect(codes({ ...c, elements: x.elements })).toEqual([])
    })
    expect(c.elements.some((e, i) => e.piece === 'droite-longue' && proposerEchange(c, cat, i, riche, new Set()))).toBe(true)
  })

  it('le relief dessine chaque Y une fois, sur l’axe du croisement', () => {
    const y = piecesPosees(c, cat).filter((p) => p.habit.startsWith('y-'))
    expect(y.map((p) => [p.habit, Math.round(p.pose.x), p.pose.y, p.croise])).toEqual([
      ['y-un', 72, 20.5, true],
      ['y-deux', 216, 20.5, true],
    ])
    expect(dejaPoses(c.elements).size).toBe(2)
    // L'ancienne vue en relief aussi : deux Y, pas quatre l'un dans l'autre.
    expect(ouvrages(c, cat, 40, [], [], new THREE.MeshBasicMaterial()).map((o) => o.sorte).filter((x) => x.startsWith('y-'))).toEqual(['y-un', 'y-deux'])
  })

  it('se pilote dans le jeu', () => {
    expect(refusDeJouer(c, cat)).toBeNull()
    expect(emprise(c, cat).largeur).toBeGreaterThan(1500)
  })

  it('deux trains à la fois n’y roulent pas avec le moteur ordinaire : ils se heurteraient aux Y', () => {
    expect(preparerDeuxTrains(c, cat, 40, { locomotive: 2, wagon: 0, voiture: 0 } as never, ['electrique', 'electrique'] as never)).toEqual({ possible: false, raison: 'croisement' })
  })
})
