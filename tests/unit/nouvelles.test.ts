// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

vi.mock('virtual:pwa-register', () => ({ registerSW: () => async () => {} }))

it('avant de mettre à jour, on est prévenu que les conseils de Claude seront effacés', async () => {
  const { useAssistant } = await import('../../src/etat/assistant')
  const { useMaj } = await import('../../src/etat/maj')
  const { Nouvelles } = await import('../../src/vues/Nouvelles')
  useMaj.setState({ prete: true })
  useAssistant.setState({ etape: 'reponse', message: 'Voici.', choix: [{} as never] })
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const racine = document.createElement('div')
  await act(async () => createRoot(racine).render(createElement(Nouvelles)))
  expect(racine.textContent).toContain('effacera les conseils')
})
