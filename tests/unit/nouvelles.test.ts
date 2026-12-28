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

it('des photos choisies ne bloquent pas la mise à jour quand elles ne peuvent plus partir', async () => {
  const { useComptage } = await import('../../src/etat/comptage')
  const { useAssistant } = await import('../../src/etat/assistant')
  const { useMaj } = await import('../../src/etat/maj')
  const { Nouvelles } = await import('../../src/vues/Nouvelles')
  useMaj.setState({ prete: true })
  useAssistant.setState({ etape: 'saisie', choix: [] })
  useComptage.setState({ photos: [{ id: 1 } as never], etape: 'choix', souci: 'perime' })
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const racine = document.createElement('div')
  await act(async () => createRoot(racine).render(createElement(Nouvelles)))
  expect(racine.querySelector('button')!.disabled).toBe(false)
  expect(racine.textContent).toContain('Les photos choisies seront à reprendre')
})
