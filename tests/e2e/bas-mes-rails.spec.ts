import { expect, test, type Page } from '@playwright/test'
import { arriver, arriverAvec } from './entree'
import { franchirLaPorte, ouvrirReglages } from './porte'

/** Constats bas de « Mes rails » et de Réglages, relevés aux audits de la version 1.16.0. */
const panneau = (page: Page) => page.locator('.quelle-piece')
const mesurer = async (page: Page, cm: string) => {
  await panneau(page).locator('summary').click()
  await page.getByLabel('Longueur du rail, en centimètres').pressSequentially(cm)
  await expect(panneau(page).locator('.quelle-liste').first()).toBeVisible()
}
const titres = (page: Page) => page.locator('main h2').allTextContents()

for (const largeur of [320, 360, 390, 1280]) {
  test(`« Quelle est cette pièce ? » en ${largeur} px : chaque réponse sur une rangée, « Ajouter » près du nom (issue 1012)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 })
    await arriver(page)
    await mesurer(page, '14,4')
    const cartes = panneau(page).locator('.quelle-liste li')
    await expect(cartes).toHaveCount(7)
    const mesures = await cartes.evaluateAll((l) => l.map((li) => {
      const [nom, bouton] = [li.querySelector('.quelle-nom')!.getBoundingClientRect(), li.querySelector('button')!.getBoundingClientRect()]
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      return { cote: bouton.top < nom.bottom && bouton.left >= nom.right, enRem: li.getBoundingClientRect().width / rem, texte: li.textContent }
    }))
    for (const m of mesures) {
      expect(m.cote, m.texte!).toBe(true)
      expect(m.enRem, m.texte!).toBeLessThanOrEqual(34.1)
    }
    if (largeur < 390) return
    // Le gabarit des courbes suit à moins d'un écran du haut des réponses.
    const haut = (await cartes.first().boundingBox())!.y
    expect((await panneau(page).getByRole('heading', { name: /gabarit des courbes/ }).boundingBox())!.y - haut).toBeLessThan(844)
    if (process.env.CAPTURES) await panneau(page).screenshot({ path: `/tmp/caisse/bas-quelle-${largeur}.png` })
  })
}

test('au lecteur d’écran, la première pièce possible est nommée (issue 1015)', async ({ page }) => {
  await arriver(page)
  await mesurer(page, '14,4')
  await expect(panneau(page).getByRole('status')).toHaveText('7 pièces possibles : Droite courte, et 6 autres à la suite. Regardez leur forme.')
})

test('une courbe reconnue sur le gabarit s’ajoute depuis le panneau, au clavier aussi (issue 1014)', async ({ page }) => {
  await arriver(page)
  await panneau(page).locator('summary').click()
  const grande = panneau(page).getByRole('button', { name: 'Ajouter à la caisse : Grande courbe' })
  await grande.focus()
  await page.keyboard.press('Enter')
  await expect(grande).toBeFocused()
  await expect(page.getByLabel('Nombre de pièces : Grande courbe')).toHaveValue('1')
  await expect(panneau(page).locator('.gabarit-apercu li').first()).toContainText('Déjà 1 dans la caisse')
  await expect(page.locator('.annonce-nombre')).toHaveText('Grande courbe : 1')
  await panneau(page).getByRole('button', { name: 'Ajouter à la caisse : Petite courbe' }).click()
  await expect(page.getByLabel('Nombre de pièces : Petite courbe')).toHaveValue('1')
  // La courbe serrée n'est pas dans l'application : elle ne se compte pas.
  await expect(panneau(page).locator('.gabarit-apercu button')).toHaveCount(2)
})

for (const taille of ['100%', '200%']) {
  test(`en 320 px, texte à ${taille}, le gabarit et ses boutons tiennent`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await arriver(page)
    await page.evaluate((t) => void (document.documentElement.style.fontSize = t), taille)
    await panneau(page).locator('summary').click()
    for (const b of await panneau(page).locator('.gabarit-apercu button').all()) {
      const r = (await b.boundingBox())!
      expect(r.height).toBeGreaterThanOrEqual(60)
      expect(r.x + r.width).toBeLessThanOrEqual(320)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    if (process.env.CAPTURES) await panneau(page).screenshot({ path: `/tmp/caisse/bas-gabarit-${taille}.png` })
  })
}

test('la feuille du gabarit : le mode d’emploi avant les dessins, et le nom séparé de son explication (issue 1016)', async ({ page }) => {
  await arriver(page)
  await panneau(page).locator('summary').click()
  // La feuille arrive avec le panneau ouvert : la lire avant, c'est lire une page vide.
  await expect(page.locator('.gabarit-feuille p').first()).toBeAttached()
  const lignes = (await page.locator('.gabarit-feuille p').allTextContents()).map((t) => t.replace(/\s/g, ' '))
  const emploi = lignes.findIndex((t) => t.includes('posez votre rail sur chaque dessin'))
  const premier = lignes.findIndex((t) => t.startsWith('Grande courbe'))
  expect(emploi).toBeGreaterThan(0)
  expect(emploi).toBeLessThan(premier)
  expect(lignes[premier]).toBe('Grande courbe : il en faut huit pour faire un rond.')
})

test('le bilan vient quand tout est compté, après « Autre façon de compter » (issue 1022)', async ({ page }) => {
  await arriverAvec(page, { inventaire: { 'courbe-grande': 12, 'droite-longue': 4 } })
  const ordre = (await titres(page)).filter((t) => ['Mes trains', 'Autre façon de compter', 'Le bilan de la caisse', 'Ranger les rails'].includes(t))
  expect(ordre).toEqual(['Mes trains', 'Autre façon de compter', 'Le bilan de la caisse', 'Ranger les rails'])
})

test('l’étiquette d’une rampe dit « dessin de côté » (issue 1019)', async ({ page }) => {
  await arriverAvec(page, { inventaire: { rampe: 2, 'grand-pont': 1 } })
  await page.getByRole('button', { name: 'Étiquettes pour les bacs' }).click()
  await expect(page.locator('[data-etiquette="rampe"]')).toContainText('dessin de côté')
  await expect(page.locator('.etiquettes')).not.toContainText(/vue? de côté|dessin réduit/)
})

test('Réglages : lire, calme et jeu tranquille en tête ; « bouton » et plus « tenon » (issues 1017 et 1024)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await arriver(page)
  await ouvrirReglages(page)
  expect((await titres(page)).slice(0, 8)).toEqual(['Pour mieux lire', 'Au calme', 'Sans rien à gagner', 'Un profil par enfant', 'Revenir au circuit en bois', 'Avant de monter', 'Toujours pareil', 'Mesurer mes rails'])
  await expect(page.getByRole('checkbox', { name: 'Lecture confortable' })).toBeInViewport()
  await expect(page.locator('main')).not.toContainText('tenon')
  await expect(page.locator('.mesures label').first()).toContainText('sans le bouton')
})

test('venu pour les mesures, on arrive sur les mesures ; revenu par le menu, en haut de la page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await arriver(page)
  await mesurer(page, '21,6')
  await panneau(page).getByRole('button', { name: 'Voir les mesures dans Réglages' }).click()
  await franchirLaPorte(page)
  const mesures = page.getByRole('heading', { name: 'Mesurer mes rails' })
  await expect(mesures).toBeFocused()
  await expect(mesures).toBeInViewport()
  await expect(page.getByLabel(/Droite longue/)).toBeInViewport()
  await page.getByRole('navigation').getByRole('button', { name: 'Mes rails' }).click()
  await ouvrirReglages(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeFocused()
  expect(await page.evaluate(() => scrollY)).toBe(0)
})
