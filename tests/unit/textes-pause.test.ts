// @vitest-environment jsdom
/** Les textes des réglages disent ce qui est là : « Les voix » (issue 1077), puis le relief ou le jeu en pause (issue 1087). */
import { act, createElement, type FunctionComponent } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Calme } from '../../src/vues/Calme'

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
})

describe('« Les voix » (issue 1077)', () => {
  it('cite tout ce qui se lit tout haut, pas seulement le guide de montage', () => {
    const texte = lire(Calme)
    for (const mot of ['guide de montage', 'rangement', 'mission']) expect(texte).toContain(mot)
  })
})
