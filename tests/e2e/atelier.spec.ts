import { expect, test, type Locator, type Page } from '@playwright/test'

/** Vrai si l'élément est réellement peint à l'écran, et non masqué ou rogné. */
async function estPeint(cible: Locator): Promise<boolean> {
  await cible.scrollIntoViewIfNeeded()
  return cible.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.35)
    return r.width > 0 && r.height > 0 && dessus !== null && (el === dessus || el.contains(dessus))
  })
}

const GESTES = {
  L: 'Droite longue',
  C: 'Droite courte',
  G: 'Grande courbe à gauche',
  D: 'Grande courbe à droite',
  g: 'Petite courbe à gauche',
  d: 'Petite courbe à droite',
  M: 'Rampe qui monte',
  N: 'Rampe qui descend',
} as const
type Lettre = keyof typeof GESTES

const geste = (page: Page, l: Lettre) => page.getByRole('button', { name: new RegExp(`^${GESTES[l]}`) })
/** Pose les pièces une par une, comme un doigt sur la palette. */
async function poser(page: Page, lettres: string) {
  for (const l of lettres) await geste(page, l as Lettre).click()
}
/** L'indicateur de l'atelier : où en est la boucle. */
const etat = (page: Page) => page.locator('.atelier .etat')

/** Une caisse Lillabo 50, puis l'atelier vide ouvert depuis « Mes circuits ». */
async function ouvrirAtelier(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
}

test('inventer un circuit pièce par pièce, le nommer et le garder', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  await ouvrirAtelier(page)
  await expect(etat(page)).toContainText('Touchez une pièce pour commencer')
  // Tant que la boucle n'est pas fermée, rien à garder.
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)

  await expect(geste(page, 'L')).toHaveAccessibleName('Droite longue, il en reste 10')
  await poser(page, 'L')
  await expect(etat(page)).toContainText('Encore 22 cm pour fermer la boucle')
  await expect(etat(page)).toContainText('1 pièce posée')
  await expect(geste(page, 'L')).toHaveAccessibleName('Droite longue, il en reste 9')
  // La dernière pièce est mise en évidence, le départ et le bout de la voie sont marqués.
  const plan = page.getByRole('img', { name: /^Plan du circuit en construction/ })
  expect(await estPeint(plan)).toBe(true)
  await expect(plan.locator('[data-etat="en-cours"]')).toHaveCount(1)
  await expect(plan.locator('[data-depart]')).toHaveCount(1)
  await expect(plan.locator('[data-fleche]')).toHaveCount(1)

  await poser(page, 'LGGGGLLGGG')
  await expect(etat(page)).toContainText(/Encore \d+ cm pour fermer la boucle/)
  await expect(geste(page, 'G')).toHaveAccessibleName('Grande courbe à gauche, il en reste 9')
  await poser(page, 'G')
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await expect(etat(page)).toHaveAttribute('data-etat', 'ferme')

  await page.getByLabel('Son nom').pressSequentially('Le tour de Nora')
  await expect(page.getByLabel('Son nom')).toHaveValue('Le tour de Nora')
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()

  // Le circuit s'ouvre comme n'importe quel autre : plan, relief, montage.
  await expect(page.getByRole('heading', { level: 1, name: 'Le tour de Nora' })).toBeVisible()
  expect(await estPeint(page.getByRole('img', { name: 'Plan du circuit Le tour de Nora' }))).toBe(true)
  await expect(page.getByText('12 pièces, 84 cm sur 40 cm au sol.')).toBeVisible()
  await expect(page.getByText('ne se referme pas')).toHaveCount(0)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vue', 'ensemble')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await expect(page.getByText('Pièce 1 sur 12')).toBeVisible()
  await page.getByRole('button', { name: 'Quitter le montage' }).click()

  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await expect(page.locator('.idee')).toHaveCount(1)
  await expect(page.locator('.idee h2')).toHaveText('Le tour de Nora')
  // Le brouillon est parti avec le circuit gardé : l'atelier repart de zéro.
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(etat(page)).toContainText('Touchez une pièce pour commencer')
  expect(erreurs).toEqual([])
})

test('« Finir tout seul » ferme la boucle avec les pièces de la caisse', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LGdCD')
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await expect(etat(page)).toContainText(/J’ai ajouté \d+ pièces/)
  // Sans nom tapé, le circuit en reçoit un.
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mon circuit' })).toBeVisible()
  await expect(page.getByText('ne se referme pas')).toHaveCount(0)
  await expect(page.getByText('Il manque des pièces')).toHaveCount(0)
})

test('« Finir tout seul » dit quand il n’y arrive pas, sans rien ajouter', async ({ page }) => {
  await page.goto('/')
  // Quatre courbes et trois droites : de quoi commencer, pas de quoi fermer.
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await poser(page, 'LGG')
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toContainText('Je n’y arrive pas d’ici : retirez une ou deux pièces.')
  await expect(etat(page)).toHaveAttribute('data-etat', 'ouvert')
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)
  // Rien n'a été ajouté en douce : un retrait efface le message et laisse deux pièces.
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(etat(page)).toContainText('2 pièces posées')
})

test('modifier une proposition : on la retouche et on garde la nouvelle', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()

  // L'atelier s'ouvre avec les pièces du circuit, déjà fermé, et son nom.
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await expect(page.getByLabel('Son nom')).toHaveValue('Le petit tour')
  expect(await page.evaluate(() => window.scrollY)).toBe(0)

  // On rouvre la boucle à moitié, on glisse une droite, et on laisse l'application refermer en ovale.
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(etat(page)).toContainText(/Encore \d+ cm pour fermer la boucle/)
  await poser(page, 'L')
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toContainText('La boucle est fermée !')

  const nom = page.getByLabel('Son nom')
  await nom.press('ControlOrMeta+a')
  await nom.press('Backspace')
  await nom.pressSequentially('Le tour de Thomas')
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le tour de Thomas' })).toBeVisible()
  await expect(page.getByText('ne se referme pas')).toHaveCount(0)
  await expect(page.getByText(/^10 pièces, /)).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.locator('.idee h2')).toHaveText(['Le tour de Thomas'])
})

test('depuis un circuit, l’atelier se quitte par « Retour au circuit »', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
})

test('une pièce épuisée dans la caisse : son bouton s’éteint et dit pourquoi', async ({ page }) => {
  await page.goto('/')
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()

  await expect(geste(page, 'L')).toHaveAccessibleName('Droite longue, il en reste 2')
  await poser(page, 'L')
  await expect(geste(page, 'L')).toBeEnabled()
  await poser(page, 'L')
  await expect(geste(page, 'L')).toBeDisabled()
  await expect(geste(page, 'L')).toHaveAccessibleName('Droite longue, il en reste 0. Il n’y en a plus')
  await expect(geste(page, 'L')).toContainText('Il n’y en a plus')
  // Un doigt insistant sur le bouton éteint ne pose rien.
  await geste(page, 'L').click({ force: true })
  await expect(etat(page)).toContainText('2 pièces posées')
  // Ce que la caisse n'a jamais eu est éteint aussi, les courbes restent permises.
  await expect(geste(page, 'C')).toBeDisabled()
  await expect(geste(page, 'M')).toBeDisabled()
  await expect(geste(page, 'G')).toBeEnabled()
  // Reprendre la pièce la rend.
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(geste(page, 'L')).toBeEnabled()
  await expect(geste(page, 'L')).toHaveAccessibleName('Droite longue, il en reste 1')
})

test('en haut du pont, pas de virage : seuls les droites et la descente restent', async ({ page }) => {
  await ouvrirAtelier(page)
  await expect(geste(page, 'N')).toBeDisabled()
  await expect(geste(page, 'N')).toContainText('Déjà en bas')
  await poser(page, 'LM')
  await expect(etat(page)).toContainText('La voie est en haut')
  for (const l of ['G', 'D', 'g', 'd'] as const) {
    await expect(geste(page, l)).toBeDisabled()
    await expect(geste(page, l)).toContainText('Pas en l’air')
  }
  await expect(geste(page, 'M')).toBeDisabled()
  await expect(geste(page, 'L')).toBeEnabled()
  await expect(geste(page, 'N')).toBeEnabled()
  await poser(page, 'LN')
  await expect(geste(page, 'G')).toBeEnabled()
  await expect(page.getByRole('img', { name: /^Plan du circuit en construction, 4 pièces/ })).toBeVisible()
})

test('le brouillon survit à un rechargement, et « Tout effacer » se rattrape', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LGd')
  await expect(etat(page)).toContainText('3 pièces posées')
  await page.reload()
  // On retrouve l'atelier ouvert, avec ses trois pièces.
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
  await expect(etat(page)).toContainText('3 pièces posées')
  await expect(geste(page, 'd')).toHaveAccessibleName('Petite courbe à droite, il en reste 9')

  // Sorti de l'atelier, le brouillon attend dans « Mes circuits ».
  await page.getByRole('button', { name: 'Sortir de l’atelier' }).click()
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Continuer mon circuit' }).click()
  await expect(etat(page)).toContainText('3 pièces posées')

  await page.getByRole('button', { name: 'Tout effacer' }).click()
  await expect(etat(page)).toContainText('Touchez une pièce pour commencer')
  await page.getByRole('button', { name: 'Le reprendre' }).click()
  await expect(etat(page)).toContainText('3 pièces posées')
})

test('un brouillon abîmé sur l’appareil est remis d’aplomb au démarrage', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('deja')) return
    sessionStorage.setItem('deja', '1')
    localStorage.setItem(
      'tchoutchou-v1',
      JSON.stringify({
        state: {
          inventaire: { 'droite-longue': 4, 'courbe-grande': 8 },
          atelier: true,
          brouillon: { elements: [{ piece: 'droite-longue' }, { piece: 'fusee', sens: 1 }, { piece: 'courbe-grande', sens: 9 }, { piece: 'courbe-grande', sens: 1 }, 'oups'], nom: 42 },
        },
        version: 0,
      }),
    )
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
  await expect(etat(page)).toContainText('2 pièces posées')
})

test('l’atelier range le menu, et se quitte par un bouton', async ({ page }) => {
  await ouvrirAtelier(page)
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toHaveCount(0)
  await expect(page).toHaveTitle('L’atelier · TchouTchou')
  await page.getByRole('button', { name: 'Sortir de l’atelier' }).click()
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
})

test('la palette et « Finir tout seul » tiennent à l’écran sans défiler', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LM')
  const hauteur = page.viewportSize()!.height
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  const cibles = [...(Object.keys(GESTES) as Lettre[]).map((l) => geste(page, l)), page.getByRole('button', { name: 'Finir tout seul' }), page.getByRole('button', { name: 'Retirer la dernière pièce' })]
  for (const cible of cibles) {
    const boite = (await cible.boundingBox())!
    expect(boite.y + boite.height, await cible.getAttribute('aria-label') ?? 'outil').toBeLessThanOrEqual(hauteur)
    // Assez gros pour un doigt d'enfant.
    expect(boite.width).toBeGreaterThanOrEqual(44)
    expect(boite.height).toBeGreaterThanOrEqual(44)
  }
})

test('sans caisse saisie, l’atelier laisse tout poser et le dit', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(page.getByText('La caisse n’est pas remplie : toutes les pièces sont permises.')).toBeVisible()
  await expect(geste(page, 'G')).toHaveAccessibleName('Grande courbe à gauche')
  await poser(page, 'GGGGGGGG')
  await expect(etat(page)).toContainText('La boucle est fermée !')
})

test('deux voies qui se chevauchent : l’atelier montre où, et ne laisse pas garder', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LLGGGGGGLL')
  await expect(etat(page)).toContainText('Ça se chevauche ici')
  await expect(page.locator('[data-chevauchement]')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(page.locator('[data-chevauchement]')).toHaveCount(0)
})

test('au clavier, de la première pièce au circuit gardé, sans perdre le focus', async ({ page }) => {
  await page.goto('/')
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await geste(page, 'G').focus()
  for (let i = 0; i < 7; i++) await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText('7 pièces posées')
  await expect(geste(page, 'G')).toBeFocused()
  await page.keyboard.press('Enter')
  // La boucle est fermée : le focus est passé sur « Garder ce circuit ».
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Mon circuit' })).toBeVisible()
})

test('la dernière pièce de la caisse : le bouton s’éteint mais garde le focus', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await geste(page, 'L').focus()
  await page.keyboard.press('Enter')
  await expect(geste(page, 'L')).toBeDisabled()
  await expect(geste(page, 'L')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText('1 pièce posée')
})
