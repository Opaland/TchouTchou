import { expect, test } from '@playwright/test'
import { caisses50 } from '../unit/caisses'
import { arriver } from './entree'
import { ecrireMemoire } from './memoire'
import { nombreDePages } from './papier'

// Une imprimante réglée en paysage coupait la feuille en deux (issue 920).
const HUIT = 'CCDDCDDCDDMCCNGGCGGCGGLL'

test('une imprimante réglée en paysage : la feuille sort en portrait, sur une page', async ({ page }) => {
  await arriver(page)
  await ecrireMemoire(page, { inventaire: caisses50(1) })
  await page.goto('about:blank')
  await page.goto(`/#circuit=${HUIT}&nom=Le%20circuit`)
  await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()
  const pdf = await page.pdf({ format: 'A4', landscape: true, preferCSSPageSize: true })
  const boites = [...pdf.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/g)]
  expect(boites.length).toBeGreaterThan(0)
  for (const [, l, h] of boites) expect(Number(h)).toBeGreaterThan(Number(l))
  expect(await nombreDePages(page, { landscape: true, preferCSSPageSize: true })).toBe(1)
})
