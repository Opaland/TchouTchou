import { expect, test, type Page } from '@playwright/test'
import { arriver, arriverAvec } from './entree'

/** « Quelle est cette pièce ? » (issue 81) : une longueur donne la pièce, une courbe se pose sur un gabarit imprimé. */
const panneau = (page: Page) => page.locator('.quelle-piece')
const champ = (page: Page) => page.getByLabel('Longueur du rail, en centimètres')
const mot = (page: Page) => panneau(page).getByRole('status')
const ouvrir = (page: Page) => panneau(page).locator('summary').click()

test('touche par touche, le champ garde ce qu’on tape, et la pièce se dit une fois la mesure posée', async ({ page }) => {
  await arriver(page)
  await ouvrir(page)
  await champ(page).click()
  let attendu = ''
  for (const touche of '14,65') {
    await page.keyboard.type(touche)
    attendu += touche
    await expect(champ(page)).toHaveValue(attendu)
  }
  await expect(mot(page)).toContainText('pièces possibles')
  await expect(panneau(page).locator('.quelle-liste li').first()).toContainText('Droite courte')
  // Effacer et retaper : ni zéro ajouté, ni texte remplacé, même quand il ne veut rien dire.
  await champ(page).press('ControlOrMeta+a')
  await champ(page).pressSequentially('abc')
  await expect(champ(page)).toHaveValue('abc')
  await expect(mot(page)).toContainText('Je ne lis pas cette mesure')
  await expect(panneau(page).locator('.quelle-liste')).toHaveCount(0)
  await champ(page).press('ControlOrMeta+a')
  await champ(page).press('Backspace')
  await expect(champ(page)).toHaveValue('')
  await expect(mot(page)).toHaveText('')
})

test('deux pièces de la même longueur : les deux sont montrées, et celle qu’on ajoute est comptée', async ({ page }) => {
  await arriver(page)
  await ouvrir(page)
  await champ(page).pressSequentially('24')
  await expect(mot(page)).toHaveText('2 pièces possibles : Très grande droite, et une autre à la suite. Regardez leur forme.')
  await expect(panneau(page).locator('.quelle-nom strong')).toHaveText(['Très grande droite', 'Grand pont à trois arcs'])
  const ajouter = panneau(page).getByRole('button', { name: 'Ajouter à la caisse : Très grande droite' })
  await ajouter.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Nombre de pièces : Très grande droite')).toHaveValue('1')
  await expect(page.getByLabel('Nombre de pièces : Grand pont à trois arcs')).toHaveValue('0')
  await expect(panneau(page).locator('.quelle-liste li').first()).toContainText('Déjà 1 dans la caisse')
  await expect(ajouter).toBeFocused()
  // Le nombre s'annonce comme avec « + ».
  await expect(page.locator('.annonce-nombre')).toHaveText('Très grande droite : 1')
})

test('un rail d’une autre marque : on ne l’affirme pas, on prévient de ne pas le mélanger, et « Ajouter » le dit', async ({ page }) => {
  await arriver(page)
  await ouvrir(page)
  await champ(page).pressSequentially('21,6')
  await expect(mot(page)).toContainText('Aucun rail ne fait tout à fait 21,6 cm')
  await expect(panneau(page).locator('.quelle-liste li').first()).toContainText('votre mesure a 1,1 cm de plus')
  await expect(panneau(page)).toContainText('Ne le mélangez pas')
  const quandMeme = panneau(page).getByRole('button', { name: 'Ajouter quand même à la caisse : Droite longue' })
  await expect(quandMeme).toHaveText('Ajouter quand même')
  await quandMeme.click()
  await expect(page.getByLabel('Nombre de pièces : Droite longue')).toHaveValue('1')
  // Un rail à la bonne longueur n'a pas cette mise en garde.
  await champ(page).press('ControlOrMeta+a')
  await champ(page).pressSequentially('20,5')
  await expect(mot(page)).toContainText('possibles')
  await expect(panneau(page)).not.toContainText('Ne le mélangez pas')
  await expect(panneau(page).getByRole('button', { name: 'Ajouter à la caisse : Droite longue' })).toHaveText('Ajouter')
  await champ(page).press('ControlOrMeta+a')
  await champ(page).pressSequentially('21,6')
  await panneau(page).getByRole('button', { name: 'Voir les mesures dans Réglages' }).click()
  await expect(page.getByRole('heading', { name: 'Réglages', level: 1 })).toBeVisible()
})

test('une mesure qui ne peut être qu’en millimètres est comprise, et l’écran le dit ; le texte tapé reste', async ({ page }) => {
  await arriver(page)
  await ouvrir(page)
  await champ(page).pressSequentially('144')
  await expect(mot(page)).toContainText('J’ai compris des millimètres : 144 mm font 14,4 cm.')
  await expect(champ(page)).toHaveValue('144')
  await expect(panneau(page).locator('.quelle-liste li').first()).toContainText('Droite courte')
  await champ(page).press('ControlOrMeta+a')
  await champ(page).pressSequentially('2')
  // Entrée n'attend pas.
  await champ(page).press('Enter')
  await expect(mot(page)).toHaveText('2 cm, c’est trop court pour un rail. Vérifiez la mesure.')
  await expect(panneau(page).locator('.quelle-liste')).toHaveCount(0)
})

test('le gabarit s’imprime seul, sur une feuille, au millimètre', async ({ page }) => {
  await arriverAvec(page, { inventaire: { 'courbe-grande': 12, 'droite-longue': 4 } })
  await ouvrir(page)
  await page.evaluate(() => {
    window.print = () => void ((window as unknown as { imprime: string }).imprime = document.documentElement.dataset.imprime ?? '')
  })
  await panneau(page).getByRole('button', { name: 'Imprimer le gabarit' }).click()
  expect(await page.evaluate(() => (window as unknown as { imprime: string }).imprime)).toBe('gabarit')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('#racine')).toBeHidden()
  const feuille = page.locator('.gabarit-feuille')
  await expect(feuille.locator('.gabarit-courbe')).toHaveCount(3)
  // Un millimètre CSS vaut 96 / 25,4 pixels : le trait de contrôle et la grande courbe se mesurent.
  const mm = (l: string) => feuille.locator(l).first().evaluate((e) => (e.getBoundingClientRect().width * 25.4) / 96)
  expect(await mm('.gabarit-regle path')).toBeCloseTo(100, 0)
  expect(await mm('.gabarit-courbe path')).toBeCloseTo(172.2, 0)
  for (const format of ['A4', 'Letter'] as const) {
    // Chaque impression se termine par `afterprint`, qui rend la page : le gabarit se redemande.
    await panneau(page).getByRole('button', { name: 'Imprimer le gabarit', includeHidden: true }).evaluate((b: HTMLElement) => b.click())
    const pdf = await page.pdf({ format, ...(process.env.CAPTURES ? { path: `/tmp/caisse/gabarit-${format}.pdf` } : {}) })
    expect((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length, format).toBe(1)
  }
  // La feuille partie, la page s'imprime de nouveau comme avant.
  await expect(feuille).toBeHidden()
  await expect(page.locator('#racine')).toBeVisible()
})

for (const taille of ['100%', '200%']) {
  test(`en 320 px, texte à ${taille}, rien ne sort de l’écran`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await arriver(page)
    await page.evaluate((t) => void (document.documentElement.style.fontSize = t), taille)
    await ouvrir(page)
    await champ(page).pressSequentially('5')
    await expect(panneau(page).locator('.quelle-liste li')).toHaveCount(4)
    const deborde = await panneau(page).evaluate((s) => [...s.querySelectorAll('*')].filter((e) => !e.closest('svg') && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.outerHTML.slice(0, 80)))
    expect(deborde).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    const bouton = (await panneau(page).getByRole('button', { name: /^Ajouter à la caisse/ }).first().boundingBox())!
    expect(bouton.height).toBeGreaterThanOrEqual(60)
    if (process.env.CAPTURES) await panneau(page).screenshot({ path: `/tmp/caisse/quelle-${taille}.png` })
    // La mise en garde et « Ajouter quand même » tiennent aussi.
    await champ(page).press('ControlOrMeta+a')
    await champ(page).pressSequentially('216')
    await expect(panneau(page)).toContainText('Ne le mélangez pas')
    expect(await panneau(page).evaluate((s) => [...s.querySelectorAll('*')].filter((e) => !e.closest('svg') && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.outerHTML.slice(0, 80)))).toEqual([])
    if (process.env.CAPTURES) await panneau(page).screenshot({ path: `/tmp/caisse/quelle-ecart-${taille}.png` })
  })
}
