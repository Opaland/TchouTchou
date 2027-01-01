import { arriver, recharger, remplirCaisse, passerLePlateau } from './entree'
import { expect, test, type Page } from '@playwright/test'

/** Un rond de huit grandes courbes : une grande courbe vaut exactement deux petites. */
const ROND = '/#circuit=GGGGGGGG&nom=Rond'

async function ouvrirLeRond(page: Page) {
  await arriver(page)
  await remplirCaisse(page)
  await page.goto(ROND)
}

/** Deux appuis de suite sur le même endroit sont pris pour un doigt qui tape deux fois. */
const souffler = (page: Page) => page.waitForTimeout(500)

test('guide : « Je ne la trouve pas » propose l’échange exact, et la suite du guide le suit', async ({ page }) => {
  await ouvrirLeRond(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await expect(page.locator('.consigne')).toHaveText(/À la place\s: 2\spetites courbes\./)
  await souffler(page)
  await page.getByRole('button', { name: 'J’échange' }).click()
  await expect(page.locator('.rang')).toHaveText('Pièce 1 sur 9')
  await expect(page.locator('.consigne')).toContainText('Petite courbe')

  // Rien n'est encore posé, et pourtant l'échange est retenu après un rechargement.
  await recharger(page)
  await page.goto(ROND)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await expect(page.locator('.rang')).toHaveText('Pièce 1 sur 9')
})

test('guide : « Passer ce rail » laisse le trou, comme avant', async ({ page }) => {
  await ouvrirLeRond(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await souffler(page)
  await page.getByRole('button', { name: 'Passer ce rail' }).click()
  await expect(page.locator('.rang')).toHaveText('Pièce 2 sur 8')
})

test('liste des pièces : « Je ne l’ai pas » change la liste, et cela se défait', async ({ page }) => {
  await ouvrirLeRond(page)
  const aSortir = page.locator('.fiche > ul.liste-pieces')
  await page.getByRole('button', { name: 'Je ne l’ai pas : Grande courbe' }).click()
  await expect(page.locator('.proposition')).toContainText(/2\spetites courbes/)
  await page.locator('.proposition').getByRole('button', { name: 'J’échange' }).click()
  await expect(aSortir).toContainText('2 Petite courbe')
  await expect(aSortir).toContainText('7 Grande courbe')
  await expect(page.locator('.chapo')).toContainText('9 rails')
  await page.getByRole('button', { name: /Remettre les rails d’origine/ }).click()
  await expect(aSortir).toContainText('8 Grande courbe')
  await expect(page.locator('.chapo')).toContainText('8 rails')
})

test('liste des pièces : « Je ne l’ai pas » est proposé sur les deux Y, et les échange ensemble', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page, 1, { 'aiguillage-y': 2, 'aiguillage-y-boutons': 2 })
  await page.goto('/#circuit=LHFGGGGLHFGGGG&nom=Rond')
  for (const nom of ['Y à un bouton', 'Y à deux boutons']) {
    await page.getByRole('button', { name: `Je ne l’ai pas : ${nom}` }).click()
    await expect(page.locator('.proposition')).toContainText(/1\sY à deux boutons et 1\sY à un bouton/)
  }
})

test('le lien envoyé après un échange porte les rails échangés, comme le plan et la feuille', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.share = async (d) => {
      document.body.dataset.envoye = d?.url ?? ''
    }
  })
  await ouvrirLeRond(page)
  await page.getByRole('button', { name: 'Je ne l’ai pas : Grande courbe' }).click()
  await page.locator('.proposition').getByRole('button', { name: 'J’échange' }).click()
  await page.getByText('Envoyer ce circuit sur un autre appareil').click()
  await page.getByRole('button', { name: 'Envoyer le lien' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-envoye', /circuit=ggGGGGGGG&/)
})

test('après un échange, « Modifier ce circuit » ouvre dans l’atelier les rails échangés', async ({ page }) => {
  await ouvrirLeRond(page)
  await page.getByRole('button', { name: 'Je ne l’ai pas : Grande courbe' }).click()
  await page.locator('.proposition').getByRole('button', { name: 'J’échange' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await expect(page.locator('.atelier [data-rail]')).toHaveCount(9)
})

test('après un échange, « Piloter dans le jeu » fait rouler sur les rails échangés', async ({ page }) => {
  await ouvrirLeRond(page)
  await page.getByRole('button', { name: 'Je ne l’ai pas : Grande courbe' }).click()
  await page.locator('.proposition').getByRole('button', { name: 'J’échange' }).click()
  await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
  const toile = page.getByRole('img', { name: 'La table de rails en trois dimensions' })
  // Neuf rails et non huit : la grande courbe est devenue deux petites.
  await expect.poll(() => toile.evaluate((c) => (c as unknown as { sonde?: () => { rails: number } }).sonde?.().rails)).toBe(9)
})

test('après un échange puis l’atelier, les décors posés suivent le circuit gardé', async ({ page }) => {
  await ouvrirLeRond(page)
  const fiche = page.locator('.fiche .tapis').first()
  const outil = (nom: string) => page.getByRole('group', { name: 'Décors à poser' }).getByRole('button', { name: nom, exact: true })
  await page.getByRole('button', { name: 'Décorer' }).click()
  for (const nom of ['Gare', 'Vache']) await outil(nom).press('Enter')
  await outil('Fini').click()

  await page.getByRole('button', { name: 'Je ne l’ai pas : Grande courbe' }).click()
  await page.locator('.proposition').getByRole('button', { name: 'J’échange' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  // Sans rien changer, il n'y a rien à garder : on allonge l'ovale d'un rail droit de chaque côté.
  const retirer = page.getByRole('button', { name: 'Retirer la dernière pièce' })
  for (let i = 0; i < 4; i++) await retirer.click()
  for (const cle of ['L', 'G', 'G', 'G', 'G', 'L']) {
    await page.getByRole('group', { name: 'Pièces à poser' }).locator('button').nth('LCGDgdMN'.indexOf(cle)).click()
  }
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()

  const lesVoit = async () => {
    for (const genre of ['gare', 'animal']) await expect(fiche.locator(`[data-decor="${genre}"]`)).toHaveCount(1)
  }
  await expect(page.locator('.chapo')).toContainText('11 rails')
  await lesVoit()

  // Le circuit d'origine garde les siens.
  await page.goto('about:blank')
  await page.goto(ROND)
  await lesVoit()
})

test('après un échange de rails, la carte de « Mes circuits » compte comme la fiche', async ({ page }) => {
  await ouvrirLeRond(page)
  await page.getByRole('button', { name: 'Je ne l’ai pas : Grande courbe' }).click()
  await page.locator('.proposition').getByRole('button', { name: 'J’échange' }).click()
  await expect(page.locator('.chapo')).toContainText('9 rails')
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  const carte = page.locator('li.idee').filter({ hasText: 'Rond' })
  await expect(carte).toContainText('9 rails')
  await expect(carte.locator('[data-rail]')).toHaveCount(9)
})

test('en 320 px, « Annuler l’échange » et les en-têtes du compte tiennent sur une ligne (issue 600)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeRond(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await souffler(page)
  await page.getByRole('button', { name: 'J’échange' }).click()
  const lignes = (l: Element) => {
    const texte = document.createRange()
    texte.selectNodeContents(l)
    return texte.getClientRects().length
  }
  expect(await page.getByRole('button', { name: 'Annuler l’échange' }).evaluate(lignes)).toBe(1)
  await page.getByRole('button', { name: 'Quitter le montage' }).click()
  for (const nom of ['Il prend', 'Il reste']) expect(await page.getByRole('columnheader', { name: nom }).evaluate(lignes)).toBe(1)
})
