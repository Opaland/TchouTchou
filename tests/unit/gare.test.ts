import { describe, expect, it } from 'vitest'
import { echantillonner, type Circuit, type Element } from '../../src/domaine/circuit'
import { creerParcours } from '../../src/domaine/conduite'
import { placerDecor } from '../../src/domaine/decor'
import { retrouver, APPROCHE, aQuai, arretEnGare, avancerVoyage, debutVoyage, ecartAuQuai, passages, QUAI, vitesseVersLeQuai } from '../../src/domaine/gare'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'

const cat = indexer(catalogue(COTES_DEFAUT))
const G: Element = { piece: 'courbe-grande', sens: 1 }
const L: Element = { piece: 'droite-longue' }
const rond: Circuit = { id: 'r', nom: 'Rond', elements: Array<Element>(8).fill(G) }
const stade: Circuit = { id: 's', nom: 'Stade', elements: [L, G, G, G, G, L, G, G, G, G] }
const LARGEUR = COTES_DEFAUT.largeur

describe('la gare se pose le long de la voie', () => {
  it('sur une droite quand il y en a une, quai tourné vers les rails', () => {
    const gare = placerDecor(stade, cat, LARGEUR).find((d) => d.genre === 'gare')!
    expect(arretEnGare(stade, cat, placerDecor(stade, cat, LARGEUR))).not.toBeNull()
    // À une demi-voie plus le recul de la gare de l'axe : collée à la voie, jamais dessus.
    expect(Math.abs(gare.y) > 60 || Math.abs(gare.x) > 60).toBe(true)
  })
  it('derrière la voie pour qui regarde le circuit de face : le quai et ses voyageurs sont tournés vers nous', () => {
    for (const c of [stade, rond]) {
      const gare = placerDecor(c, cat, LARGEUR).find((d) => d.genre === 'gare')!
      const voie = echantillonner(c, cat, 6)
      const pres = voie.reduce((a, p) => (Math.hypot(p.x - gare.x, p.y - gare.y) < Math.hypot(a.x - gare.x, a.y - gare.y) ? p : a))
      // Le spectateur est du côté des y négatifs : la gare est plus loin de lui que sa voie.
      expect(gare.y).toBeGreaterThan(pres.y + 50)
    }
  })
  it('le long d’une courbe quand le circuit n’a pas de droite : un rond a aussi sa gare où s’arrêter', () => {
    expect(arretEnGare(rond, cat, placerDecor(rond, cat, LARGEUR))).not.toBeNull()
  })
  it('l’arrêt est un endroit de la voie, entre 0 et la longueur du tour', () => {
    const tour = 2 * Math.PI * COTES_DEFAUT.rayon
    const arret = arretEnGare(rond, cat, placerDecor(rond, cat, LARGEUR))!
    expect(arret).toBeGreaterThanOrEqual(0)
    expect(arret).toBeLessThan(tour + 1)
  })
  it('le long d’une courbe, la gare recule un peu plus : la voie tourne autour d’elle et son quai droit ne mord pas le rail', () => {
    const gare = placerDecor(rond, cat, LARGEUR).find((d) => d.genre === 'gare')!
    const pres = Math.min(...echantillonner(rond, cat, 3).map((p) => Math.hypot(p.x - gare.x, p.y - gare.y)))
    // Demi-voie, marge, emprise de la gare, et la flèche de la courbe sur la longueur du quai.
    expect(pres).toBeGreaterThanOrEqual(LARGEUR / 2 + 6 + 62 + 11)
  })
  it('l’arrêt est devant la gare dessinée : à cette distance du départ, la voie passe au ras de son quai', () => {
    for (const c of [stade, rond]) {
      const decor = placerDecor(c, cat, LARGEUR)
      const gare = decor.find((d) => d.genre === 'gare')!
      const ici = creerParcours(echantillonner(c, cat, 6)).position(arretEnGare(c, cat, decor)!)
      expect(Math.hypot(ici.x - gare.x, ici.y - gare.y), c.nom).toBeLessThan(105)
    }
  })
  it('la gare laisse sa place au tunnel, et ne borde jamais une voie en hauteur', () => {
    const decor = placerDecor(stade, cat, LARGEUR)
    const gare = decor.find((d) => d.genre === 'gare')!
    const tunnel = decor.find((d) => d.genre === 'tunnel')!
    expect(Math.hypot(gare.x - tunnel.x, gare.y - tunnel.y)).toBeGreaterThanOrEqual(gare.rayon + tunnel.rayon)
    // Une rampe, puis des courbes toutes en hauteur : posée au sol dans un coin, la gare n'a pas d'arrêt.
    for (const nombre of [2, 8]) {
      const perche: Circuit = { id: 'h', nom: 'Perché', elements: [{ piece: 'rampe', sens: 1 }, ...Array<Element>(nombre).fill(G), { piece: 'rampe', sens: -1 }] }
      expect(arretEnGare(perche, cat, placerDecor(perche, cat, LARGEUR)), `${nombre} courbes`).toBeNull()
    }
  })
  it('pas de voie, pas d’arrêt', () => {
    expect(arretEnGare({ id: 'v', nom: 'Vide', elements: [] }, cat, placerDecor({ id: 'v', nom: 'Vide', elements: [] }, cat, LARGEUR))).toBeNull()
  })
})

describe('l’écart au quai', () => {
  it('se compte par le plus court, devant ou derrière, d’un tour à l’autre', () => {
    expect(ecartAuQuai(100, 300, 1000)).toBe(-200)
    expect(ecartAuQuai(350, 300, 1000)).toBe(50)
    expect(ecartAuQuai(950, 50, 1000)).toBe(-100)
    expect(ecartAuQuai(2050, 950, 1000)).toBe(100)
  })
})

describe('les passages devant la gare', () => {
  it('se comptent quand la locomotive arrive au quai, puis à chaque tour', () => {
    // La gare est à 300 mm du départ, le tour fait 1000 mm.
    expect(passages(0, 300, 1000)).toBe(0)
    expect(passages(299, 300, 1000)).toBe(0)
    expect(passages(300, 300, 1000)).toBe(1)
    expect(passages(1299, 300, 1000)).toBe(1)
    expect(passages(1300, 300, 1000)).toBe(2)
    expect(passages(3800, 300, 1000)).toBe(4)
    expect(passages(500, 300, 0)).toBe(0)
  })
})

describe('les voyageurs', () => {
  const TOUR = 2000
  const ARRET = 500
  it('au départ, des voyageurs attendent sur le quai et personne n’est à bord', () => {
    const v = debutVoyage()
    expect(v.voyageurs).toBe(0)
    expect(v.attendent).toBeGreaterThan(0)
  })
  it('le train qui passe sans s’arrêter ne prend personne', () => {
    const v = avancerVoyage(debutVoyage(), ARRET, 150, ARRET, TOUR)
    expect(v).toEqual(debutVoyage())
  })
  it('arrêté le long du quai, tout le monde monte', () => {
    const depart = debutVoyage()
    const v = avancerVoyage(depart, ARRET + QUAI - 1, 0, ARRET, TOUR)
    expect(v.voyageurs).toBe(depart.attendent)
    expect(v.attendent).toBe(0)
    expect(v.montes).toBe(depart.attendent)
  })
  it('arrêté trop loin du quai, personne ne monte', () => {
    expect(avancerVoyage(debutVoyage(), ARRET + QUAI + 1, 0, ARRET, TOUR).voyageurs).toBe(0)
    expect(avancerVoyage(debutVoyage(), ARRET - QUAI - 1, 0, ARRET, TOUR).voyageurs).toBe(0)
  })
  it('rester à quai ne fait pas monter deux fois, et le quai reste vide tant que le train est là', () => {
    let v = avancerVoyage(debutVoyage(), ARRET, 0, ARRET, TOUR)
    const abord = v.voyageurs
    v = avancerVoyage(v, ARRET, 0, ARRET, TOUR)
    v = avancerVoyage(v, ARRET + 20, 40, ARRET, TOUR)
    expect(v.voyageurs).toBe(abord)
    expect(v.attendent).toBe(0)
  })
  it('une fois le train reparti, d’autres voyageurs arrivent sur le quai, un à trois', () => {
    let v = avancerVoyage(debutVoyage(), ARRET, 0, ARRET, TOUR)
    v = avancerVoyage(v, ARRET + 2 * QUAI + 1, 150, ARRET, TOUR)
    expect(v.attendent).toBeGreaterThanOrEqual(1)
    expect(v.attendent).toBeLessThanOrEqual(3)
    expect(v.montes).toBe(0)
  })
  it('personne ne monte dans un train qui roule encore, même tout doucement', () => {
    expect(avancerVoyage(debutVoyage(), ARRET, 5, ARRET, TOUR).voyageurs).toBe(0)
  })
  it('tant que le train reste à quai, l’écran garde le nombre de ceux qui viennent de monter', () => {
    let v = avancerVoyage(debutVoyage(), ARRET, 0, ARRET, TOUR)
    for (let i = 0; i < 5; i++) v = avancerVoyage(v, ARRET, 0, ARRET, TOUR)
    expect(v.montes).toBe(2)
  })
  it('ils ne sont pas toujours le même nombre à attendre : un, deux et trois se voient tous', () => {
    const vus = new Set<number>()
    let v = debutVoyage()
    for (let i = 0; i < 12; i++) {
      v = avancerVoyage(v, ARRET, 0, ARRET, TOUR)
      v = avancerVoyage(v, ARRET + 3 * QUAI, 150, ARRET, TOUR)
      vus.add(v.attendent)
    }
    expect([...vus].sort()).toEqual([1, 2, 3])
  })
  it('d’arrêt en arrêt le train se remplit, sans dépasser 999', () => {
    let v = debutVoyage()
    for (let i = 0; i < 5; i++) {
      v = avancerVoyage(v, ARRET, 0, ARRET, TOUR)
      v = avancerVoyage(v, ARRET + 3 * QUAI, 150, ARRET, TOUR)
    }
    expect(v.voyageurs).toBeGreaterThanOrEqual(6)
    v = avancerVoyage({ ...v, voyageurs: 998, attendent: 3 }, ARRET, 0, ARRET, TOUR)
    expect(v.voyageurs).toBe(999)
  })
})

describe('un long train à quai', () => {
  it('compte dès qu’une de ses voitures est devant le quai, pas seulement la locomotive', () => {
    expect(aQuai(QUAI + 250, 300)).toBe(true)
    expect(aQuai(QUAI + 250, 0)).toBe(false)
    expect(aQuai(QUAI + 301, 300)).toBe(false)
    expect(aQuai(-QUAI - 1, 300)).toBe(false)
    const v = avancerVoyage(debutVoyage(), 500 + QUAI + 200, 0, 500, 3000, 300)
    expect(v.voyageurs).toBeGreaterThan(0)
  })
  it('le quai ne se remplit à nouveau que lorsque la dernière voiture l’a quitté', () => {
    let v = avancerVoyage(debutVoyage(), 500, 0, 500, 3000, 300)
    v = avancerVoyage(v, 500 + 2 * QUAI + 100, 150, 500, 3000, 300)
    expect(v.attendent).toBe(0)
    v = avancerVoyage(v, 500 + 2 * QUAI + 301, 150, 500, 3000, 300)
    expect(v.attendent).toBeGreaterThan(0)
  })
})

describe('l’arrêt demandé juste avant la gare', () => {
  it('ne change rien loin de la gare, ni une fois le milieu du quai atteint', () => {
    expect(vitesseVersLeQuai(-APPROCHE - 1, 150)).toBeNull()
    // Demandé à un demi-mètre et plus, l'arrêt se fait sur place : le bouton répond.
    expect(vitesseVersLeQuai(-500, 150)).toBeNull()
    expect(vitesseVersLeQuai(0, 150)).toBeNull()
    expect(vitesseVersLeQuai(40, 150)).toBeNull()
  })
  it('un arrêt demandé 39 cm avant le quai, mesuré trop tôt par Lou, finit quand même à quai', () => {
    expect(vitesseVersLeQuai(-386, 130)).not.toBeNull()
    expect(vitesseVersLeQuai(-440, 130)).not.toBeNull()
  })
  it('mène le train jusqu’au quai : jamais plus vite qu’il ne roulait, de plus en plus doucement, sans s’arrêter avant', () => {
    const loin = vitesseVersLeQuai(-300, 150)!
    const pres = vitesseVersLeQuai(-20, 150)!
    expect(loin).toBeLessThanOrEqual(150)
    expect(pres).toBeLessThan(loin)
    expect(pres).toBeGreaterThan(0)
  })
  it('un train presque arrêté repart doucement jusqu’au quai', () => {
    expect(vitesseVersLeQuai(-300, 0)).toBeGreaterThan(30)
    expect(vitesseVersLeQuai(-300, 0)).toBeLessThanOrEqual(80)
  })
  it('simulé image par image à « Doucement » et à « Vite », l’arrêt demandé dans l’approche finit à quai', () => {
    for (const [depart, v0] of [[-340, 150], [-340, 330], [-100, 330], [-10, 330], [-200, 150]] as const) {
      let ecart: number = depart
      let v: number = v0
      for (let i = 0; i < 2000 && (v > 0.5 || vitesseVersLeQuai(ecart, v) !== null); i++) {
        const cible = vitesseVersLeQuai(ecart, v) ?? 0
        v = v < cible ? Math.min(cible, v + 150 / 60) : Math.max(cible, v - 240 / 60)
        ecart += v / 60
      }
      expect(aQuai(ecart, 300), `départ ${depart} à ${v0} : arrêt à ${Math.round(ecart)}`).toBe(true)
    }
  })
})

describe('un tout petit tour', () => {
  it('le quai se remplit quand même : sur une boucle plus courte que deux quais, le jeu ne se fige pas après le premier arrêt', () => {
    const tour = 503
    let v = avancerVoyage(debutVoyage(), 0, 0, 0, tour)
    expect(v.attendent).toBe(0)
    for (let d = 0; d <= tour; d += 4) v = avancerVoyage(v, d, 60, 0, tour)
    expect(v.attendent).toBeGreaterThan(0)
  })
  it('même derrière le plus long des trains sur un rond, d’autres voyageurs reviennent', () => {
    const tour = 1144
    let v = avancerVoyage(debutVoyage(), 0, 0, 0, tour, 332)
    for (let d = 0; d <= tour; d += 4) v = avancerVoyage(v, d, 60, 0, tour, 332)
    expect(v.attendent).toBeGreaterThan(0)
  })
})

describe('« montent ! »', () => {
  it('se tait dès que le train est reparti pour de bon, sans rien perdre du compte', () => {
    const monte = avancerVoyage(debutVoyage(), 1000, 0, 1000, 5000)
    expect(monte.montes).toBe(2)
    expect(avancerVoyage(monte, 1005, 30, 1000, 5000).montes).toBe(2)
    expect(avancerVoyage(monte, 1030, 80, 1000, 5000)).toEqual({ voyageurs: 2, attendent: 0, montes: 0 })
  })
})

describe('retrouver le train là où on l’a laissé', () => {
  it('sur les mêmes rails, il n’a pas bougé', () => {
    expect(retrouver(4321, 1288, 1288)).toBeCloseTo(4321, 6)
  })
  it('sur des rails remesurés, il garde ses tours et sa place dans le tour', () => {
    expect(retrouver(4.25 * 1288, 1288, 2073)).toBeCloseTo(4.25 * 2073, 6)
  })
  it('sans tour connu, il repart du début', () => {
    expect(retrouver(500, 0, 1288)).toBe(0)
  })
})
