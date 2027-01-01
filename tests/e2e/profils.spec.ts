import { expect, test, type Page } from '@playwright/test'
import { arriverAvec, deuxAppuis } from './entree'
import { ouvrirReglages } from './porte'
import { caisses50 } from '../unit/caisses'

/** Un profil par enfant (issue 17) : on touche sa locomotive de couleur et on retrouve les circuits qu'on garde. */

const G = { piece: 'courbe-grande', sens: 1 } as const
const D = { piece: 'droite-courte' } as const
const ROND = { id: 'a', nom: 'Le rond', elements: Array(8).fill(G) }
const OVALE = { id: 'b', nom: 'L’ovale', elements: [G, G, G, G, D, G, G, G, G, D] }
const ETAT = { favoris: [{ circuit: ROND, ajoute: 1 }, { circuit: OVALE, ajoute: 2 }], inventaire: caisses50(1), graine: 1 }

const menu = (page: Page, nom: string) => page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: nom }).click()
const qui = (page: Page) => page.getByRole('group', { name: 'Qui joue ?' })
const carte = (page: Page, nom: string) => page.getByRole('button', { name: `Ouvrir le circuit ${nom}` })
const coeur = (page: Page, nom: string) => page.getByRole('listitem').filter({ has: carte(page, nom) }).locator('.coeur')
const large = async (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const [nom, taille] of [['droit', { width: 320, height: 568 }], ['couche', { width: 700, height: 390 }]] as const)
  test(`deux enfants, chacun ses circuits et sa couleur (${nom})`, async ({ page }, info) => {
    await page.setViewportSize(taille)
    await arriverAvec(page, ETAT)
    await menu(page, 'Mes circuits')
    await expect(qui(page)).toHaveCount(0)

    await ouvrirReglages(page)
    const profils = page.getByRole('group', { name: 'Les profils' })
    for (const couleur of ['Vert', 'Rose']) {
      const b = profils.getByRole('button', { name: couleur })
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(60)
      await b.click()
      await expect(b).toHaveAttribute('aria-pressed', 'true')
    }
    await profils.scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath(`profils-reglages-${nom}.png`) })

    await menu(page, 'Mes circuits')
    const vert = qui(page).getByRole('button', { name: 'Vert' })
    const rose = qui(page).getByRole('button', { name: 'Rose' })
    for (const b of await qui(page).getByRole('button').all()) {
      const boite = (await b.boundingBox())!
      expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(60)
    }
    await expect(qui(page)).toBeInViewport({ ratio: 1 })
    await vert.click()
    // Gardés avant les profils : à tout le monde.
    await expect(carte(page, 'Le rond')).toBeVisible()
    await page.screenshot({ path: info.outputPath(`profils-mes-circuits-${nom}.png`) })
    // Vert n'en veut plus : la carte reste sous le doigt, et Rose la garde.
    await deuxAppuis(coeur(page, 'Le rond'))
    await expect(coeur(page, 'Le rond')).toHaveAttribute('data-garde', 'false')
    await rose.click()
    await expect(coeur(page, 'Le rond')).toHaveAttribute('data-garde', 'true')
    await vert.click()
    await expect(carte(page, 'Le rond')).toHaveCount(0)
    await expect(carte(page, 'L’ovale')).toBeVisible()

    // Sur la fiche, le petit train du plan est de sa couleur.
    await carte(page, 'L’ovale').click()
    await expect(page.locator('[data-voiture="locomotive"] rect[fill="#1d7a34"]').first()).toBeAttached()
    await page.goto('/')
    await menu(page, 'Mes circuits')
    await expect(vert).toHaveAttribute('aria-pressed', 'true')

    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    expect(await large(page)).toBeLessThanOrEqual(0)
    await qui(page).scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath(`profils-texte-double-${nom}.png`) })
  })

test('« Tout remettre à neuf » annonce les profils, et les rend', async ({ page }) => {
  await arriverAvec(page, { ...ETAT, profils: ['vert', 'rose'], profil: 'rose' })
  await ouvrirReglages(page)
  await page.getByRole('button', { name: 'Tout remettre à neuf' }).click()
  await expect(page.getByRole('group', { name: 'Tout remettre à neuf ?' })).toContainText('2 profils par enfant')
  await page.getByRole('button', { name: 'Oui, tout remettre à neuf' }).click()
  await menu(page, 'Mes circuits')
  await expect(qui(page)).toHaveCount(0)
  await ouvrirReglages(page)
  await page.getByRole('button', { name: 'Tout remettre comme avant' }).click()
  await menu(page, 'Mes circuits')
  await expect(qui(page).getByRole('button', { name: 'Rose' })).toHaveAttribute('aria-pressed', 'true')
})

test('là où l’on garde un circuit, une pastille dit quel profil est actif et mène au choix', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await arriverAvec(page, { ...ETAT, profils: ['vert', 'rose'], profil: 'rose' })
  const pastille = page.getByRole('button', { name: 'Profil actif : Rose. Changer de profil' })
  const auChoix = async () => {
    await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
    await expect(qui(page).getByRole('button', { name: 'Rose' })).toHaveAttribute('aria-pressed', 'true')
    // Sur « Mes circuits », les locomotives le disent déjà.
    await expect(pastille).toHaveCount(0)
  }
  const regarder = async (ecran: string) => {
    await expect(pastille).toBeInViewport({ ratio: 1 })
    const boite = (await pastille.boundingBox())!
    expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(44)
    expect(await large(page)).toBeLessThanOrEqual(0)
    // En haut à droite de l'écran, ou sur la ligne de « Sortir » : jamais seule sur une ligne, ni sur un texte.
    const titre = (await page.getByRole('heading', { level: 1 }).boundingBox())!
    if (ecran !== 'atelier') expect(boite.x).toBeGreaterThan(200)
    expect(boite.y).toBeLessThan(titre.y)
    for (const texte of [page.getByRole('heading', { level: 1 }), page.locator('main .retour')]) {
      if ((await texte.count()) === 0) continue
      const t = (await texte.first().boundingBox())!
      expect(t.x + t.width <= boite.x || t.x >= boite.x + boite.width || t.y >= boite.y + boite.height || t.y + t.height <= boite.y).toBe(true)
    }
    await page.screenshot({ path: info.outputPath(`pastille-${ecran}.png`) })
  }
  await menu(page, 'Idées')
  await regarder('idees')
  await pastille.click()
  await auChoix()

  await carte(page, 'Le rond').click()
  await regarder('fiche')
  await pastille.click()
  await auChoix()

  await menu(page, 'Idées')
  await page.getByRole('button', { name: 'Inventer un circuit' }).first().click()
  await regarder('atelier')
  await pastille.click()
  await auChoix()
})

test('sans profil actif, pas de pastille', async ({ page }) => {
  await arriverAvec(page, { ...ETAT, profils: ['vert', 'rose'], profil: null })
  await menu(page, 'Idées')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Profil actif/ })).toHaveCount(0)
})

test('à 320 px, le titre des idées tient sur une ligne à côté de la pastille (issue 1111)', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await arriverAvec(page, { ...ETAT, profils: ['vert', 'rose'], profil: 'rose' })
  await menu(page, 'Idées')
  const titre = page.getByRole('heading', { level: 1, name: 'Idées de circuits' })
  await expect(page.getByRole('button', { name: /^Profil actif/ })).toBeVisible()
  await page.screenshot({ path: info.outputPath('idees-pastille-320.png') })
  expect(await titre.evaluate((h) => h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight))).toBeLessThan(1.5)
})
