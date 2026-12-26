import { describe, expect, it } from 'vitest'
import { approcher, creerParcours, devers, vitesseCible, VITESSES } from '../../src/domaine/conduite'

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
    expect(lirePreferences()).toEqual({ son: true, modele: 'electrique', nuit: false })
    ecrirePreferences({ son: false, modele: 'vapeur', nuit: true })
    expect(lirePreferences()).toEqual({ son: false, modele: 'vapeur', nuit: true })
    localStorage.setItem(CLE_TRAIN, '{"son":"oui","modele":"fusée","nuit":3}')
    expect(lirePreferences()).toEqual({ son: true, modele: 'electrique', nuit: false })
    localStorage.setItem(CLE_TRAIN, '{oups')
    expect(lirePreferences()).toEqual({ son: true, modele: 'electrique', nuit: false })
  })
})
