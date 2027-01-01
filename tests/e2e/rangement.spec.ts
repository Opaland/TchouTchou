import { expect, test, type Page } from '@playwright/test'
import { semerAuPremierChargement } from './memoire'
import { passerLePlateau } from './entree'

/** Le rangement : la liste en images de ce qu'il faut remettre dans la caisse, une fois le circuit monté (lot 80). */

const CAISSE = { 'courbe-grande': 9, 'droite-longue': 2, 'droite-courte': 2, gare: 1 }
const CIRCUIT = { id: 'ovale', nom: 'Mon ovale', elements: [...'GGGGLCGGGGLC'].map((l) => (l === 'G' ? { piece: 'courbe-grande', sens: 1 } : { piece: l === 'L' ? 'droite-longue' : 'droite-courte' })) }
const gardes = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state)
const images = (page: Page) => page.locator('.rangement-liste button')
const ouvrirGarde = async (page: Page) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Mon ovale' }).click()
}

test('au bout du guide, on range : sans la pièce introuvable, repris après un rechargement, jusqu’à la fin', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: CAISSE, favoris: [{ circuit: CIRCUIT, ajoute: 1 }] })
  await ouvrirGarde(page)
  // Pas encore monté : rien à ranger.
  await expect(page.getByRole('button', { name: 'Ranger les pièces' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  for (let i = 0; i < 12; i++) {
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i + 1} sur 12`)
    await page.waitForTimeout(500)
    if (i !== 11) await page.getByRole('button', { name: 'Pièce posée' }).click()
    else await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  }
  await page.waitForTimeout(1200)
  await expect(page.getByRole('button', { name: 'Ranger les pièces' })).toHaveCount(0)
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Ranger les pièces' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('On range !')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(images(page)).toHaveText(['2\u00a0droites longues', '1\u00a0droite courte', '8\u00a0grandes courbes'])
  await images(page).nth(2).click()
  await expect(images(page).nth(2)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.rangement-compte')).toHaveText('1 rangée sur 3')

  // Le téléphone se verrouille, la page se recharge : ce qui est coché l'est toujours, et la pièce introuvable reste absente.
  await ouvrirGarde(page)
  await page.getByRole('button', { name: 'Reprendre le rangement' }).click()
  await expect(images(page)).toHaveCount(3)
  await expect(images(page).nth(1)).toHaveText('1\u00a0droite courte')
  await expect(images(page).nth(2)).toHaveAttribute('aria-pressed', 'true')
  await images(page).nth(0).click()
  await expect(page.getByRole('button', { name: 'C’est fini' })).toHaveCount(0)
  await images(page).nth(1).click()
  await expect(page.locator('.rangement-fin [role=status]')).toContainText('Tout est rangé')
  await expect(page.locator('.rangement-fin [role=status]')).toContainText('Les 11 pièces sont dans la caisse.')
  await expect(page.getByRole('button', { name: 'C’est fini' })).toBeInViewport()
  await page.getByRole('button', { name: 'C’est fini' }).click()
  // La fiche dit que c'est rangé, et ne le redemande plus : ni maintenant, ni la page rouverte.
  await expect(page.getByText('C’est rangé : les pièces sont dans la caisse.')).toBeFocused()
  await expect(page.getByRole('button', { name: /rangement|Ranger/ })).toHaveCount(0)
  const apres = await gardes(page)
  expect(apres.rangement.fini).toBe(true)
  expect(apres.inventaire).toEqual(CAISSE)
  await ouvrirGarde(page)
  await expect(page.getByText('C’est rangé')).toBeVisible()
  // Remonté : les pièces sont de nouveau à ranger, aucune n'est cochée.
  await page.getByRole('button', { name: 'Monté encore une fois' }).click()
  await expect(page.getByText('C’est rangé')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ranger les pièces' }).click()
  await expect(page.locator('.rangement-compte')).toHaveText('0 rangée sur 3')
})

test('un doigt qui tape deux fois ne décoche pas ; le bouton « retour » rend la fiche', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: CAISSE, favoris: [{ circuit: CIRCUIT, ajoute: 1, monte: { dernier: 1, fois: 1 } }], decors: { GGGGLCGGGGLC: [{ genre: 'gare', x: 0, y: -300 }] } })
  await ouvrirGarde(page)
  await page.getByRole('button', { name: 'Ranger les pièces' }).click()
  // La gare posée sur le tapis se range aussi.
  await expect(images(page).last()).toHaveText('1\u00a0gare')
  await images(page).first().dblclick()
  await expect(images(page).first()).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(600)
  await images(page).first().click()
  await expect(images(page).first()).toHaveAttribute('aria-pressed', 'false')
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mon ovale')
})

test('à 320 px et texte à 200 %, au clavier : tout se coche, rien ne dépasse, les cibles sont grandes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await semerAuPremierChargement(page, { inventaire: CAISSE, favoris: [{ circuit: CIRCUIT, ajoute: 1, monte: { dernier: 1, fois: 1 } }] })
  await ouvrirGarde(page)
  for (const taille of ['100%', '200%']) {
    await page.addStyleTag({ content: `html { font-size: ${taille} !important }` })
    if (taille === '100%') await page.getByRole('button', { name: 'Ranger les pièces' }).click()
    for (const b of await images(page).all()) {
      const boite = (await b.boundingBox())!
      expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(60)
    }
    const deborde = await page.locator('.rangement').evaluate((c) => [...c.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > 320.5).length)
    expect(deborde).toBe(0)
  }
  for (let i = 0; i < 3; i++) {
    await images(page).nth(i).focus()
    await page.keyboard.press(i % 2 ? 'Space' : 'Enter')
  }
  await page.getByRole('button', { name: 'C’est fini' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('C’est rangé')).toBeFocused()
})
