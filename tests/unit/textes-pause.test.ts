// @vitest-environment jsdom
/** Les textes des réglages disent ce qui est là : « Les voix » (issue 1077), puis le relief ou le jeu en pause (issue 1087). */
import { act, createElement, type FunctionComponent } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import nouveautes from '../../src/nouveautes.json'
import { sansJeu, sansRelief } from '../../src/etat/pause'
import { useVue } from '../../src/etat/vue'
import { Calme } from '../../src/vues/Calme'
import { JeuTranquille } from '../../src/vues/JeuTranquille'
import { Nouvelles } from '../../src/vues/Nouvelles'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function lire(composant: FunctionComponent): string {
  const cadre = document.createElement('div')
  const r = createRoot(cadre)
  act(() => r.render(createElement(composant)))
  const texte = (cadre.textContent ?? '').replace(/\s+/g, ' ')
  act(() => r.unmount())
  return texte
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  sansRelief.garder(false)
  sansJeu.garder(false)
})

describe('« Les voix » (issue 1077)', () => {
  it('cite tout ce qui se lit tout haut, pas seulement le guide de montage', () => {
    const texte = lire(Calme)
    for (const mot of ['guide de montage', 'rangement', 'mission']) expect(texte).toContain(mot)
  })
})

describe('en pause, on n’en parle plus (issue 1087)', () => {
  const carte = () => {
    useVue.setState({ nouveau: true })
    return lire(Nouvelles)
  }

  it('tout allumé, rien ne manque', () => {
    expect(lire(Calme)).toMatch(/les bruits du jeu.*Chef de gare.*paysage en relief.*locomotive \? Le bouton/)
    expect(lire(JeuTranquille)).toContain('Chef de gare')
    // Les trois points de la version du jour, quels qu'ils soient : le mot « 3D » n'y est pas à chaque version.
    const points = carte().replace(/\u00a0|\u202f/g, ' ')
    for (const p of nouveautes.points) expect(points).toContain(p.slice(0, 20))
  })

  it('« Chef de gare » en pause : ni « Au calme » ni « Jeu tranquille » ne le citent', () => {
    sansJeu.garder(true)
    const calme = lire(Calme)
    expect(calme).not.toMatch(/Chef de gare|bruits du jeu/)
    expect(calme).toContain('paysage en relief')
    expect(lire(JeuTranquille)).not.toMatch(/Chef de gare|niveaux du jeu/)
    expect(lire(JeuTranquille)).toContain('les comptes de « Mes circuits »')
  })

  it('le relief en pause : ni « Au calme » ni la carte des nouveautés n’en parlent', () => {
    sansRelief.garder(true)
    const calme = lire(Calme)
    expect(calme).not.toMatch(/relief|locomotive \? Le bouton|casque/)
    expect(calme).toContain('à la fin d’un niveau')
    const points = carte()
    expect(points).not.toMatch(/3D|relief/)
    for (const p of nouveautes.points.filter((x) => !/3D|relief/.test(x))) expect(points.replace(/\u00a0|\u202f/g, ' ')).toContain(p.slice(0, 20))
  })

  it('les deux en pause : la phrase sur « Le train tressaute » disparaît', () => {
    sansRelief.garder(true)
    sansJeu.garder(true)
    expect(lire(Calme)).not.toContain('Sans « Le train tressaute »')
  })
})
