import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { annulerAppuisLents, appuisLents, CLE_APPUIS_LENTS, garderAppuisLents, reprendreAppuisLents } from '../../src/etat/appuisLents'
import { useRefus } from '../../src/etat/refus'
import { creerGardeAiguillage } from '../../src/jeu/vues/garde'
import { creerGarde, delaiDappui, poserGardeCommune } from '../../src/vues/appui'

beforeEach(() => {
  localStorage.clear()
  garderAppuisLents(false)
  useRefus.setState({ refuse: false })
})

describe('« Appuis lents » : le réglage', () => {
  it('se garde sur l’appareil, éteint au départ', () => {
    expect(appuisLents()).toBe(false)
    garderAppuisLents(true)
    expect(localStorage.getItem(CLE_APPUIS_LENTS)).toBe('oui')
    garderAppuisLents(false)
    expect(localStorage.getItem(CLE_APPUIS_LENTS)).toBeNull()
  })

  it('mémoire refusée : il vaut pour cette visite, et l’écran le dira', () => {
    const refus = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('refusé', 'QuotaExceededError')
    })
    garderAppuisLents(true)
    refus.mockRestore()
    expect(appuisLents()).toBe(true)
    expect(useRefus.getState().refuse).toBe(true)
  })

  it('changé dans un autre onglet, il l’est ici aussi', () => {
    localStorage.setItem(CLE_APPUIS_LENTS, 'oui')
    window.dispatchEvent(new StorageEvent('storage', { key: CLE_APPUIS_LENTS }))
    expect(appuisLents()).toBe(true)
  })

  it('part avec la copie de secours, et une copie d’avant se relit sans lui', () => {
    const lire = (texte: string) => {
      const l = lireCopie(texte, 0)
      return l.ok && l.appuisLents
    }
    expect(lire(ecrireCopie(DONNEES_DEFAUT, 0, {}, true))).toBe(true)
    expect(lire(ecrireCopie(DONNEES_DEFAUT, 0, {}))).toBe(false)
    expect(ecrireCopie(DONNEES_DEFAUT, 0, {})).not.toContain('appuisLents')
    expect(lire(ecrireCopie(DONNEES_DEFAUT, 0, {}, true).replace('"appuisLents": true', '"appuisLents": "oui"'))).toBe(false)
  })

  it('une copie l’allume et s’annule ; elle ne l’éteint jamais', () => {
    reprendreAppuisLents(true)
    expect(appuisLents()).toBe(true)
    annulerAppuisLents()
    expect(appuisLents()).toBe(false)
    garderAppuisLents(true)
    reprendreAppuisLents(false)
    expect(appuisLents()).toBe(true)
    reprendreAppuisLents(true)
    annulerAppuisLents()
    expect(appuisLents()).toBe(true)
  })
})

describe('« Appuis lents » : les délais', () => {
  it('éteint, chaque garde garde le sien ; allumé, aucune ne descend sous 1,2 s', () => {
    expect([delaiDappui(), delaiDappui(700), delaiDappui(1000), delaiDappui(2000)]).toEqual([450, 700, 1000, 2000])
    garderAppuisLents(true)
    expect([delaiDappui(), delaiDappui(700), delaiDappui(1000), delaiDappui(2000)]).toEqual([1200, 1200, 1200, 2000])
  })

  it('l’aiguillage touché sur la table attend 1,2 s, puis obéit ; le clavier passe toujours', () => {
    const table = (instant: number) => ({ ou: 'table', instant })
    const essai = () => {
      const g = creerGardeAiguillage()
      return [g('a', table(0), () => true), g('a', table(900), () => true), g('a', undefined, () => true)]
    }
    expect(essai()).toEqual(['tourne', 'tourne', 'tourne'])
    garderAppuisLents(true)
    expect(essai()).toEqual(['tourne', 'ignore', 'tourne'])
    const g = creerGardeAiguillage()
    g('a', table(0), () => true)
    expect(g('a', table(1200), () => true)).toBe('tourne')
  })

  it('la garde d’une seconde dure 1,2 s', () => {
    const g = creerGarde()
    g.partir(0)
    expect(g.tropTot(1100, false)).toBe(false)
    garderAppuisLents(true)
    expect(g.tropTot(1100, false)).toBe(true)
    expect(g.tropTot(1200, false)).toBe(false)
  })
})

describe('« Appuis lents » : la garde commune de la page', () => {
  let retirer: () => void
  let vus: string[]
  const poser = (nom: string, dans: HTMLElement = document.body, y = 0) => {
    const b = dans.appendChild(document.createElement('button'))
    b.getBoundingClientRect = () => new DOMRect(0, y, 100, 60)
    b.addEventListener('click', () => vus.push(nom))
    return b
  }
  const appuyer = (b: Element, instant: number, { x = 50, y = 30 } = {}) => {
    const e = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y })
    Object.defineProperty(e, 'timeStamp', { value: instant })
    b.dispatchEvent(e)
  }
  beforeEach(() => {
    document.body.replaceChildren()
    vus = []
    retirer = poserGardeCommune(document)
    garderAppuisLents(true)
  })
  afterEach(() => retirer())

  it('éteinte, tous les appuis passent, même très rapprochés', () => {
    garderAppuisLents(false)
    const b = poser('son')
    for (const t of [0, 50, 100, 600]) appuyer(b, t)
    expect(vus).toHaveLength(4)
  })

  it('le second appui à 600 ms ne compte pas ; posé à 1,2 s, il compte, et un pas régulier avance toujours', () => {
    const b = poser('son')
    appuyer(b, 0)
    appuyer(b, 600)
    expect(vus).toHaveLength(1)
    appuyer(b, 1200)
    expect(vus).toHaveLength(2)
    for (const t of [2200, 3200, 4200]) appuyer(b, t)
    expect(vus).toHaveLength(3)
  })

  it('un bouton armé attend un vrai repos : trois appuis de suite ne confirment pas', () => {
    const b = poser('vider')
    b.addEventListener('click', () => b.setAttribute('data-arme', 'true'))
    for (const t of [0, 650, 1300]) appuyer(b, t)
    expect(vus).toHaveLength(1)
    appuyer(b, 2500)
    expect(vus).toHaveLength(2)
  })

  it('un autre bouton arrivé au même endroit se tait ; un voisin qui était déjà là répond', () => {
    const doucement = poser('doucement')
    const arret = poser('arret', document.body, 60)
    appuyer(doucement, 0, { y: 50 })
    appuyer(arret, 500, { y: 70 })
    expect(vus).toEqual(['doucement', 'arret'])
    const arrive = poser('arrive', document.body, 60)
    appuyer(arrive, 900, { y: 72 })
    expect(vus).toEqual(['doucement', 'arret'])
    // Ailleurs sur l'écran, un bouton tout neuf répond.
    appuyer(arrive, 1000, { y: 200 })
    expect(vus).toEqual(['doucement', 'arret', 'arrive'])
  })

  const poserCase = (lents = false) => {
    const etiquette = document.body.appendChild(document.createElement('label'))
    if (lents) etiquette.setAttribute('data-appuis-lents', '')
    const texte = etiquette.appendChild(document.createElement('span'))
    const coche = etiquette.appendChild(document.createElement('input'))
    coche.type = 'checkbox'
    if (lents) coche.addEventListener('change', () => garderAppuisLents(coche.checked))
    return { texte, coche }
  }

  it.each([400, 600])('une case touchée deux fois à %i ms, sur elle ou sur son texte, ne change qu’une fois', (ecart) => {
    let t = 0
    for (const [un, deux] of [['coche', 'coche'], ['texte', 'texte'], ['texte', 'coche'], ['coche', 'texte']] as const) {
      const c = poserCase()
      appuyer(c[un], (t += 3000))
      expect(c.coche.checked, `${un} : le premier appui compte`).toBe(true)
      appuyer(c[deux], t + ecart)
      expect(c.coche.checked, `${un} puis ${deux}`).toBe(true)
      appuyer(c[deux], t + 1700)
      expect(c.coche.checked).toBe(false)
    }
  })

  it.each([400, 600])('la case « Appuis lents » se protège elle-même, à l’allumage comme à l’extinction (%i ms)', (ecart) => {
    garderAppuisLents(false)
    let t = 0
    for (const quoi of ['coche', 'texte'] as const) {
      const c = poserCase(true)
      appuyer(c[quoi], (t += 3000))
      appuyer(c[quoi], t + ecart)
      expect([c.coche.checked, appuisLents()]).toEqual([true, true])
      appuyer(c[quoi], (t += 3000))
      appuyer(c[quoi], t + ecart)
      expect([c.coche.checked, appuisLents()]).toEqual([false, false])
    }
    // Réglage éteint, une autre case obéit à chaque appui.
    const autre = poserCase()
    appuyer(autre.coche, t + 3000)
    appuyer(autre.coche, t + 3000 + ecart)
    expect(autre.coche.checked).toBe(false)
  })

  it('l’étiquette d’un champ à remplir n’est pas gardée', () => {
    const etiquette = document.body.appendChild(document.createElement('label'))
    etiquette.appendChild(document.createElement('input')).addEventListener('click', () => vus.push('champ'))
    appuyer(etiquette, 0)
    appuyer(etiquette, 300)
    expect(vus).toEqual(['champ', 'champ'])
  })

  it('les « + » et « − » d’un compte, et le klaxon passent toujours', () => {
    const compteur = document.body.appendChild(document.createElement('span'))
    compteur.className = 'compteur'
    const plus = poser('plus', compteur)
    for (const t of [0, 300, 600]) appuyer(plus, t)
    const klaxon = poser('klaxon')
    klaxon.className = 'klaxon'
    for (const t of [700, 900]) appuyer(klaxon, t)
    expect(vus).toEqual(['plus', 'plus', 'plus', 'klaxon', 'klaxon'])
  })
})
