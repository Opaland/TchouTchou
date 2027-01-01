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
    await expect(coeur(page, 'Le rond')).toHaveAttribute('aria-pressed', 'false')
    await rose.click()
    await expect(coeur(page, 'Le rond')).toHaveAttribute('aria-pressed', 'true')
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
