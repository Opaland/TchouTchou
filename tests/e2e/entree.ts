import type { Page } from '@playwright/test'

/**
 * L'application s'ouvre sur les idées. Les parcours qui commencent par remplir la caisse
 * passent d'abord par le wagon « Mes rails », comme le ferait un parent.
 * Quand un circuit ou l'atelier est ouvert, le menu est rangé : on reste où l'on est.
 */
async function versMesRails(page: Page) {
  const wagon = page.locator('nav.train button', { hasText: 'Mes rails' })
  if ((await wagon.count()) > 0) await wagon.click()
}

/** Ouvre l'application et va à « Mes rails ». */
export async function arriver(page: Page) {
  await page.goto('/')
  await versMesRails(page)
}

/** Recharge la page et revient à « Mes rails ». */
export async function recharger(page: Page) {
  await page.reload()
  await versMesRails(page)
}
