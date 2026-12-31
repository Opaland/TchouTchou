import { expect, test, type Page } from '@playwright/test'
import { arriver, remplirCaisse } from './entree'

// Lot 134 : longueur de voie, durée du tour, trois notes, et l'ordre des idées.

const deborde = async (page: Page) => (await page.evaluate(() => document.documentElement.scrollWidth)) - page.viewportSize()!.width

test('la fiche dit la longueur, la durée du tour et trois notes', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  const bloc = page.locator('.bloc-notes')
  await expect(bloc.locator('.mesures-tour')).toHaveText(/1,29\sm de voie, environ\s10 s le tour en roulant «\sDoucement\s»\./)
  await expect(bloc.getByRole('listitem').filter({ hasText: 'Amusant : 1 sur 3' })).toBeVisible()
  await expect(bloc.locator('[data-note=tournis]')).toHaveAttribute('data-valeur', '3')
  await expect(bloc.locator('[data-note=tournis] .pleine')).toHaveCount(3)
  await bloc.getByText(/D’où viennent ces notes/).focus()
  await page.keyboard.press('Enter')
  await expect(bloc.getByText(/plus long enchaînement de courbes/)).toBeVisible()
})

test('le train de la vue en relief met bien le temps annoncé', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'En relief' }).click()
  const sonde = () => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => { vitesse: number; tour: number } | undefined }).sonde())
  // Sur un rond, une fois lancé, le train va toujours à la même vitesse : un tour dure sa longueur divisée par elle.
  await expect.poll(async () => (await sonde())?.vitesse ?? 0).toBeGreaterThan(127)
  const { vitesse, tour } = (await sonde())!
  expect(vitesse).toBeLessThan(130)
  await expect(page.locator('.mesures-tour')).toContainText(new RegExp(`environ\\s${Math.round(tour / vitesse / 5) * 5} s`))
})

test('les idées se rangent par longueur, au clavier, et l’ordre tient au retour d’une fiche', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  const longueurs = () => page.locator('.idee .resume').evaluateAll((l) => l.map((r) => Number(/(\d+,\d\d)\sm de voie/.exec(r.textContent ?? '')![1]!.replace(',', '.'))))
  // Pas encore rangées : des cartes courtes, seule la première porte ses notes.
  await expect(page.locator('.idee .notes-circuit')).toHaveCount(1)
  const tri = page.getByRole('combobox', { name: 'Ranger les idées' })
  await tri.focus()
  await page.keyboard.press('ArrowDown')
  await expect(tri).toHaveValue('long')
  // L'ordre choisi se lit en entier : le mot, les marges et la flèche tiennent dans la boîte.
  const place = await tri.evaluate((e: HTMLSelectElement) => {
    const c = document.createElement('canvas').getContext('2d')!
    c.font = getComputedStyle(e).font
    return e.clientWidth - c.measureText('Le plus calme').width
  })
  expect(place).toBeGreaterThan(36)
  const decroissant = await longueurs()
  expect(decroissant).toHaveLength(6)
  expect(decroissant).toEqual([...decroissant].sort((a, b) => b - a))
  expect(new Set(decroissant).size).toBeGreaterThan(2)
  await tri.selectOption('Le plus court')
  expect(await longueurs()).toEqual([...decroissant].reverse())
  await page.locator('.idee .apercu').first().click()
  await expect(page.locator('.mesures-tour')).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  expect(await longueurs()).toEqual([...decroissant].reverse())
  await page.getByRole('combobox', { name: 'Ranger les idées' }).selectOption('Le plus calme')
  const tournis = await page.locator('.idee [data-note=tournis]').evaluateAll((l) => l.map((x) => Number(x.getAttribute('data-valeur'))))
  expect(tournis).toEqual([...tournis].sort((a, b) => a - b))
})

test.describe('petit écran, texte doublé', () => {
  test.use({ viewport: { width: 320, height: 568 } })
  test('rien ne dépasse en largeur', async ({ page }) => {
    await page.goto('/#circuit=GGGGGGGG&nom=Rond')
    await expect(page.locator('.mesures-tour')).toBeVisible()
    expect(await deborde(page)).toBeLessThanOrEqual(0)
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
    await page.getByText(/D’où viennent ces notes/).click()
    expect(await page.locator('.bloc-notes').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
  })
})
