import { expect, test, type Page } from '@playwright/test'
import { caisses50 } from '../unit/caisses'
import { semerAuPremierChargement } from './memoire'

// Le guide montre ce qu'on doit prendre ou reprendre, à qui ne lit pas (issues 1059 et 1057).

const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom })
async function reprendre(page: Page, lettres: string, etape: number) {
  await semerAuPremierChargement(page, { inventaire: caisses50(1), montage: { circuit: lettres, etape, absentes: [] } })
  await page.goto(`/#circuit=${lettres}&nom=Essai`)
  await bouton(page, /^Reprendre le montage/).click()
}

test('il reste un tunnel à poser : l’encadré de fin le dessine, à la place du train (issue 1059)', async ({ page }) => {
  await reprendre(page, 'LLGGGGLLGGGG', 11)
  await bouton(page, 'Pièce posée').click()
  const cadre = page.locator('.montage .avis.bravo')
  await expect(cadre).toContainText('Pose le tunnel')
  const image = cadre.locator('.image-bravo')
  await expect(image.locator('[data-toit]')).toBeVisible()
  await expect(image).toHaveAttribute('aria-hidden', 'true')
  const boite = (await image.boundingBox())!
  expect(boite.width).toBeGreaterThanOrEqual(64)
  expect(boite.height).toBeGreaterThanOrEqual(48)
})

test('le rail d’avant à reprendre est entouré sur le plan, le temps de l’échange (issue 1057)', async ({ page }) => {
  await reprendre(page, 'ggGGGGGGG', 1)
  const repere = page.locator('.montage .plan [data-a-reprendre]')
  await expect(repere).toHaveCount(0)
  await bouton(page, 'Je ne la trouve pas').click()
  await expect(page.locator('.montage .etape')).toContainText('Reprends aussi le rail d’avant.')
  await expect(repere).toHaveCount(1)
  // Le rond est autour du premier rail, celui qui est posé.
  const [rond, rail] = await Promise.all([repere.boundingBox(), page.locator('.montage .plan [data-rail]').first().boundingBox()])
  expect(Math.abs(rond!.x + rond!.width / 2 - rail!.x - rail!.width / 2)).toBeLessThan(rond!.width / 4)
  expect(Math.abs(rond!.y + rond!.height / 2 - rail!.y - rail!.height / 2)).toBeLessThan(rond!.height / 4)
  // Entier dans le tapis : rien n'est coupé au bord.
  const tapis = (await page.locator('.montage .plan').boundingBox())!
  expect(rond!.y + rond!.height).toBeLessThanOrEqual(tapis.y + tapis.height)
  expect(rond!.x).toBeGreaterThanOrEqual(tapis.x)
  await page.waitForTimeout(500)
  await bouton(page, 'J’échange').click()
  await expect(repere).toHaveCount(0)
})
