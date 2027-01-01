import { expect, test, type Page } from '@playwright/test'
import { semerAuPremierChargement } from './memoire'

async function ouvrir(page: Page, inventaire: Record<string, number> = { 'courbe-grande': 12, 'droite-longue': 4, tunnel: 1 }) {
  await semerAuPremierChargement(page, { inventaire })
  await page.goto('/')
  await page.getByRole('button', { name: 'Des défis' }).click()
  await page.getByRole('button', { name: 'Casse-tête' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Casse-tête' })).toBeVisible()
}
const rails = (page: Page) => page.getByRole('group', { name: 'Poser un rail' }).getByRole('button')
const consigne = (page: Page) => page.locator('.casse-tete [role="status"]')
const restants = async (page: Page) => {
  const noms = await rails(page).evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')!))
  // Les deux sens d'une courbe partagent les mêmes rails : on ne les compte qu'une fois.
  return [...new Map(noms.map((n) => [n.replace(/ à (gauche|droite)/, ''), Number(n.split(' ').at(-1))])).values()].reduce((a, b) => a + b, 0)
}

test('casse-tête : quatre rails comptés, un indice à la fois, jusqu’à la boucle fermée', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('button', { name: '4 rails à trouver' }).click()
  expect(await restants(page)).toBe(4)
  // Un dessin par rail à prendre dans la caisse : ni plus, ni moins.
  await expect(page.locator('.casse-tete-pile .picto')).toHaveCount(4)
  await expect(page.locator('.casse-tete .indice')).toHaveCount(0)
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'Un indice' }).click()
    await expect(page.locator('.casse-tete .indice')).toHaveCount(1)
    await page.locator('.casse-tete .indice').click()
    await expect(page.locator('.casse-tete .indice')).toHaveCount(0)
  }
  await expect(consigne(page)).toContainText('La boucle est fermée.')
  await page.getByRole('button', { name: 'Un autre' }).click()
  expect(await restants(page)).toBe(4)
})

test('casse-tête : un rail se retire, et le « retour » remonte d’un écran à la fois', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('button', { name: '8 rails à trouver' }).click()
  const premier = rails(page).and(page.locator(':not([aria-disabled="true"])')).first()
  await premier.click()
  expect(await restants(page)).toBe(7)
  await page.getByRole('button', { name: 'Retirer' }).click()
  expect(await restants(page)).toBe(8)
  // Sur un petit écran, rien ne déborde sur le côté.
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  for (const bouton of await rails(page).all()) expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(64)
  await page.goBack()
  await expect(page.getByRole('button', { name: '8 rails à trouver' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeVisible()
})

test('casse-tête : trop peu de courbes, on le dit', async ({ page }) => {
  await ouvrir(page, { 'droite-longue': 3 })
  await expect(consigne(page)).toContainText('il faut plus de courbes')
  await expect(page.getByRole('button', { name: '4 rails à trouver' })).toBeDisabled()
})

/** Retient les demandes d’indice faites au worker, pour voir l’écran pendant la recherche. */
async function retenirLesIndices(page: Page) {
  await page.addInitScript(() => {
    const retenues: Array<() => void> = []
    const envoyer = Worker.prototype.postMessage as (this: Worker, message: unknown) => void
    Worker.prototype.postMessage = function (this: Worker, message: { indice?: unknown }) {
      if (message.indice) retenues.push(() => envoyer.call(this, message))
      else envoyer.call(this, message)
    } as Worker['postMessage']
    Object.assign(window, { retenues })
  })
}
const demandes = (page: Page) => page.evaluate(() => (window as unknown as { retenues: unknown[] }).retenues.length)
const repondre = (page: Page) => page.evaluate(() => (window as unknown as { retenues: Array<() => void> }).retenues.at(-1)!())
/** Pose un autre rail que le prévu : l’indice n’est plus écrit d’avance, il faut le chercher. */
async function quitterLaSolution(page: Page) {
  await page.getByRole('button', { name: '8 rails à trouver' }).click()
  await page.getByRole('button', { name: 'Un indice' }).click()
  await rails(page).and(page.locator(':not(.indice):not([aria-disabled="true"])')).first().click()
}

test('casse-tête : l’indice se cherche à l’écart, on le dit, et on ne le demande qu’une fois', async ({ page }) => {
  await retenirLesIndices(page)
  await ouvrir(page)
  await quitterLaSolution(page)
  const indice = page.getByRole('button', { name: 'Un indice' })
  await indice.click()
  await expect(consigne(page)).toHaveText('Je cherche…')
  await expect(indice).toHaveAttribute('aria-disabled', 'true')
  await indice.click({ force: true })
  expect(await demandes(page)).toBe(1)
  await repondre(page)
  await expect(consigne(page)).toContainText(/Pose le rail qui brille|Retire un rail/)
  await expect(indice).not.toHaveAttribute('aria-disabled', 'true')
})

test('casse-tête : un indice arrivé après un autre geste est ignoré', async ({ page }) => {
  await retenirLesIndices(page)
  await ouvrir(page)
  await quitterLaSolution(page)
  await page.getByRole('button', { name: 'Un indice' }).click()
  await expect(consigne(page)).toHaveText('Je cherche…')
  await page.getByRole('button', { name: 'Retirer' }).click()
  await expect(consigne(page)).not.toHaveText('Je cherche…')
  await repondre(page)
  // Le temps qu’une réponse mal écartée arriverait.
  await page.waitForTimeout(1500)
  await expect(page.locator('.casse-tete .indice')).toHaveCount(0)
})

for (const [nom, width, height] of [['320', 320, 568], ['390', 390, 700], ['couché', 700, 390]] as const) {
  test(`casse-tête : les rails à poser, la consigne et les aides tiennent à l’écran (${nom})`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    // Avec une voix sur l’appareil, le haut-parleur prend sa place à côté de la consigne : le cas le plus serré.
    await page.addInitScript(() => {
      window.speechSynthesis.getVoices = () => [{ lang: 'fr-FR', name: 'essai', localService: true }] as SpeechSynthesisVoice[]
      window.speechSynthesis.speak = () => {}
    })
    await ouvrir(page, { 'droite-longue': 20, 'droite-courte': 10, 'courbe-grande': 24, 'courbe-petite': 16 })
    // La neuvième grille de cette caisse mêle les six sortes de gestes : la plus haute. On y vient en jouant.
    await page.getByRole('button', { name: '4 rails à trouver' }).click()
    for (let partie = 0; partie < 8; partie++) {
      for (let i = 0; i < 4; i++) {
        await page.getByRole('button', { name: 'Un indice' }).click()
        await page.locator('.casse-tete .indice').click()
      }
      await page.getByRole('button', { name: 'Un autre' }).click()
    }
    await expect(rails(page)).toHaveCount(6)
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(page.getByRole('button', { name: 'Lire à voix haute' })).toBeVisible()
    const dehors = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.casse-tete-consigne .chapo, .casse-tete-pile, .casse-tete-rails .geste, .casse-tete-aides .bouton')]
          .filter((e) => {
            const r = e.getBoundingClientRect()
            if (r.top < 0 || r.left < 0 || r.bottom > window.innerHeight || r.right > window.innerWidth) return true
            // Rien ne le recouvre : le doigt l’atteint.
            return !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          })
          .map((e) => `${e.getAttribute('aria-label') ?? e.textContent} ${Math.round(e.getBoundingClientRect().bottom)}`),
      )
    expect(await dehors()).toEqual([])
    await page.getByRole('button', { name: 'Un indice' }).click()
    await expect(page.locator('.casse-tete .indice')).toHaveCount(1)
    await page.screenshot({ path: info.outputPath(`casse-tete-${nom}.png`) })
    expect(await dehors()).toEqual([])
    for (const b of await rails(page).all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    expect((await page.locator('.casse-tete-tapis').boundingBox())!.height).toBeGreaterThanOrEqual(120)
  })
}

test('casse-tête : les rails en main ne ressemblent pas aux boutons', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('button', { name: '4 rails à trouver' }).click()
  const fond = (ou: string) => page.locator(ou).first().evaluate((e) => getComputedStyle(e).backgroundColor)
  // Les boutons portent leur dessin sur une tuile verte ; ce qu’on a en main est posé à nu dans un plateau en pointillé.
  expect(await fond('.casse-tete-pile .picto')).toBe('rgba(0, 0, 0, 0)')
  expect(await fond('.casse-tete-rails .picto')).not.toBe('rgba(0, 0, 0, 0)')
  await expect(page.locator('.casse-tete-pile')).toHaveCSS('border-top-style', 'dashed')
})

test('casse-tête : après la victoire, le focus est sur « Un autre », qu’une touche tenue n’actionne pas', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('button', { name: '4 rails à trouver' }).click()
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'Un indice' }).click()
    await page.locator('.casse-tete .indice').press('Enter')
  }
  await expect(page.getByRole('button', { name: 'Un autre' })).toBeFocused()
  // Un second Entrée aussitôt est du même geste : la fête reste.
  await page.keyboard.press('Enter')
  await expect(consigne(page)).toContainText('La boucle est fermée.')
  await page.waitForTimeout(1300)
  await page.keyboard.press('Enter')
  await expect(page.locator('.casse-tete-pile')).toBeVisible()
})
