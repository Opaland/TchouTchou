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
