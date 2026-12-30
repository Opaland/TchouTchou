import { arriver, remplirCaisse } from './entree'
import { expect, test, type Page } from '@playwright/test'
import { ecrireMemoire } from './memoire'

const ROND = '/#circuit=GGGGGGGG&nom=Rond'

async function ouvrirLeRond(page: Page) {
  await arriver(page)
  await remplirCaisse(page)
  await page.goto(ROND)
}

const ligne = (page: Page, nom: string) => page.locator('.compte tbody tr').filter({ hasText: nom }).locator('td')

test('la fiche dit, rail par rail, ce que j’ai, ce qu’il prend et ce qui reste', async ({ page }) => {
  await ouvrirLeRond(page)
  await expect(page.locator('.compte thead th')).toHaveText(['Rail', 'J’ai', 'Il prend', 'Il reste'])
  await expect(ligne(page, 'Grande courbe')).toHaveText(['16', '8', '8'])
  await expect(ligne(page, 'Droite longue')).toHaveText(['10', '0', '10'])
})

test('« Un deuxième circuit avec le reste » en propose un autre, qu’on garde et qu’on ouvre', async ({ page }) => {
  await ouvrirLeRond(page)
  await page.getByRole('button', { name: 'Un deuxième circuit avec le reste' }).click()
  const second = page.locator('.second')
  await expect(second.locator('svg.plan')).toBeVisible()
  await second.getByRole('button', { name: 'Garder le deuxième', exact: true }).click()
  await expect(second.getByRole('button', { name: 'Ne plus garder le deuxième' })).toBeVisible()
  // Le premier reste gardé.
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toBeVisible()
  const nom = (await second.locator('h3').textContent())!
  await second.getByRole('button', { name: 'Ouvrir le deuxième circuit' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(nom)
})

test('quand il ne reste de quoi faire que le même rond, on le dit, sans second bouton « garder »', async ({ page }) => {
  await arriver(page)
  await ecrireMemoire(page, { inventaire: { 'courbe-grande': 16 } })
  await page.goto(ROND)
  await page.reload()
  await page.getByRole('button', { name: 'Un deuxième circuit avec le reste' }).click()
  await expect(page.locator('.second')).toContainText('même tracé')
  await expect(page.locator('.second button')).toHaveCount(0)
})

test('le tableau tient sur un petit téléphone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await ouvrirLeRond(page)
  await expect(page.locator('.compte table')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('le tableau ne s’imprime que si on le demande, et la feuille tient alors sur une page', async ({ page }) => {
  // Un huit à pont et une caisse de dix sortes : la feuille la plus chargée.
  await arriver(page)
  await remplirCaisse(page, 1, { arbre: 4, gare: 1, 'droite-72': 2, 'passage-a-niveau': 1 })
  await page.goto('/#circuit=CCDDCDDCDDMCCNGGCGGCGGLL&nom=Le%20huit')
  const imprimer = page.getByRole('checkbox', { name: 'Imprimer aussi ce tableau' })
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.compte table')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await imprimer.check()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.compte table')).toBeVisible()
  await expect(page.locator('.compte input')).toBeHidden()
  const pdf = (await page.pdf({ format: 'A4' })).toString('latin1')
  expect((pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1)
})

/** Deux petites courbes et sept grandes : on n'a pas les petites, une grande les remplace et le circuit devient un rond. */
const AVEC_PETITES = '/#circuit=ggGGGGGGG&nom=Presque'

async function echangerLesPetites(page: Page) {
  await arriver(page)
  await ecrireMemoire(page, { inventaire: { 'courbe-grande': 16, 'courbe-petite': 2 } })
  await page.goto(AVEC_PETITES)
  await page.reload()
  await page.getByRole('button', { name: 'Je ne l’ai pas : Petite courbe' }).click()
  await page.locator('.proposition').getByRole('button', { name: 'J’échange' }).click()
}

test('après un échange, le deuxième circuit se fonde sur le circuit adapté, pas sur celui d’origine', async ({ page }) => {
  await echangerLesPetites(page)
  await page.getByRole('button', { name: 'Un deuxième circuit avec le reste' }).click()
  // Il reste huit grandes courbes : le même rond que celui qu'on monte maintenant.
  await expect(page.locator('.second')).toContainText('même tracé')
  await expect(page.locator('.second button')).toHaveCount(0)
})

test('après un échange, le deuxième circuit ne demande pas le rail qu’on n’a pas', async ({ page }) => {
  await arriver(page)
  await ecrireMemoire(page, { inventaire: { 'courbe-grande': 16, 'courbe-petite': 2 } })
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.reload()
  await page.getByRole('button', { name: 'Je ne l’ai pas : Grande courbe' }).click()
  await page.locator('.proposition').getByRole('button', { name: 'J’échange' }).click()
  // La caisse dit seize grandes, mais on n'a pas trouvé la huitième : les neuf « restantes » ne sont pas là.
  await expect(page.locator('.chapo')).toContainText('9 rails')
  await expect(page.getByRole('button', { name: 'Un deuxième circuit avec le reste' })).toHaveCount(0)
})

test('les tunnels posés à la main sont comptés dans « Il prend »', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page, 1, { tunnel: 3 })
  await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
  const tunnel = page.locator('.compte tbody tr').filter({ hasText: /tunnel/i }).locator('td')
  const ai = Number(await tunnel.first().textContent())
  await expect(tunnel).toHaveText([String(ai), '1', String(ai - 1)])
  await page.getByRole('button', { name: 'Décorer' }).click()
  const palette = page.getByRole('group', { name: 'Décors à poser' })
  for (let i = 0; i < 3; i++) await palette.getByRole('button', { name: 'Tunnel', exact: true }).press('Enter')
  await palette.getByRole('button', { name: 'Fini', exact: true }).click()
  await expect(page.locator('.fiche .tapis').first().locator('[data-habit="tunnel"]')).toHaveCount(3)
  await expect(tunnel).toHaveText([String(ai), '3', String(ai - 3)])
})

test('la gare et les arbres ont leur partie, « Décor » : ils ne sont pas parmi les rails (issue 603)', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page, 1, { arbre: 4, gare: 1 })
  await page.goto(ROND)
  const parties = page.locator('.compte tbody')
  await expect(parties).toHaveCount(2)
  await expect(parties.last().getByRole('rowheader')).toHaveText(['Décor', 'Gare ou maison', 'Arbre'])
  await expect(parties.first()).toContainText('Grande courbe')
  await expect(parties.first()).not.toContainText('Arbre')
})

test('la gare et les arbres posés sont à sortir, sans dépasser la caisse (issue 630)', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page, 1, { arbre: 2, gare: 1 })
  await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
  const sortir = page.locator('.fiche > .liste-pieces li')
  await expect(sortir.filter({ hasText: /Gare|Arbre/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Décorer' }).click()
  const palette = page.getByRole('group', { name: 'Décors à poser' })
  for (const nom of ['Gare', 'Arbre', 'Arbre', 'Arbre', 'Vache']) await palette.getByRole('button', { name: nom, exact: true }).press('Enter')
  await palette.getByRole('button', { name: 'Fini', exact: true }).click()
  await expect(page.locator('.fiche .tapis').first().locator('[data-decor="arbre"]')).toHaveCount(3)
  // Trois arbres dessinés, deux dans la caisse ; la vache n'est pas une pièce.
  await expect(sortir.filter({ hasText: 'Gare ou maison' }).locator('strong')).toHaveText('1')
  await expect(sortir.filter({ hasText: 'Arbre' }).locator('strong')).toHaveText('2')
  await expect(sortir.filter({ hasText: /vache|animal/i })).toHaveCount(0)
  await expect(ligne(page, 'Gare ou maison')).toHaveText(['1', '1', '0'])
  await expect(ligne(page, 'Arbre')).toHaveText(['2', '2', '0'])
  await page.emulateMedia({ media: 'print' })
  await expect(sortir.filter({ hasText: 'Arbre' })).toBeVisible()
})

test('plus de tunnels posés que la caisse n’en a : la fiche le dit, sans rien enlever (issue 673)', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page, 1, { tunnel: 2 })
  await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
  const poserUnTunnel = async () => {
    await page.getByRole('button', { name: 'Décorer' }).click()
    const palette = page.getByRole('group', { name: 'Décors à poser' })
    await palette.getByRole('button', { name: 'Tunnel', exact: true }).press('Enter')
    await palette.getByRole('button', { name: 'Fini', exact: true }).click()
  }
  const plan = page.locator('.fiche .tapis').first().locator('[data-habit="tunnel"]')
  const note = page.locator('.fiche .trop-de-tunnels')
  await poserUnTunnel()
  await poserUnTunnel()
  await expect(plan).toHaveCount(2)
  await expect(note).toHaveCount(0)
  await poserUnTunnel()
  await expect(plan).toHaveCount(3)
  await expect(note).toHaveText('Le plan montre 3 tunnels posés, mais la caisse n’en a que 2 : il en manque 1.')
  // Le tableau dit la même chose que la note (issue 876) ; on n'en sort que deux de la caisse.
  await expect(ligne(page, 'Tunnel')).toHaveText(['2', '3', 'manque 1'])
  await expect(page.locator('.fiche > .liste-pieces li').filter({ hasText: 'Tunnel' }).locator('strong')).toHaveText('2')
  await expect(page.getByText('Les toits violets')).toHaveCount(0)
})

test('« Imprimer aussi ce tableau » est retenu d’une fiche à l’autre, et décoché de même', async ({ page }) => {
  await ouvrirLeRond(page)
  const imprimer = page.getByRole('checkbox', { name: 'Imprimer aussi ce tableau' })
  await expect(imprimer).not.toBeChecked()
  const lancer = page.getByRole('button', { name: /^Imprimer le plan/ })
  await expect(lancer).toHaveText('Imprimer le plan et la liste des pièces')
  await imprimer.check()
  // Le bouton rappelle que le tableau sortira aussi (issue 869).
  await expect(lancer).toHaveText('Imprimer le plan, la liste des pièces et le tableau')
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
  await expect(page.getByRole('heading', { level: 1, name: 'Ovale' })).toBeVisible()
  await expect(imprimer).toBeChecked()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.compte table')).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  await imprimer.uncheck()
  await page.reload()
  await expect(imprimer).not.toBeChecked()
})
