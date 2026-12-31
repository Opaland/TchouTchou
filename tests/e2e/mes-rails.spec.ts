import { expect, test, type Locator } from '@playwright/test'
import { arriver, recharger } from './entree'

/** Entier dans l'écran et recouvert par rien, sans défiler. */
const estPeint = (cible: Locator) =>
  cible.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return r.width > 0 && r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && el.contains(dessus)
  })

test('les coffrets passent avant le comptage par photo, qui se dit payant', async ({ page }) => {
  await arriver(page)
  const coffret = (await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).boundingBox())!
  const photo = page.getByRole('button', { name: 'Compter avec des photos' })
  await photo.scrollIntoViewIfNeeded()
  const y = await photo.evaluate((b) => b.getBoundingClientRect().top + window.scrollY)
  const yCoffret = await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).evaluate((b) => b.getBoundingClientRect().top + window.scrollY)
  expect(coffret).toBeTruthy()
  expect(y).toBeGreaterThan(yCoffret)
  await expect(page.getByText('Une analyse par photo est un service payant')).toBeVisible()
})

test('dès qu’il y a des rails, « Chercher des circuits » reste sous le pouce, loin de « Vider la caisse »', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 45/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  const chercher = page.getByRole('button', { name: 'Chercher des circuits' })
  // Sans défiler : le bouton est dans l'écran, au-dessus du menu.
  const cadre = (await chercher.boundingBox())!
  const menu = (await page.getByRole('navigation', { name: 'Menu principal' }).boundingBox())!
  expect(cadre.y).toBeGreaterThanOrEqual(0)
  expect(cadre.y + cadre.height).toBeLessThanOrEqual(menu.y + 1)
  // « Vider la caisse » n'est pas collé à lui : un doigt qui tape à côté ne vide rien.
  const vider = page.getByRole('button', { name: 'Vider la caisse' })
  await vider.scrollIntoViewIfNeeded()
  const v = (await vider.boundingBox())!
  const c = (await chercher.boundingBox())!
  const ecart = Math.max(v.y - (c.y + c.height), c.y - (v.y + v.height))
  expect(ecart).toBeGreaterThanOrEqual(24)
})

for (const defile of [false, true]) {
  test(`un coffret touché reste sous le doigt quand le bandeau « Annuler » arrive${defile ? ', page défilée' : ''}`, async ({ page }) => {
    await arriver(page)
    for (const nom of [/Ajouter Lillabo 50/, /Ajouter Lillabo 20/]) {
      const coffret = page.getByRole('button', { name: nom })
      if (defile) await coffret.evaluate((b) => window.scrollBy(0, b.getBoundingClientRect().top - 90))
      const avant = (await coffret.boundingBox())!.y
      await coffret.click()
      await expect(page.getByRole('button', { name: /^Annuler ce changement/ })).toBeVisible()
      // Deux images, le temps que le navigateur pose la page.
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))))
      expect(Math.abs((await coffret.boundingBox())!.y - avant)).toBeLessThan(2)
    }
  })
}

const TAILLES = [[320, 568], [390, 664], [390, 844], [844, 390], [1280, 800]] as const

for (const [width, height] of TAILLES) {
  test(`« Annuler » est sous les yeux dès qu’un coffret est ajouté, même après un rechargement, en ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await arriver(page)
    const annuler = page.getByRole('button', { name: /^Annuler ce changement/ })
    await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
    await expect.poll(() => estPeint(annuler)).toBe(true)
    await recharger(page)
    const lot = page.getByRole('button', { name: 'Ajouter Lillabo lot de 10 rails' })
    await lot.evaluate((b) => window.scrollBy(0, b.getBoundingClientRect().top - 60))
    await lot.click()
    await expect(annuler).toHaveAccessibleName('Annuler ce changement (2)')
    await expect.poll(() => estPeint(annuler)).toBe(true)
    // « Chercher des circuits » garde sa place à côté, et rien ne défile de côté.
    await expect.poll(() => estPeint(page.getByRole('button', { name: 'Chercher des circuits' }))).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
}

for (const [quoi, x] of [['« Chercher des circuits »', 60], ['« Annuler »', 330]] as const) {
  test(`tapoter là où ${quoi} va surgir ajoute un coffret, et rien d’autre`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await arriver(page)
    const lot = page.getByRole('button', { name: 'Ajouter Lillabo lot de 10 rails' })
    // Le coffret juste au-dessus du menu, là où la barre du bas arrivera.
    const y = (await page.getByRole('navigation', { name: 'Menu principal' }).boundingBox())!.y - 34
    await lot.evaluate((b, cible) => window.scrollBy(0, b.getBoundingClientRect().top + 24 - cible), y)
    for (let i = 0; i < 5; i++) {
      await page.mouse.click(x, y)
      await page.waitForTimeout(100)
    }
    // Un appui posé, mais avant d'avoir vu la barre arriver : rien non plus.
    await page.waitForTimeout(500)
    await page.mouse.click(x, y)
    await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
    await expect(page.locator('.chapo')).toContainText('10 pièces dans la caisse')
    // Le coffret, recouvert par la barre, est remonté au-dessus d'elle.
    expect(await estPeint(lot)).toBe(true)
    // La barre vue, un appui dessus compte.
    await page.waitForTimeout(1300)
    await page.mouse.click(x, y)
    if (x < 200) await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toHaveCount(0)
    else await expect(page.getByRole('button', { name: 'C’est annulé' })).toBeVisible()
  })
}

test('texte à 200 % : « Annuler » et « C’est annulé » restent dans la largeur de l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await arriver(page)
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  const dansLaLargeur = (nom: RegExp) => page.getByRole('button', { name: nom }).evaluate((b) => b.getBoundingClientRect().left >= 0 && b.getBoundingClientRect().right <= 390)
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await expect.poll(() => dansLaLargeur(/^Annuler ce changement/)).toBe(true)
  await page.waitForTimeout(1300)
  await page.getByRole('button', { name: /^Annuler ce changement/ }).click()
  await expect.poll(() => dansLaLargeur(/C’est annulé/)).toBe(true)
})

test('en 320 px, « C’est annulé » garde sa marge et la barre sa hauteur', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  const barre = page.locator('.barre-suite')
  const avant = (await barre.boundingBox())!.height
  await page.waitForTimeout(1300)
  await page.getByRole('button', { name: /^Annuler ce changement/ }).click()
  const fini = (await page.getByRole('button', { name: 'C’est annulé' }).boundingBox())!
  expect(fini.x + fini.width).toBeLessThanOrEqual(320 - 12)
  expect((await barre.boundingBox())!.height).toBe(avant)
})

test('dans un champ de nombre, « 2,5 » ne devient pas 25, et d’autres chiffres ne vident rien', async ({ page }) => {
  await arriver(page)
  const champ = page.getByLabel('Nombre de pièces : Droite longue')
  await champ.click()
  // Touche à touche, comme au clavier du téléphone.
  await champ.pressSequentially('2,5')
  await champ.blur()
  await expect(champ).toHaveValue('2')
  for (const [saisie, lu] of [['4.0', '4'], ['1e3', '1'], ['３４', '34'], ['٣٤', '34'], ['abc', '34']] as const) {
    await champ.fill(saisie)
    await champ.blur()
    await expect(champ).toHaveValue(lu)
  }
})

test('taper « 0,5 » ne retire pas la pièce : le nombre d’avant revient', async ({ page }) => {
  await arriver(page)
  const champ = page.getByLabel('Nombre de pièces : Droite longue')
  await champ.fill('4')
  await champ.blur()
  await champ.click()
  // Touche à touche : le « 0 » passe d'abord, puis la virgule et le 5.
  await champ.pressSequentially('0,5')
  await champ.blur()
  await expect(champ).toHaveValue('4')
  await recharger(page)
  await expect(champ).toHaveValue('4')
})

test('les lettres ne restent pas dans un champ de nombre (issue 614)', async ({ page }) => {
  await arriver(page)
  const champ = page.getByLabel('Nombre de pièces : Droite longue')
  await champ.fill('4')
  await champ.press('End')
  await champ.pressSequentially('a')
  await expect(champ).toHaveValue('4')
  // Au milieu du nombre non plus, et la suite ne se perd pas.
  await champ.fill('12')
  await champ.press('ArrowLeft')
  await champ.pressSequentially('é')
  await expect(champ).toHaveValue('12')
  // Seules : le champ reste vide le temps de la saisie, la valeur d'avant est gardée.
  await champ.blur()
  await champ.click()
  await champ.pressSequentially('abc')
  await expect(champ).toHaveValue('')
  await champ.blur()
  await expect(champ).toHaveValue('12')
})

for (const [quoi, moins, nombre] of [
  ['un rail', 'Retirer une pièce : Tunnel', 'Nombre de pièces : Tunnel'],
  ['un véhicule', 'Retirer un véhicule : Voiture de voyageurs', 'Nombre de véhicules : Voiture de voyageurs'],
] as const) {
  test(`au clavier, le compteur d’${quoi} arrivé à zéro garde le focus`, async ({ page }) => {
    await arriver(page)
    await page.getByLabel(nombre).fill('1')
    const bouton = page.getByRole('button', { name: moins })
    await bouton.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel(nombre)).toHaveValue('0')
    await expect(bouton).toBeDisabled()
    await expect(bouton).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel(nombre)).toHaveValue('0')
    await expect(bouton).toBeFocused()
  })
}

test('caisse vide, le bouton du bas mène aux circuits d’essai', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Voir des circuits d’essai' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
  await expect(page.locator('.chapo')).toContainText('en attendant votre caisse')
})

test('à 360 px, la réserve sur les coffrets se lit avant leurs boutons, dès le premier écran', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await arriver(page)
  const reserve = (await page.getByText('à vérifier sur votre boîte').first().boundingBox())!
  const coffret = (await page.getByRole('button', { name: /Ajouter Lillabo/ }).first().boundingBox())!
  expect(reserve.y + reserve.height).toBeLessThanOrEqual(coffret.y)
  expect(reserve.y + reserve.height).toBeLessThanOrEqual(640)
})

test('à 390 px, les trois cartes de véhicules ont la même hauteur, avec des boutons de 48 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await arriver(page)
  const cartes = page.locator('.vehicules .vehicule')
  await expect(cartes).toHaveCount(3)
  const hauteurs = await cartes.evaluateAll((l) => l.map((c) => c.getBoundingClientRect().height))
  expect(Math.max(...hauteurs) - Math.min(...hauteurs), String(hauteurs)).toBeLessThan(1)
  for (const b of await cartes.locator('button').all()) {
    const cadre = (await b.boundingBox())!
    expect(Math.min(cadre.width, cadre.height)).toBeGreaterThanOrEqual(48)
  }
})

test('barre étroite : caisse redevenue vide, le bouton du bas ne dit pas « Voir » tout seul (issue 856)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await page.waitForTimeout(600)
  await page.locator('.barre-suite .annulation .bouton').click()
  await expect(page.getByRole('button', { name: 'C’est annulé' })).toBeVisible()
  // Les mots qu'on voit : ceux rangés hors de l'écran pour le seul lecteur d'écran ne comptent pas.
  const vus = () =>
    page.locator('.barre-suite > .bouton').evaluate((b) => {
      const copie = b.cloneNode(true) as HTMLElement
      const originaux = [...b.querySelectorAll('*')]
      const copies = [...copie.querySelectorAll('*')]
      originaux.forEach((e, i) => e.getBoundingClientRect().width <= 1 && copies[i]!.remove())
      return copie.textContent!.trim()
    })
  await expect.poll(vus).toBe('Idées')
  await page.locator('.barre-suite > .bouton').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})
