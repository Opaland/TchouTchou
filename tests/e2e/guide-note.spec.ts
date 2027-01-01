import { expect, test } from '@playwright/test'
import { passerLePlateau } from './entree'

/** « Je ne la trouve pas » est confirmé sur le moment, sans rien faire bouger sous le doigt (issue 427). */
test.use({ viewport: { width: 360, height: 640 } })

test('une ligne « C’est noté » s’affiche sur le plan, puis s’en va à la pièce suivante', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  const pose = page.getByRole('button', { name: 'Pièce posée' })
  const avant = (await pose.boundingBox())!
  const note = page.locator('.note-absente')
  await expect(note).toHaveCount(0)
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 2 sur 8')
  await expect(note).toHaveText('C’est noté, on continue.')
  await expect(note).toBeInViewport({ ratio: 1 })
  // Dite aussi à qui ne voit pas l'écran, dans un cadre déjà là.
  await expect(page.locator('[role="status"] > .note-absente')).toHaveCount(1)
  // Elle se tient dans le plan, et le gros bouton n'a pas bougé.
  const plan = (await page.locator('.montage .tapis').boundingBox())!
  const boite = (await note.boundingBox())!
  expect(boite.y).toBeGreaterThanOrEqual(plan.y)
  expect(boite.y + boite.height).toBeLessThanOrEqual(plan.y + plan.height)
  expect((await pose.boundingBox())!.y).toBeCloseTo(avant.y, 0)
  await pose.click()
  await expect(note).toHaveCount(0)
})

test('la note s’efface d’elle-même : elle ne cache pas le plan pendant qu’on pose la pièce', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await expect(page.locator('.note-absente')).toHaveCount(1)
  await expect(page.locator('.note-absente')).toHaveCount(0, { timeout: 6000 })
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 2 sur 8')
})
