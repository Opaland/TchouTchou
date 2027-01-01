import { expect, test, type Page } from '@playwright/test'
import { passerLePlateau } from './entree'

/** Un pont droit, reçu par lien : douze rails et le tunnel qui le porte, treize pièces à sortir (issue 397). */
const COLLINE = '/#circuit=LLGGGGMNGGGG&nom=Colline'

const rang = (page: Page) => page.locator('.etape .rang')
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom })

async function poser(page: Page, jusqua: number, total: number) {
  for (let i = 1; i < jusqua; i++) {
    await bouton(page, 'Pièce posée').click()
    await expect(rang(page)).toHaveText(`Pièce ${i + 1} sur ${total}`)
    await page.waitForTimeout(500)
  }
}

test('l’appui du pont a son étape, avec sa seule image ; on la reprend et on y revient', async ({ page }) => {
  await page.goto(COLLINE)
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  await expect(rang(page)).toHaveText('Pièce 1 sur 13')
  await poser(page, 7, 13)
  await expect(page.locator('.consigne')).toContainText('Le tunnel')
  await expect(page.locator('.etape .picto')).toHaveCount(1)
  await bouton(page, 'Pièce posée').click()
  await expect(rang(page)).toHaveText('Pièce 8 sur 13')
  await expect(page.locator('.consigne')).toHaveText('Rampe de pont : elle monte.')
  await bouton(page, 'Quitter le montage').click()
  await bouton(page, 'Reprendre le montage : pièce 8 sur 13').click()
  await expect(rang(page)).toHaveText('Pièce 8 sur 13')
  await bouton(page, 'Revenir d’une pièce').click()
  await expect(rang(page)).toHaveText('Pièce 7 sur 13')
  await expect(page.locator('.consigne')).toContainText('Le tunnel')
})

test('« Je ne la trouve pas » sur l’appui signale l’appui, pas la rampe', async ({ page }) => {
  await page.goto(COLLINE)
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  await poser(page, 7, 13)
  await bouton(page, 'Je ne la trouve pas').click()
  await expect(rang(page)).toHaveText('Pièce 8 sur 13')
  for (let i = 8; i <= 13; i++) {
    await page.waitForTimeout(500)
    await bouton(page, 'Pièce posée').click()
  }
  const bilan = page.locator('.avis.alerte')
  await expect(bilan).toContainText('il manque 1 pièce')
  await expect(bilan.locator('.liste-pieces li')).toContainText('Tunnel')
  await expect(bilan).not.toContainText('pointillés')
})
