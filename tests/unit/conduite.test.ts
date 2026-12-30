import { describe, expect, it } from 'vitest'
import { angleCadran, approcher, conduire, conseillee, CRANS, creerParcours, devers, kmh, vitesseCible, VITESSES } from '../../src/domaine/conduite'

describe('vitesse du train', () => {
  it('à l’arrêt la cible est nulle, et « vite » va plus vite que « doucement »', () => {
    expect(vitesseCible('arret', 0, 0)).toBe(0)
    expect(vitesseCible('doucement', 0, 0)).toBe(VITESSES.doucement)
    expect(vitesseCible('vite', 0, 0)).toBeGreaterThan(vitesseCible('doucement', 0, 0))
  })

  it('le train ralentit un peu en montée et en courbe serrée, jamais de plus d’un tiers', () => {
    const plat = vitesseCible('vite', 0, 0)
    const montee = vitesseCible('vite', 0.3, 0)
    const courbe = vitesseCible('vite', 0, 1 / 182)
    expect(montee).toBeLessThan(plat)
    expect(courbe).toBeLessThan(plat)
    expect(vitesseCible('vite', 0, -1 / 182)).toBe(courbe)
    expect(vitesseCible('vite', 5, 1)).toBeGreaterThanOrEqual(plat * 0.66)
    // Une descente ne freine pas.
    expect(vitesseCible('vite', -0.3, 0)).toBeGreaterThanOrEqual(plat)
    // Et ne lance pas le train : au plus 8 % de mieux, même à pic.
    expect(vitesseCible('vite', -5, 0)).toBeCloseTo(plat * 1.08, 6)
  })

  it('accélère et freine progressivement, sans dépasser la cible', () => {
    const apres = approcher(0, 300, 0.1)
    expect(apres).toBeGreaterThan(0)
    expect(apres).toBeLessThan(60)
    expect(approcher(299, 300, 1)).toBe(300)
    const frein = approcher(300, 0, 0.1)
    expect(frein).toBeLessThan(300)
    expect(frein).toBeGreaterThan(240)
    expect(approcher(1, 0, 1)).toBe(0)
    // Une image très longue (onglet revenu au premier plan) ne fait pas reculer le train.
    expect(approcher(10, 0, 60)).toBe(0)
  })

  it('finit par atteindre la vitesse demandée puis par s’arrêter', () => {
    let v = 0
    for (let i = 0; i < 600; i++) v = approcher(v, VITESSES.vite, 1 / 60)
    expect(v).toBe(VITESSES.vite)
    for (let i = 0; i < 600; i++) v = approcher(v, 0, 1 / 60)
    expect(v).toBe(0)
  })

  it('penche vers l’intérieur de la courbe, plus fort quand ça va vite, sans se coucher', () => {
    expect(devers(300, 0)).toBe(0)
    expect(devers(0, 1 / 182)).toBe(0)
    // À l'arrêt dans une courbe à droite : zéro, et non « moins zéro ».
    expect(devers(0, -1 / 182)).toBe(0)
    expect(devers(300, 1 / 182)).toBeGreaterThan(devers(150, 1 / 182))
    expect(devers(300, -1 / 182)).toBe(-devers(300, 1 / 182))
    expect(Math.abs(devers(5000, 1))).toBeLessThanOrEqual(8)
  })
})

describe('parcours le long de la voie', () => {
  const carre = [
    { x: 0, y: 0, z: 0 },
    { x: 100, y: 0, z: 0 },
    { x: 100, y: 100, z: 50 },
    { x: 0, y: 100, z: 0 },
  ]

  it('un circuit sans point ne plante pas', () => {
    const vide = creerParcours([])
    expect(vide.total).toBe(0)
    expect(vide.position(120)).toEqual({ x: 0, y: 0, z: 0 })
    expect(vide.pente(3)).toBe(0)
    expect(vide.courbure(3)).toBe(0)
    const seul = creerParcours([{ x: 4, y: 5, z: 6 }])
    expect(seul.total).toBe(0)
    expect(seul.position(-7)).toEqual({ x: 4, y: 5, z: 6 })
  })

  it('boucle : la position revient au départ après un tour, y compris à reculons', () => {
    const p = creerParcours(carre)
    expect(p.total).toBeGreaterThan(400)
    expect(p.position(50)).toEqual({ x: 50, y: 0, z: 0 })
    expect(p.position(50 + p.total).x).toBeCloseTo(50)
    expect(p.position(50 - p.total).x).toBeCloseTo(50)
    // Le dernier tronçon, celui qui referme la boucle du dernier point au premier.
    const fin = p.position(p.total - 50)
    expect(fin.x).toBeCloseTo(0)
    expect(fin.y).toBeCloseTo(50)
    expect(fin.z).toBeCloseTo(0)
  })

  it('la courbure garde son signe et sa valeur quand le cap franchit le demi-tour', () => {
    // Virage à gauche d'un quart de tour, du cap 135° au cap −135° : l'écart brut vaut −270°.
    const p = creerParcours([
      { x: 0, y: 0, z: 0 },
      { x: -100, y: 100, z: 0 },
      { x: -200, y: 0, z: 0 },
      { x: -100, y: -300, z: 0 },
    ])
    expect(p.courbure(Math.hypot(100, 100))).toBeCloseTo(Math.PI / 2 / 15, 3)
    // Le même virage pris à l'envers tourne à droite, du cap 45° au cap −45° puis au-delà.
    const retour = creerParcours([
      { x: 0, y: 0, z: 0 },
      { x: -100, y: -100, z: 0 },
      { x: -200, y: 0, z: 0 },
      { x: -100, y: 300, z: 0 },
    ])
    expect(retour.courbure(Math.hypot(100, 100))).toBeCloseTo(-Math.PI / 2 / 15, 3)
  })

  it('sur une boucle minuscule, la pente se mesure sans faire le tour', () => {
    // Aller en montée, retour en descente : 28 mm de tour. Au milieu de la montée, la pente est celle de la montée.
    const p = creerParcours([
      { x: 0, y: 0, z: 0 },
      { x: 10, y: 0, z: 10 },
    ])
    expect(p.pente(p.total / 4)).toBeCloseTo(Math.SQRT1_2, 3)
  })

  it('sur un tour minuscule, la courbure ne regarde pas plus loin qu’un quart de tour', () => {
    // Un triangle de 3 cm de tour, regardé à 15 mm : un demi-tour, donc le même point devant et derrière.
    const p = creerParcours([{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, { x: 5, y: Math.sqrt(75), z: 0 }])
    expect(p.total).toBeCloseTo(30, 6)
    // Au coin (10, 0), on tourne de 120 degrés vers la gauche, vus à 7,5 mm.
    expect(p.courbure(10)).toBeCloseTo((2 * Math.PI) / 3 / 7.5, 6)
  })

  it('donne la pente (positive en montée) et une courbure signée', () => {
    const p = creerParcours(carre)
    expect(p.pente(50)).toBe(0)
    expect(p.pente(150)).toBeGreaterThan(0.3)
    expect(p.pente(100 + Math.hypot(100, 50) + 50)).toBeLessThan(-0.3)
    // Le carré tourne à gauche (sens trigonométrique) : courbure positive au coin.
    expect(p.courbure(100)).toBeGreaterThan(0)
    expect(p.courbure(50, 10)).toBe(0)
    const droite = creerParcours([...carre].reverse())
    expect(droite.courbure(Math.hypot(100, 50))).toBeLessThan(0)
  })
})

describe('réglages du train gardés sur l’appareil', () => {
  it('survivent à une relecture, et un contenu abîmé rend les réglages de départ', async () => {
    const { CLE_TRAIN, ecrirePreferences, lirePreferences } = await import('../../src/etat/preferences')
    localStorage.clear()
    expect(lirePreferences()).toEqual({ volumes: { train: 'normal', voix: 'normal', ambiance: 'normal' }, penche: true, secousses: true, fumee: true, son: true, modele: 'electrique', nuit: false, pupitre: false, melodie: null, mesAirs: [] })
    ecrirePreferences({ volumes: { train: 'normal', voix: 'normal', ambiance: 'normal' }, penche: true, secousses: true, fumee: true, son: false, modele: 'vapeur', nuit: true, pupitre: false, melodie: null, mesAirs: [] })
    expect(lirePreferences()).toEqual({ volumes: { train: 'normal', voix: 'normal', ambiance: 'normal' }, penche: true, secousses: true, fumee: true, son: false, modele: 'vapeur', nuit: true, pupitre: false, melodie: null, mesAirs: [] })
    localStorage.setItem(CLE_TRAIN, '{"son":"oui","modele":"fusée","nuit":3}')
    expect(lirePreferences()).toEqual({ volumes: { train: 'normal', voix: 'normal', ambiance: 'normal' }, penche: true, secousses: true, fumee: true, son: true, modele: 'electrique', nuit: false, pupitre: false, melodie: null, mesAirs: [] })
    localStorage.setItem(CLE_TRAIN, '{oups')
    expect(lirePreferences()).toEqual({ volumes: { train: 'normal', voix: 'normal', ambiance: 'normal' }, penche: true, secousses: true, fumee: true, son: true, modele: 'electrique', nuit: false, pupitre: false, melodie: null, mesAirs: [] })
  })
})

describe('le poste de conduite', () => {
  /** Tient la manette sur un cran pendant `secondes`, à 60 images par seconde. */
  const tenir = (vitesse: number, cran: (typeof CRANS)[number], secondes: number, pente = 0) => {
    for (let i = 0; i < secondes * 60; i++) vitesse = conduire(vitesse, cran, pente, 0, 1 / 60)
    return vitesse
  }

  it('chaque cran de traction mène à une vitesse plus grande, et le dernier à celle de « Vite »', () => {
    const [un, deux, trois] = ([1, 2, 3] as const).map((c) => tenir(0, c, 20))
    expect(un).toBeCloseTo(VITESSES.doucement, 0)
    expect(deux).toBeGreaterThan(un! + 60)
    expect(trois).toBeGreaterThan(deux! + 60)
    expect(trois).toBeCloseTo(VITESSES.vite, 0)
  })

  it('manette au milieu, le train garde son élan : il roule encore deux secondes plus tard, puis finit par s’arrêter', () => {
    const lance = VITESSES.vite
    expect(tenir(lance, 0, 2)).toBeGreaterThan(lance * 0.75)
    expect(tenir(lance, 0, 2)).toBeLessThan(lance)
    expect(tenir(lance, 0, 40)).toBe(0)
    expect(tenir(0, 0, 5)).toBe(0)
  })

  it('le frein arrête bien plus vite que l’élan, et jamais en marche arrière', () => {
    expect(tenir(VITESSES.vite, -1, 1)).toBeLessThan(tenir(VITESSES.vite, 0, 1) - 100)
    expect(tenir(VITESSES.vite, -1, 3)).toBe(0)
  })

  it('baisser la manette de 3 à 1 ralentit en moins de trois secondes, plus doucement que le frein', () => {
    expect(tenir(VITESSES.vite, 1, 1)).toBeGreaterThan(tenir(VITESSES.vite, -1, 1) + 100)
    expect(tenir(VITESSES.vite, 1, 3)).toBeCloseTo(VITESSES.doucement, 0)
    expect(tenir(VITESSES.vite, 1, 40)).toBeCloseTo(tenir(0, 1, 40), 0)
  })

  it('une descente relance le train qui file, une montée le retient ; à l’arrêt, il ne part pas tout seul', () => {
    expect(tenir(100, 0, 1, -0.3)).toBeGreaterThan(100)
    expect(tenir(100, 0, 1, 0.3)).toBeLessThan(tenir(100, 0, 1))
    expect(tenir(0, 0, 3, -0.3)).toBe(0)
    expect(tenir(200, 0, 60, -0.3)).toBeLessThanOrEqual(VITESSES.vite * 1.1)
  })

  it('le compteur se lit à l’échelle du vrai train', () => {
    expect(kmh(0, 320)).toBe(0)
    expect(kmh(VITESSES.vite, 320)).toBe(320)
    expect(kmh(VITESSES.vite / 2, 80)).toBe(40)
    expect(kmh(VITESSES.vite * 1.2, 80)).toBe(80)
  })

  it('la vitesse conseillée baisse avant la courbe, pas dedans seulement, et remonte en ligne droite', () => {
    // Un stade : 1000 mm tout droit, un demi-tour de 180 mm de rayon, et retour.
    const points = []
    for (let x = 0; x < 1000; x += 5) points.push({ x, y: 0, z: 0 })
    for (let a = -90; a < 90; a += 2) points.push({ x: 1000 + 180 * Math.cos((a * Math.PI) / 180), y: 180 + 180 * Math.sin((a * Math.PI) / 180), z: 0 })
    for (let x = 1000; x > 0; x -= 5) points.push({ x, y: 360, z: 0 })
    for (let a = 90; a < 270; a += 2) points.push({ x: 180 * Math.cos((a * Math.PI) / 180), y: 180 + 180 * Math.sin((a * Math.PI) / 180), z: 0 })
    const stade = creerParcours(points)
    expect(conseillee(stade, 400)).toBeCloseTo(VITESSES.vite, 0)
    expect(conseillee(stade, 900)).toBeLessThan(VITESSES.vite * 0.75)
    expect(conseillee(stade, 1200)).toBeLessThan(VITESSES.vite * 0.75)
    // Le deuxième cran passe toujours dans le vert, le troisième jamais dans la courbe.
    expect(conseillee(stade, 1200)).toBeGreaterThan(tenir(VITESSES.vite, 2, 20) * 0.9)
  })
})

describe('le compteur', () => {
  it('l’aiguille va du zéro à la dernière graduation', () => {
    expect(angleCadran(0)).toBe(-120)
    expect(angleCadran(0.5)).toBe(0)
    expect(angleCadran(1)).toBe(120)
  })
  it('dans une descente à fond, l’aiguille passe la dernière graduation, sans jamais refaire le tour du cadran', () => {
    expect(angleCadran(1.1)).toBeGreaterThan(140)
    expect(angleCadran(3)).toBeLessThan(150)
  })
})
