import { expect, test, type Page } from '@playwright/test'
import { arriver, deuxAppuis, jeNeLaTrouvePas, passerLePlateau } from './entree'
import { ecrireMemoire } from './memoire'

/** Une caisse, un lot d'idées à l'écran. */
async function idees(page: Page) {
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee').first()).toBeVisible()
}

const ouvrirPremier = (page: Page) => page.locator('.idee .apercu').first().click()
const hauteur = (page: Page) => page.evaluate(() => (window.history.state as { tchou?: number } | null)?.tchou ?? 0)

test('le bouton retour du téléphone referme la fiche au lieu de quitter l’application', async ({ page }) => {
  await idees(page)
  await ouvrirPremier(page)
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await page.goBack()
  // On est toujours dans l'application, sur les idées, menu revenu.
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
  expect(page.url()).toContain('localhost')
})

test('retour depuis le guide : on revient à la fiche, puis aux idées, et le guide reprend à sa pièce', async ({ page }) => {
  await idees(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await page.getByRole('button', { name: 'Pièce posée' }).click()
  await expect(page.getByText(/Pièce 2 sur/)).toBeVisible()
  await page.waitForTimeout(500)
  await jeNeLaTrouvePas(page)
  await expect(page.getByText(/Pièce 3 sur/)).toBeVisible()
  await page.goBack()
  // La fiche, pas les idées : un seul écran refermé par appui.
  const reprendre = page.getByRole('button', { name: /Reprendre le montage : pièce 3 sur/ })
  await expect(reprendre).toBeVisible()
  await reprendre.click()
  await expect(page.getByText(/Pièce 3 sur/)).toBeVisible()
  await expect(page.getByText(/On reprend où tu t’étais arrêté/)).toBeVisible()
  // La pièce introuvable n'est pas oubliée : au bout du guide, le bilan la compte.
  const total = Number((await page.locator('.rang').innerText()).match(/sur (\d+)/)![1])
  for (let n = 3; n <= total; n++) {
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    if (n < total) await expect(page.getByText(new RegExp(`Pièce ${n + 1} sur`))).toBeVisible()
    await page.waitForTimeout(500)
  }
  await expect(page.getByRole('heading', { name: /il manque 1 pièce/ })).toBeVisible()
  await page.goBack()
  // Un guide mené au bout ne se reprend pas.
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
})

test('le guide reprend à sa pièce après un rechargement, et « Recommencer au début » repart de la première', async ({ page }) => {
  await idees(page)
  const nom = await page.locator('.idee h2, .idee h3').first().innerText()
  await page.locator('.idee').first().getByRole('button', { name: /^Garder/ }).click()
  await ouvrirPremier(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    await expect(page.getByText(new RegExp(`Pièce ${i + 2} sur`))).toBeVisible()
    await page.waitForTimeout(500)
  }
  // La fiche d'un circuit gardé reste ouverte.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible()
  await page.getByRole('button', { name: /Reprendre le montage : pièce 4 sur/ }).click()
  await expect(page.getByText(/Pièce 4 sur/)).toBeVisible()
  await deuxAppuis(page.getByRole('button', { name: 'Recommencer au début' }))
  await expect(page.getByText(/Pièce 1 sur/)).toBeVisible()
  await expect(page.getByText(/On reprend/)).toHaveCount(0)
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  // Et l'appareil l'a oublié aussi : après un rechargement, rien à reprendre.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
})

test('refermer par le bouton de la page ne laisse pas d’entrée en trop : le retour suivant quitte vraiment', async ({ page }) => {
  await idees(page)
  for (let i = 0; i < 2; i++) {
    await ouvrirPremier(page)
    await expect.poll(() => hauteur(page)).toBe(1)
    await page.getByRole('button', { name: 'Retour aux circuits' }).click()
    await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
    await expect.poll(() => hauteur(page)).toBe(0)
  }
  await page.goBack()
  await expect.poll(() => page.url()).toBe('about:blank')
})

test('retour depuis l’atelier, Ma pièce et le comptage par photos : on revient à l’onglet', async ({ page }) => {
  await idees(page)
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(page.getByRole('heading', { name: /atelier/i })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await expect(page.getByRole('heading', { name: 'Ma pièce' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  await expect(page.getByRole('button', { name: 'Compter avec des photos' })).toHaveCount(0)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Mes rails' })).toBeVisible()
  expect(page.url()).toContain('localhost')
})

test('un circuit reçu par lien : retour referme la fiche, l’adresse est nettoyée et le circuit ne revient pas', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await expect(page.getByRole('heading', { name: 'Rond' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Rond' })).toHaveCount(0)
  expect(new URL(page.url()).hash).toBe('')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Rond' })).toHaveCount(0)
})

test('un circuit reçu par lien : « Retour aux circuits » le referme pour de bon, et recharger la fiche la garde', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await expect(page.getByRole('heading', { name: 'Rond' })).toBeVisible()
  // Recharger tant que la fiche est ouverte : le lien est toujours dans l'adresse.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Rond' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await expect.poll(() => hauteur(page)).toBe(0)
  await expect(page.getByRole('heading', { level: 1, name: 'Rond' })).toHaveCount(0)
  expect(new URL(page.url()).hash).toBe('')
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
})

test('retour en plein écran : on quitte le plein écran, pas la fiche', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'En relief' }).click()
  await page.getByRole('button', { name: 'Plein écran' }).click()
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'true')
  await page.goBack()
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'false')
  await expect(page.getByRole('heading', { name: 'Rond' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
})

test('un second lien ouvert pendant le guide de montage montre son circuit', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await page.evaluate(() => { window.location.hash = '#circuit=LGGGGLGGGG&nom=Ovale' })
  await expect(page.getByRole('heading', { name: 'Ovale' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Ovale' })).toHaveCount(0)
})

test('l’écran reste allumé pendant le montage, et le verrou est rendu en quittant', async ({ page }) => {
  await page.addInitScript(() => {
    const compte = { pris: 0, rendus: 0 }
    ;(window as unknown as { verrous: typeof compte }).verrous = compte
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: async () => (compte.pris++, { release: async () => void compte.rendus++ }) },
    })
  })
  const verrous = () => page.evaluate(() => (window as unknown as { verrous: { pris: number; rendus: number } }).verrous)
  await idees(page)
  await ouvrirPremier(page)
  expect((await verrous()).pris).toBe(0)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await expect.poll(async () => (await verrous()).pris).toBe(1)
  expect((await verrous()).rendus).toBe(0)
  await page.getByRole('button', { name: 'Quitter le montage' }).click()
  await expect.poll(async () => (await verrous()).rendus).toBe(1)
  // Par le bouton retour du téléphone aussi.
  await page.getByRole('button', { name: /Monter ce circuit|Reprendre le montage/ }).click()
  await passerLePlateau(page)
  await expect.poll(async () => (await verrous()).pris).toBe(2)
  await page.goBack()
  await expect.poll(async () => (await verrous()).rendus).toBe(2)
})

test('un circuit reçu par lien se retrouve dans « Mes circuits » après « Retour aux circuits », et retiré il ne revient pas au rechargement', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond%20de%20papi')
  await expect(page.getByText(/rangé dans «\sMes circuits\s»/)).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await page.getByRole('button', { name: 'Ouvrir le circuit Rond de papi' }).click()
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toBeVisible()
  // Le même lien, rouvert, puis retiré : recharger la page ne le remet pas.
  await page.goto('/#circuit=DDDDLDDDDL&nom=Autre')
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder ce circuit' }))
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Autre' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Garder ce circuit', exact: true })).toHaveAttribute('aria-pressed', 'false')
  // Partir ailleurs et revenir par « Précédent » non plus.
  await page.goto('about:blank')
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Garder ce circuit', exact: true })).toHaveAttribute('aria-pressed', 'false')
})

for (const facon of ['le bouton de la page', 'le retour du téléphone'] as const) {
  test(`quitter une fiche par ${facon} ramène à la carte ouverte, pas en haut de la liste`, async ({ page }) => {
    await idees(page)
    const derniere = page.locator('.idee').last()
    await derniere.scrollIntoViewIfNeeded()
    const avant = (await derniere.boundingBox())!.y
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
    await derniere.locator('.apercu').click()
    // La fiche, elle, s'ouvre par le haut.
    await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    if (facon === 'le bouton de la page') await page.getByRole('button', { name: 'Retour aux circuits' }).click()
    else await page.goBack()
    await expect(derniere).toBeVisible()
    await expect.poll(async () => Math.abs((await derniere.boundingBox())!.y - avant)).toBeLessThan(4)
    // Un autre écran s'ouvre toujours par le haut.
    await page.locator('nav.train button', { hasText: 'Mes rails' }).click()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    await page.locator('nav.train button', { hasText: 'Idées' }).click()
    await expect(derniere).toBeAttached()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  })
}

test('quitter la solution d’un défi ramène à ce défi, même si la liste se calcule à nouveau', async ({ page }) => {
  await idees(page)
  await page.getByRole('button', { name: 'Des défis' }).first().click()
  const solution = page.getByRole('button', { name: /^La solution/ }).last()
  await solution.scrollIntoViewIfNeeded()
  const avant = (await solution.boundingBox())!.y
  await solution.click()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await page.goBack()
  await expect.poll(async () => Math.abs(((await solution.boundingBox())?.y ?? 9999) - avant)).toBeLessThan(4)
})

test('un bloc qui revient au-dessus de la carte ouverte ne la pousse pas hors de l’écran', async ({ page }) => {
  await page.goto('/')
  // Une petite caisse : deux tirages suffisent pour que tout soit « déjà vu », et la suggestion de pièces s'affiche.
  await ecrireMemoire(page, { inventaire: { 'courbe-grande': 8, 'droite-longue': 2, 'droite-courte': 2 }, graine: 1 })
  await page.reload()
  await page.getByRole('button', { name: /D.autres idées/ }).click()
  await expect(page.locator('.renfort')).toBeVisible()
  const carte = page.locator('.idee').nth(1)
  await carte.scrollIntoViewIfNeeded()
  const avant = (await carte.boundingBox())!.y
  await carte.locator('.apercu').click()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await page.goBack()
  await expect(page.locator('.renfort')).toBeVisible()
  await expect.poll(async () => Math.abs((await carte.boundingBox())!.y - avant)).toBeLessThan(4)
})

test('au clavier, quitter une fiche rend le focus à la carte : Tab continue de là', async ({ page }) => {
  await idees(page)
  const apercu = page.locator('.idee').last().locator('.apercu')
  await apercu.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await page.goBack()
  await expect(apercu).toBeFocused()
})
