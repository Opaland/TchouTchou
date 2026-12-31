import { expect, test, type Page } from '@playwright/test'
import { arriver, arriverAvec, deuxAppuis } from './entree'

/** Le bilan de la caisse (issue 78) : ce qui dort, ce qui bloque, calculé à part et seulement sur demande. */
const TROP_DE_COURBES = { 'courbe-grande': 26, 'droite-courte': 4 }
const GROSSE = { 'courbe-grande': 200, 'courbe-petite': 60, 'droite-longue': 120, 'droite-courte': 90, rampe: 10, pilier: 10, 'droite-240': 20 }

const bilan = (page: Page) => page.getByRole('region', { name: 'Le bilan de la caisse' })
/** Combien de calculs ont été arrêtés ; l'écran des idées, ouvert d'abord, a pu en arrêter un. */
const renvoyes = (page: Page) => page.evaluate(() => (window as unknown as { renvoyes: number }).renvoyes)
const bouton = (page: Page, nom: string) => bilan(page).getByRole('button', { name: nom })

/** Le Worker ne répond jamais : le calcul reste en cours aussi longtemps qu'on veut. */
const workerMuet = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { renvoyes: number }
    w.renvoyes = 0
    window.Worker = class {
      postMessage() {}
      terminate() {
        w.renvoyes++
      }
    } as unknown as typeof Worker
  })

test('sur demande, il dit combien de courbes restent de côté ; refermé, il s’en va', async ({ page }) => {
  await arriverAvec(page, { inventaire: TROP_DE_COURBES })
  await expect(bilan(page).locator('h3')).toHaveCount(0)
  await expect(bilan(page)).toContainText('resté de côté dans les circuits essayés')
  await expect(bilan(page)).not.toContainText('toujours')
  await bouton(page, 'Faire le bilan').click()
  await expect(bilan(page).getByRole('status')).toHaveText('Le plus grand circuit trouvé emploie 28 de vos 30 rails.')
  await expect(bilan(page).getByRole('listitem')).toHaveText(['2 sur 26 grandes courbes : aucun circuit essayé n’en prend plus de 24.'])
  await expect(bilan(page)).toContainText('Un rail prêté ou échangé')
  await expect(bilan(page)).not.toContainText(/achet|achat|magasin/i)
  await page.waitForTimeout(500)
  await bouton(page, 'Fermer le bilan').click()
  await expect(bilan(page).locator('h3')).toHaveCount(0)
})

test('au clavier : le même bouton lance et arrête, et garde le focus', async ({ page }) => {
  await workerMuet(page)
  await arriverAvec(page, { inventaire: TROP_DE_COURBES })
  const avant = await renvoyes(page)
  await bouton(page, 'Faire le bilan').focus()
  await page.keyboard.press('Enter')
  await expect(bouton(page, 'Arrêter le calcul')).toBeFocused()
  await expect(bilan(page).getByRole('status')).toContainText('Je compare des circuits')
  await page.keyboard.press('Enter')
  await expect(bouton(page, 'Faire le bilan')).toBeFocused()
  await expect(bilan(page).getByRole('status')).toHaveText('Calcul arrêté.')
  expect(await renvoyes(page)).toBe(avant + 1)
})

test('la caisse change pendant le calcul : il s’arrête, et le bilan est à refaire', async ({ page }) => {
  await workerMuet(page)
  await arriverAvec(page, { inventaire: TROP_DE_COURBES })
  const avant = await renvoyes(page)
  await bouton(page, 'Faire le bilan').click()
  await page.getByRole('button', { name: 'Ajouter une pièce : Droite courte' }).click()
  await expect(bilan(page).getByRole('status')).toHaveText('La caisse a changé : le bilan est à refaire.')
  await expect(bouton(page, 'Faire le bilan')).toBeVisible()
  expect(await renvoyes(page)).toBe(avant + 1)
})

test('sans Worker, il le dit au lieu de figer la page', async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class {
      constructor() {
        throw new Error('pas de Worker')
      }
    } as unknown as typeof Worker
  })
  await arriverAvec(page, { inventaire: TROP_DE_COURBES })
  await bouton(page, 'Faire le bilan').click()
  await expect(bilan(page).getByRole('status')).toHaveText('Le bilan n’a pas pu se calculer sur cet appareil.')
})

test('cinq cents rails : la page répond pendant le calcul, qui aboutit', async ({ page }) => {
  test.setTimeout(120_000)
  await arriverAvec(page, { inventaire: GROSSE })
  await page.evaluate(() => {
    const w = window as unknown as { pire: number }
    w.pire = 0
    let avant = performance.now()
    const battre = () => {
      const t = performance.now()
      w.pire = Math.max(w.pire, t - avant)
      avant = t
      setTimeout(battre, 0)
    }
    battre()
  })
  await bouton(page, 'Faire le bilan').click()
  await expect(bilan(page).getByRole('status')).toHaveText(/emploie \d+ de vos 500\srails/, { timeout: 90_000 })
  await expect(bilan(page).getByRole('heading', { name: 'Ce qui bloque' })).toBeVisible()
  // Le calcul prend plusieurs secondes : sur la page, il aurait fait un trou d'autant.
  expect(await page.evaluate(() => (window as unknown as { pire: number }).pire)).toBeLessThan(1000)
})

test('sans rail dans la caisse, pas de bilan à faire', async ({ page }) => {
  await arriver(page)
  await expect(page.getByRole('heading', { name: 'Autre façon de compter' })).toBeVisible()
  await expect(bilan(page)).toHaveCount(0)
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await expect(bilan(page)).toBeVisible()
  await deuxAppuis(page.getByRole('button', { name: 'Vider la caisse' }))
  await expect(bilan(page)).toHaveCount(0)
})

for (const taille of ['100%', '200%']) {
  test(`en 320 px, texte à ${taille}, rien ne sort de l’écran`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await arriverAvec(page, { inventaire: { ...TROP_DE_COURBES, 'droite-54-trous': 3, 'plaque-tournante': 2, 'aiguillage-y': 1 } })
    await page.evaluate((t) => void (document.documentElement.style.fontSize = t), taille)
    await bouton(page, 'Faire le bilan').click()
    await expect(bilan(page).getByRole('heading', { name: 'Ce qui bloque' })).toBeVisible({ timeout: 20_000 })
    const deborde = await bilan(page).evaluate((s) => [...s.querySelectorAll('*')].filter((e) => !e.closest('svg') && !e.classList.contains('cache')).filter((e) => e.getBoundingClientRect().right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.outerHTML.slice(0, 80)))
    expect(deborde).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    if (process.env.CAPTURES) await bilan(page).screenshot({ path: `/tmp/caisse/bilan-${taille}.png` })
  })
}
