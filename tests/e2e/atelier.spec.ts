import { arriver, recharger, remplirCaisse, deuxAppuis, passerLePlateau } from './entree'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { semerAuPremierChargement } from './memoire'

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
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
}

test('inventer un circuit pièce par pièce, le nommer et le garder', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  await ouvrirAtelier(page)
  await expect(etat(page)).toContainText('Touche une pièce pour commencer')
  // Tant que la boucle n'est pas fermée, rien à garder.
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)

  await expect(geste(page, 'L')).toHaveAccessibleName('Droite longue, il en reste 10')
  await poser(page, 'L')
  await expect(etat(page)).toContainText('Encore 21 cm pour fermer la boucle')
  await expect(etat(page)).toContainText('1 pièce posée')
  await expect(geste(page, 'L')).toHaveAccessibleName('Droite longue, il en reste 9')
  // La dernière pièce est mise en évidence, le départ et le bout de la voie sont marqués.
  const plan = page.getByRole('img', { name: /^Plan du circuit en construction/ })
  expect(await estPeint(plan)).toBe(true)
  await expect(plan.locator('[data-etat="en-cours"]')).toHaveCount(1)
  await expect(plan.locator('[data-depart]')).toHaveCount(1)
  await expect(plan.locator('[data-fleche]')).toHaveCount(1)

  await poser(page, 'LGGGGLLGGG')
  await expect(etat(page)).toContainText(/Encore \d+\scm pour fermer la boucle/)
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
  await expect(page.getByText(/^12\srails et 1\stunnel, 86\s×\s45\scm au sol\.$/)).toBeVisible()
  await expect(page.getByText('ne se referme pas')).toHaveCount(0)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vue', 'ensemble')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await expect(page.getByText('Pièce 1 sur 12')).toBeVisible()
  await page.getByRole('button', { name: 'Quitter le montage' }).click()

  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await expect(page.locator('.idee')).toHaveCount(1)
  await expect(page.locator('.idee h3')).toHaveText('Le tour de Nora')
  // Le brouillon est parti avec le circuit gardé : l'atelier repart de zéro.
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(etat(page)).toContainText('Touche une pièce pour commencer')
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
  await arriver(page)
  // Quatre courbes et trois droites : de quoi commencer, pas de quoi fermer.
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await poser(page, 'LGG')
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toHaveText('Je n’y arrive pas. Il manque des courbes dans la caisse.')
  await expect(etat(page)).toHaveAttribute('data-etat', 'ouvert')
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)
  // Rien n'a été ajouté en douce : un retrait efface le message et laisse deux pièces.
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(etat(page)).toContainText('2 pièces posées')
})

test('modifier une proposition : on la retouche et on garde la nouvelle', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()

  // L'atelier s'ouvre avec les pièces du circuit, déjà fermé, et son nom.
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
  await expect(etat(page)).toContainText('La boucle est fermée !')
  // Rien à garder tant qu'on n'y a rien changé : l'atelier dit par où commencer.
  await expect(page.getByText('Pour changer ce circuit, retire des pièces par le bout')).toBeVisible()
  await expect(page.getByLabel('Son nom')).toHaveCount(0)

  // On rouvre la boucle à moitié, on glisse une droite, et on laisse l'application refermer en ovale.
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(etat(page)).toContainText(/Encore \d+\scm pour fermer la boucle/)
  await poser(page, 'L')
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toContainText('La boucle est fermée !')

  const nom = page.getByLabel('Son nom')
  await expect(nom).toHaveValue('Le petit tour')
  await nom.press('ControlOrMeta+a')
  await nom.press('Backspace')
  await nom.pressSequentially('Le tour de Thomas')
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le tour de Thomas' })).toBeVisible()
  await expect(page.getByText('ne se referme pas')).toHaveCount(0)
  await expect(page.getByText(/^10\srails et 1\stunnel, /)).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.locator('.idee h3')).toHaveText(['Le tour de Thomas'])
})

test('depuis un circuit, l’atelier se quitte par « Retour au circuit »', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
})

test('une pièce épuisée dans la caisse : son bouton s’éteint et dit pourquoi', async ({ page }) => {
  await arriver(page)
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()

  await expect(geste(page, 'L')).toHaveAccessibleName('Droite longue, il en reste 2')
  await poser(page, 'L')
  await expect(geste(page, 'L')).toBeEnabled()
  await poser(page, 'L')
  await expect(geste(page, 'L')).toBeDisabled()
  await expect(geste(page, 'L')).toHaveAccessibleName('Droite longue, il en reste 0. Il n’y en a plus dans la caisse')
  // Le bouton éteint garde son nom. Un doigt insistant ne pose rien : il fait dire pourquoi.
  await expect(geste(page, 'L')).toContainText('longue')
  await geste(page, 'L').click({ force: true })
  await expect(etat(page)).toContainText('Il n’y en a plus dans la caisse.')
  await page.getByRole('button', { name: 'Finir tout seul' }).focus()
  await expect(page.getByRole('img', { name: /^Plan du circuit en construction, 2 pièces/ })).toBeVisible()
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
  await expect(geste(page, 'N')).toHaveAccessibleName('Rampe qui descend, il en reste 2. Il faut d’abord monter')
  await expect(geste(page, 'N')).toContainText('descend')
  await poser(page, 'LM')
  await expect(etat(page)).toContainText('La voie est en haut')
  for (const l of ['G', 'D', 'g', 'd'] as const) {
    await expect(geste(page, l)).toBeDisabled()
    await expect(geste(page, l)).toHaveAccessibleName(/Pas de virage en haut du pont$/)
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
  await recharger(page)
  // On retrouve l'atelier ouvert, avec ses trois pièces.
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
  await expect(etat(page)).toContainText('3 pièces posées')
  await expect(geste(page, 'd')).toHaveAccessibleName('Petite courbe à droite, il en reste 9')

  // Sorti de l'atelier, le brouillon attend dans « Mes circuits ».
  await page.getByRole('button', { name: 'Sortir de l’atelier' }).click()
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
  await recharger(page)
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Continuer mon circuit' }).click()
  await expect(etat(page)).toContainText('3 pièces posées')

  await deuxAppuis(page.getByRole('button', { name: 'Tout effacer' }))
  await expect(etat(page)).toContainText('Touche une pièce pour commencer')
  await page.getByRole('button', { name: 'Reprendre mon circuit' }).click()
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
  await arriver(page)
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
  await arriver(page)
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(page.getByText('La caisse est vide : tu peux poser toutes les pièces.')).toBeVisible()
  await expect(geste(page, 'G')).toHaveAccessibleName('Grande courbe à gauche')
  await poser(page, 'GGGGGGGG')
  await expect(etat(page)).toContainText('La boucle est fermée !')
})

test('deux voies qui se chevauchent : l’atelier montre où, et ne laisse pas garder', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LLGGGGGGL')
  await expect(etat(page)).toHaveText('Deux voies se touchent ici. Retire la dernière pièce.')
  await expect(page.locator('[data-chevauchement]')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(page.locator('[data-chevauchement]')).toHaveCount(0)
})

test('au clavier, de la première pièce au circuit gardé, sans perdre le focus', async ({ page }) => {
  await arriver(page)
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
  await arriver(page)
  await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await geste(page, 'L').focus()
  await page.keyboard.press('Enter')
  await expect(geste(page, 'L')).toBeDisabled()
  await expect(geste(page, 'L')).toBeFocused()
  // Entrée sur le bouton éteint ne pose rien : elle fait dire pourquoi.
  await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText('Il n’y en a plus dans la caisse.')
  await expect(page.getByRole('img', { name: /^Plan du circuit en construction, 1 pièce/ })).toBeVisible()
  await expect(geste(page, 'L')).toBeFocused()
})

// ---------------------------------------------------------------------------
// Ce que l'audit de l'atelier a trouvé : chaque parcours a été vu rouge d'abord.
// ---------------------------------------------------------------------------

const LILLABO_50 = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 }
const PIECES: Record<string, { piece: string; sens?: number }> = {
  L: { piece: 'droite-longue' },
  C: { piece: 'droite-courte' },
  G: { piece: 'courbe-grande', sens: 1 },
  D: { piece: 'courbe-grande', sens: -1 },
  g: { piece: 'courbe-petite', sens: 1 },
  d: { piece: 'courbe-petite', sens: -1 },
  M: { piece: 'rampe', sens: 1 },
  N: { piece: 'rampe', sens: -1 },
}
const pieces = (lettres: string) => [...lettres].map((l) => PIECES[l]!)

const retirer = (page: Page) => page.getByRole('button', { name: /^Retirer/ })
const reprendre = (page: Page) => page.getByRole('button', { name: 'Reprendre mon circuit' })
const titre = (page: Page, nom: string) => page.getByRole('heading', { level: 1, name: nom })
/** Vrai si la boîte de l'élément est tout entière dans la fenêtre, sans défiler. */
async function dansLaFenetre(page: Page, cible: Locator): Promise<boolean> {
  const b = (await cible.boundingBox())!
  const v = page.viewportSize()!
  const defile = await page.evaluate(() => window.scrollY)
  return defile === 0 && b.y >= 0 && b.y + b.height <= v.height && b.x >= 0 && b.x + b.width <= v.width
}

test('un pont au-dessus d’une voie sans tunnel dans la caisse : l’atelier le dit, et ne laisse pas garder', async ({ page }) => {
  // Des rails mesurés à la maison (20, 10 et 44 cm) : ce pont serré se referme, mais ne se monte pas.
  await semerAuPremierChargement(page, {
    inventaire: LILLABO_50,
    cotes: { droiteLongue: 200, droiteCourte: 100, rayon: 200, angleGrande: 45, anglePetite: 22.5, rampe: 200, hauteurPont: 64, largeur: 40 },
    atelier: true,
    brouillon: { elements: pieces('MNDDDDDDCCCCGGGGG'), nom: '' },
  })
  await arriver(page)
  await poser(page, 'G')
  // Seul un tunnel porterait le pont à cet endroit, et la caisse n'en a pas.
  await expect(etat(page)).toHaveAttribute('data-etat', 'tunnel')
  await expect(etat(page)).toContainText('Il faut un tunnel ici, sous le pont.')
  await expect(etat(page)).toContainText('Ajoute-en un dans « Mes rails »')
  // Il manque : le plan n'en montre que la place, en pointillés.
  await expect(page.locator('[data-appui="tunnel-absent"]')).toHaveCount(1)
  await expect(page.locator('[data-appui="tunnel"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toContainText('Il manque un tunnel dans la caisse.')
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)
  await expect(page.locator('[data-chevauchement]')).toHaveCount(1)
})

test('retoucher un circuit quand un autre est en cours : on demande, et celui d’avant se reprend même après un geste et un rechargement', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LGd')
  await page.getByRole('button', { name: 'Sortir de l’atelier' }).click()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  // Rien n'est remplacé sans le dire.
  await expect(page.getByText('Un circuit est déjà en cours dans l’atelier (3 pièces).')).toBeVisible()
  await expect(titre(page, 'L’atelier')).toHaveCount(0)
  await page.getByRole('button', { name: 'Le remplacer par celui-ci' }).click()
  await expect(titre(page, 'L’atelier')).toBeVisible()
  await expect(reprendre(page)).toBeVisible()

  await retirer(page).click()
  await expect(etat(page)).toContainText('7 pièces posées')
  await expect(reprendre(page)).toBeVisible()
  await recharger(page)
  await expect(etat(page)).toContainText('7 pièces posées')
  await reprendre(page).click()
  await expect(etat(page)).toContainText('3 pièces posées')
  // Un échange : la retouche commencée n'est pas perdue non plus.
  await reprendre(page).click()
  await expect(etat(page)).toContainText('7 pièces posées')
})

test('retoucher un circuit quand un autre est en cours : « Continuer le mien » y ramène', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LGd')
  await page.getByRole('button', { name: 'Sortir de l’atelier' }).click()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await page.getByRole('button', { name: 'Continuer le mien' }).click()
  await expect(etat(page)).toContainText('3 pièces posées')
})

test('« Tout effacer » se rattrape sans défiler, et encore après avoir posé une pièce', async ({ page }) => {
  await ouvrirAtelier(page)
  // Vide, il n'y a rien à effacer.
  await expect(page.getByRole('button', { name: 'Tout effacer' })).toBeDisabled()
  await expect(reprendre(page)).toHaveCount(0)
  await poser(page, 'LLGGGGLLGGG')
  await deuxAppuis(page.getByRole('button', { name: 'Tout effacer' }))
  await expect(etat(page)).toContainText('Touche une pièce pour commencer')
  expect(await dansLaFenetre(page, reprendre(page))).toBe(true)
  await poser(page, 'C')
  await expect(etat(page)).toContainText('1 pièce posée')
  expect(await dansLaFenetre(page, reprendre(page))).toBe(true)
  await retirer(page).click()
  await reprendre(page).click()
  await expect(etat(page)).toContainText('11 pièces posées')
  // Repris sur un atelier vide : plus rien n'attend.
  await expect(reprendre(page)).toHaveCount(0)
})

test('un lien ouvert pendant que l’atelier est à l’écran s’affiche tout de suite', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LG')
  await page.evaluate(() => {
    window.location.hash = '#circuit=GGGGGGGG&nom=Rond'
  })
  await expect(titre(page, 'Rond')).toBeVisible()
  await expect(titre(page, 'L’atelier')).toHaveCount(0)
  // Le brouillon attend toujours.
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Continuer mon circuit' }).click()
  await expect(etat(page)).toContainText('2 pièces posées')
})

test('un lien abîmé le dit, même si l’atelier était resté ouvert', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, atelier: true, brouillon: { elements: pieces('LG'), nom: '' } })
  await page.goto('/#circuit=GGZG&nom=Rond')
  await expect(page.locator('.lien-abime')).toHaveCount(1)
  await expect(titre(page, 'L’atelier')).toHaveCount(0)
})

test('un lien lisible passe devant l’atelier resté ouvert', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, atelier: true, brouillon: { elements: pieces('LG'), nom: '' } })
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await expect(titre(page, 'Rond')).toBeVisible()
})

test('l’atelier retrouvé après un rechargement se quitte vers « Mes circuits »', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LG')
  await recharger(page)
  await expect(etat(page)).toContainText('2 pièces posées')
  await page.getByRole('button', { name: 'Sortir de l’atelier' }).click()
  await expect(titre(page, 'Mes circuits')).toBeVisible()
})

test('deux appuis trop rapides sur la pièce qui ferme la boucle ne gardent pas le circuit sans nom', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'gGGGggGGG')
  const boite = (await geste(page, 'g').boundingBox())!
  const x = boite.x + boite.width / 2
  const y = boite.y + boite.height / 2
  // « Il touche à côté, deux fois » : le second appui tombe là où le formulaire vient de remplacer la palette.
  await page.mouse.click(x, y)
  await page.mouse.click(x, y)
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await page.waitForTimeout(300)
  await expect(titre(page, 'L’atelier')).toBeVisible()
  await expect(page.getByLabel('Son nom')).not.toBeFocused()
  // Passé ce court instant, le bouton répond.
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(titre(page, 'Mon circuit')).toBeVisible()
})

test('« Modifier ce circuit » dit quoi faire, et sortir sans rien changer ne laisse ni brouillon ni doublon', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, favoris: [{ circuit: { id: 'f1', nom: 'Le rond', elements: pieces('GGGGGGGG') }, ajoute: 1 }] })
  await arriver(page)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await expect(titre(page, 'L’atelier')).toBeVisible()
  // La boucle arrive fermée : on dit par où commencer, et on ne propose pas de garder ce qui l'est déjà.
  await expect(page.getByText('Pour changer ce circuit, retire des pièces par le bout, puis pose-en d’autres.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)
  await expect(page.locator('.atelier .defile')).toHaveCount(0)
  expect(await dansLaFenetre(page, retirer(page))).toBe(true)
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('button', { name: 'Inventer un circuit' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuer mon circuit' })).toHaveCount(0)
  await expect(page.locator('.idee')).toHaveCount(1)

  // Retiré puis reposé à l'identique : c'est de nouveau le même circuit, il n'y a toujours rien à garder.
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await retirer(page).click()
  await expect(page.getByText('Pour changer ce circuit')).toHaveCount(0)
  await poser(page, 'G')
  await expect(page.getByText('Pour changer ce circuit')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)
})

test('ce que « Finir tout seul » a ajouté se retire d’un seul geste', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LGdCD')
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toContainText(/J’ai ajouté \d+ pièces/)
  await page.getByRole('button', { name: /^Retirer les \d+ pièces ajoutées$/ }).click()
  await expect(etat(page)).toContainText('5 pièces posées')
  // Ensuite, on retire de nouveau une pièce à la fois.
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(etat(page)).toContainText('4 pièces posées')
})

test('la fête : le petit train part sur le circuit quand on ferme la boucle soi-même', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'GGGGGGG')
  const locomotive = page.locator('.atelier .tapis [data-voiture="locomotive"]:not([style*="none"])')
  await expect(locomotive).toHaveCount(0)
  await poser(page, 'G')
  await expect(locomotive).toHaveCount(1)
  await expect(locomotive).toBeInViewport()
})

test('un bouton éteint garde son nom, et dit pourquoi quand on le touche', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LM')
  await expect(geste(page, 'G')).toContainText('grande')
  await expect(geste(page, 'G')).toContainText('à gauche')
  await expect(geste(page, 'g')).toContainText('petite')
  await geste(page, 'G').click({ force: true })
  await expect(etat(page)).toContainText('Pas de virage en haut du pont.')
  await expect(etat(page)).toHaveAttribute('data-etat', 'ouvert')
  // Le message part au geste suivant.
  await poser(page, 'L')
  await expect(etat(page)).not.toContainText('Pas de virage')
})

test('« Finir tout seul » dit ce qui manque quand la caisse l’explique', async ({ page }) => {
  await arriver(page)
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  // Une pièce que la caisse n'a jamais eue n'est pas « épuisée ».
  await expect(geste(page, 'G')).toHaveAccessibleName('Grande courbe à gauche, il en reste 0. Il n’y en a pas dans la caisse')
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toContainText('Il manque des courbes dans la caisse')
  await poser(page, 'L')
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toContainText('Il manque des courbes dans la caisse')
  await expect(etat(page)).not.toContainText('une ou deux')
})

test('« Inventer un circuit » se trouve sans défiler, avec son crayon, dans Idées comme dans Mes circuits', async ({ page }) => {
  await semerAuPremierChargement(page, {
    inventaire: LILLABO_50,
    favoris: Array.from({ length: 6 }, (_, i) => ({ circuit: { id: `f${i}`, nom: `Rond ${i}`, elements: pieces('GGGGGGGG') }, ajoute: i })),
  })
  await arriver(page)
  for (const onglet of ['Idées', 'Mes circuits']) {
    await page.getByRole('button', { name: onglet, exact: true }).click()
    const bouton = page.getByRole('button', { name: 'Inventer un circuit' })
    await expect(bouton).toHaveCount(1)
    // Une fois les circuits à l'écran : mesuré avant, le bouton était encore en vue, puis ils le poussaient sous le menu.
    await expect(page.locator('.idee').first()).toBeVisible()
    expect(await dansLaFenetre(page, bouton), onglet).toBe(true)
    const menu = (await page.getByRole('navigation').boundingBox())!
    const b = (await bouton.boundingBox())!
    expect(b.y + b.height <= menu.y || b.y >= menu.y + menu.height, `${onglet} : le menu ne le couvre pas`).toBe(true)
    await expect(bouton.locator('svg')).toHaveCount(1)
  }
  // Un circuit commencé : les deux écrans proposent de le continuer.
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await poser(page, 'L')
  await page.getByRole('button', { name: 'Sortir de l’atelier' }).click()
  for (const onglet of ['Idées', 'Mes circuits']) {
    await page.getByRole('button', { name: onglet, exact: true }).click()
    await expect(page.getByRole('button', { name: 'Continuer mon circuit' })).toHaveCount(1)
  }
})

test('au clavier, le focus ne retombe jamais sur le corps de la page', async ({ page }) => {
  await arriver(page)
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).focus()
  await page.keyboard.press('Enter')
  await expect(titre(page, 'L’atelier')).toBeFocused()

  await geste(page, 'G').focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).focus()
  await page.keyboard.press('Enter')
  // Plus rien à retirer : le bouton s'éteint mais garde le focus.
  await expect(etat(page)).toContainText('Touche une pièce')
  await expect(page.getByRole('button', { name: 'Retirer la dernière pièce' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Retirer la dernière pièce' })).toBeDisabled()

  await poser(page, 'GG')
  await page.getByRole('button', { name: 'Tout effacer' }).focus()
  // Deux fois Entrée : la première arme le bouton, la seconde efface.
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Tout effacer' })).toBeFocused()
  await reprendre(page).focus()
  await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText('2 pièces posées')
  await expect(page.getByRole('button', { name: 'Retirer la dernière pièce' })).toBeFocused()

  await poser(page, 'GGGGGG')
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(titre(page, 'Mon circuit')).toBeFocused()
})

test('imprimée, la page de l’atelier ne montre que le plan', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LLGGGGLLGGGG')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.atelier .garder')).toBeHidden()
  await expect(page.locator('.atelier .outils')).toBeHidden()
  // 14 cm, comme la fiche.
  const tapis = (await page.locator('.atelier .tapis').boundingBox())!
  expect(Math.abs(tapis.height - 529)).toBeLessThan(3)
  await page.emulateMedia({ media: 'screen' })
  await retirer(page).click()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.atelier .palette')).toBeHidden()
})

test('sur le bandeau jaune, le compte des pièces se lit : encre sur jaune', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'GGGGGGGG')
  const couleurs = await page.locator('.atelier .etat .compte').evaluate((el) => [getComputedStyle(el).color, getComputedStyle(document.documentElement).getPropertyValue('--encre').trim()])
  expect(couleurs[0]).toBe('rgb(23, 37, 31)')
  expect(couleurs[1]).toBe('#17251f')
})

test('le plan : une flèche de départ à vide, le circuit au milieu du tapis, et le rond rouge sur la dernière pièce', async ({ page }) => {
  await ouvrirAtelier(page)
  const plan = page.getByRole('img', { name: /^(Plan du circuit en construction|Ton circuit, avec son petit train)/ })
  await expect(plan.locator('[data-fleche]')).toHaveCount(1)
  await expect(plan.locator('[data-depart]')).toHaveCount(1)
  // À vide, le départ se voit de loin.
  expect((await plan.locator('[data-depart]').boundingBox())!.width).toBeGreaterThanOrEqual(30)

  await poser(page, 'LLGGGGLLGGGG')
  const cadre = (await page.locator('.atelier .tapis').boundingBox())!
  const voies = await plan.locator('g[fill="none"]:not([data-chevauchement])').evaluateAll((gs) => {
    const bs = gs.map((g) => g.getBoundingClientRect())
    return { gauche: Math.min(...bs.map((b) => b.left)), droite: Math.max(...bs.map((b) => b.right)), haut: Math.min(...bs.map((b) => b.top)), bas: Math.max(...bs.map((b) => b.bottom)) }
  })
  expect(Math.abs(voies.gauche - cadre.x - (cadre.x + cadre.width - voies.droite))).toBeLessThan(6)
  expect(Math.abs(voies.haut - cadre.y - (cadre.y + cadre.height - voies.bas))).toBeLessThan(6)

  await deuxAppuis(page.getByRole('button', { name: 'Tout effacer' }))
  await poser(page, 'LLGGGGGGL')
  const rond = (await page.locator('[data-chevauchement] circle').last().boundingBox())!
  const derniere = (await plan.locator('g[data-etat="en-cours"]').boundingBox())!
  const centre = (b: { x: number; y: number; width: number; height: number }) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })
  expect(Math.hypot(centre(rond).x - centre(derniere).x, centre(rond).y - centre(derniere).y)).toBeLessThan(rond.width * 1.5)
})

test('sur un très grand circuit, le départ et le bout de la voie restent visibles', async ({ page }) => {
  // Une boucle ouverte d'environ 3 m sur 2 m.
  await semerAuPremierChargement(page, { atelier: true, brouillon: { elements: pieces('LLLLLLLLLLLLGGGGLLLLLLLLGGGGLLLLLLLLLLGG'), nom: '' } })
  await arriver(page)
  const plan = page.getByRole('img', { name: /^Plan du circuit en construction/ })
  for (const marque of ['[data-depart]', '[data-fleche]']) {
    const b = (await plan.locator(marque).boundingBox())!
    expect(Math.max(b.width, b.height), marque).toBeGreaterThanOrEqual(12)
  }
})

test('la palette ne saute pas sous le doigt quand le message change', async ({ page }) => {
  await ouvrirAtelier(page)
  const haut = async () => Math.round((await page.locator('.palette').boundingBox())!.y)
  const avant = await haut()
  await poser(page, 'L')
  expect(await haut()).toBe(avant)
  await poser(page, 'LGGGGGGL')
  await expect(etat(page)).toContainText('Deux voies se touchent ici')
  expect(await haut()).toBe(avant)
  // Des cibles espacées d'au moins 12 px, et « Tout effacer » loin de « Retirer ».
  const g1 = (await geste(page, 'L').boundingBox())!
  const g2 = (await geste(page, 'C').boundingBox())!
  expect(g2.x - (g1.x + g1.width)).toBeGreaterThanOrEqual(12)
  const r = (await retirer(page).boundingBox())!
  const e = (await page.getByRole('button', { name: 'Tout effacer' }).boundingBox())!
  const ecart = Math.max(e.x - (r.x + r.width), r.x - (e.x + e.width), e.y - (r.y + r.height), r.y - (e.y + e.height))
  expect(ecart).toBeGreaterThanOrEqual(12)
  // Des outils assez hauts pour un doigt d'enfant.
  expect(r.height).toBeGreaterThanOrEqual(60)
})

test('chaque écran s’ouvre par le haut, même en venant du bas d’une longue page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 400 })
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.evaluate(() => window.scrollTo(0, 400))
  expect(await page.evaluate(() => window.scrollY)).toBe(400)
  // Sans faire défiler jusqu'au bouton : un appui là où l'on est.
  await page.getByRole('button', { name: 'Modifier ce circuit' }).evaluate((b: HTMLElement) => b.click())
  await expect(titre(page, 'L’atelier')).toBeVisible()
  // L'atelier est plus haut que cette fenêtre : sans retour en haut, on resterait à 400.
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeGreaterThan(100)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('zoom à 200 % : le message, le plan et la pièce qu’on pose restent ensemble à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 })
  await ouvrirAtelier(page)
  await geste(page, 'G').focus()
  for (let i = 0; i < 4; i++) await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText(/Encore \d+\scm pour fermer la boucle/)
  const visible = async (cible: Locator) => {
    const b = (await cible.boundingBox())!
    return Math.min(b.y + b.height, 400) - Math.max(b.y, 0)
  }
  expect(await visible(etat(page))).toBeGreaterThanOrEqual((await etat(page).boundingBox())!.height - 1)
  expect(await visible(page.locator('.atelier .tapis'))).toBeGreaterThanOrEqual(200)
  expect(await visible(geste(page, 'G'))).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('pendant que « Finir tout seul » cherche, l’écran reste vivant et le bouton est éteint', async ({ page }) => {
  // Une recherche longue, sur un processeur ralenti quatre fois comme un vieux téléphone.
  await semerAuPremierChargement(page, {
    inventaire: { 'courbe-grande': 24, 'courbe-petite': 12, 'droite-longue': 12, 'droite-courte': 12, rampe: 4, pilier: 6 },
    atelier: true,
    brouillon: { elements: pieces('gMLLLLCNGdLDGD'), nom: '' },
  })
  await arriver(page)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const hauteurAvant = (await etat(page).boundingBox())!.height
  await page.evaluate(() => {
    const w = window as unknown as { gel: number; debut: number; fin: number; eteint: boolean; haut: number }
    w.haut = 0
    w.gel = 0
    w.debut = 0
    w.fin = 0
    w.eteint = false
    let avant = performance.now()
    const image = () => {
      const t = performance.now()
      const texte = document.querySelector('.atelier .etat')?.textContent ?? ''
      if (texte.includes('Je cherche')) {
        if (!w.debut) w.debut = t
        else w.gel = Math.max(w.gel, t - avant)
        w.haut = Math.max(w.haut, document.querySelector('.atelier .etat')!.getBoundingClientRect().height)
        const finir = [...document.querySelectorAll('.atelier .outils button')].find((b) => b.textContent?.includes('Finir'))
        if (finir?.getAttribute('aria-disabled') === 'true') w.eteint = true
      } else if (w.debut && !w.fin) w.fin = t
      avant = t
      requestAnimationFrame(image)
    }
    requestAnimationFrame(image)
  })
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toContainText(/J’ai ajouté|Je n’y arrive pas/, { timeout: 60_000 })
  await page.waitForFunction(() => (window as unknown as { fin: number }).fin > 0)
  const m = await page.evaluate(() => {
    const w = window as unknown as { gel: number; debut: number; fin: number; eteint: boolean; haut: number }
    return { gel: w.gel, duree: w.fin - w.debut, eteint: w.eteint, haut: w.haut }
  })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  expect(m.eteint).toBe(true)
  // « Je cherche… » et sa baguette ne grossissent pas le bandeau : rien ne bouge dessous.
  expect(Math.abs(m.haut - hauteurAvant)).toBeLessThanOrEqual(0.5)
  // Calculée sur place, elle figerait l'écran presque tout ce temps ; à l'écart, les images continuent de passer.
  // Sur une machine rapide la recherche est courte (moins de 300 ms à la mise en ligne du 26/12, où ce parcours
  // exigeait qu'elle dure) : on borne alors le gel lui-même, à ce qu'un œil ne voit pas.
  expect(m.gel).toBeLessThan(Math.max(150, m.duree / 2))
})

test('un circuit reçu par lien, retouché puis gardé : l’adresse ne garde pas l’ancien lien', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  for (let i = 0; i < 4; i++) await retirer(page).click()
  await poser(page, 'LGGGGL')
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(titre(page, 'Rond')).toBeVisible()
  expect(await page.evaluate(() => window.location.hash)).toBe('')
  // Gardé, il reste ouvert au rechargement : le circuit retouché, pas les huit rails du lien.
  await page.reload()
  await expect(titre(page, 'Rond')).toBeVisible()
  await expect(page.locator('.chapo')).toContainText('10 rails')
})

// ---------------------------------------------------------------------------
// Ce que les trois revues finales ont trouvé : chaque parcours a été vu rouge d'abord.
// ---------------------------------------------------------------------------

const ROND = { circuit: { id: 'f1', nom: 'Le rond', elements: pieces('GGGGGGGG') }, ajoute: 1 }
const garde = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{}').state as { atelier: boolean; brouillon: { elements: unknown[] } | null; brouillonAvant: { elements: unknown[] } | null })
/** Vrai si le point milieu de l'élément est bien peint par lui : rien n'est posé dessus. */
const decouvert = (cible: Locator) =>
  cible.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return r.top >= 0 && r.bottom <= window.innerHeight && dessus !== null && (el === dessus || el.contains(dessus))
  })

test('« Tout effacer » se rattrape encore après « Modifier ce circuit » sur une fiche et « Retour au circuit »', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, favoris: [ROND], atelier: true, brouillon: { elements: pieces('LGGCC'), nom: '' } })
  await arriver(page)
  await deuxAppuis(page.getByRole('button', { name: 'Tout effacer' }))
  await expect(reprendre(page)).toBeVisible()
  await page.getByRole('button', { name: 'Sortir de l’atelier' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await expect(etat(page)).toContainText('8 pièces posées')
  // Les cinq pièces effacées attendent toujours, sur l'écran comme sur l'appareil.
  await expect(reprendre(page)).toBeVisible()
  expect((await garde(page)).brouillonAvant?.elements).toHaveLength(5)
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await expect(titre(page, 'Le rond')).toBeVisible()
  expect((await garde(page)).brouillonAvant?.elements).toHaveLength(5)
  // La fiche d'un circuit gardé reste ouverte au rechargement.
  await page.reload()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  // Effacé, il ne revient pas tout seul : l'atelier s'ouvre vide, et le bouton le rend.
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(etat(page)).toContainText('Touche une pièce pour commencer')
  await reprendre(page).click()
  await expect(etat(page)).toContainText('5 pièces posées')
})

test('remplacer le circuit en cours quand un autre est déjà mis de côté : la fiche dit lequel sera oublié', async ({ page }) => {
  await semerAuPremierChargement(page, {
    inventaire: LILLABO_50,
    favoris: [ROND],
    brouillon: { elements: pieces('LG'), nom: '' },
    brouillonAvant: { elements: pieces('LGGCCL'), nom: '', efface: true },
  })
  await arriver(page)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await expect(page.getByText('Un circuit est déjà en cours dans l’atelier (2 pièces).')).toBeVisible()
  await expect(page.getByText('Le remplacer fera oublier le circuit mis de côté (6 pièces).')).toBeVisible()
})

test('au clavier, refermer à l’identique un circuit ouvert par « Modifier » laisse le focus sur « Retirer », pas sur le corps de la page', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, favoris: [ROND] })
  await arriver(page)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).focus()
  await page.keyboard.press('Enter')
  await retirer(page).focus()
  await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText('7 pièces posées')
  // Par « Finir tout seul » : il rend le circuit d'origine, il n'y a donc pas de « Garder » pour recevoir le focus.
  await page.getByRole('button', { name: 'Finir tout seul' }).focus()
  await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)
  await expect(retirer(page)).toBeFocused()
  // Et en reposant soi-même la pièce retirée.
  await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText('7 pièces posées')
  await geste(page, 'G').focus()
  await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await expect(retirer(page)).toBeFocused()
})

test('sortir de l’atelier pendant que « Finir tout seul » cherche : rien ne s’ajoute au circuit après coup', async ({ page }) => {
  await semerAuPremierChargement(page, {
    inventaire: { 'courbe-grande': 24, 'courbe-petite': 12, 'droite-longue': 12, 'droite-courte': 12, rampe: 4, pilier: 6 },
    atelier: true,
    brouillon: { elements: pieces('gMLLLLCNGdLDGD'), nom: '' },
  })
  await arriver(page)
  await expect(etat(page)).toContainText('14 pièces posées')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.getByRole('button', { name: 'Finir tout seul' }).click()
  await expect(etat(page)).toContainText('Je cherche')
  await page.getByRole('button', { name: 'Sortir de l’atelier' }).click()
  await expect(titre(page, 'L’atelier')).toHaveCount(0)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  // La recherche est arrêtée : plus aucun calcul à l'écart, et le circuit garde ses 14 pièces.
  await expect.poll(() => page.workers().length, { timeout: 15_000 }).toBe(0)
  await page.waitForTimeout(4000)
  expect((await garde(page)).brouillon?.elements).toHaveLength(14)
  await page.getByRole('button', { name: 'Continuer mon circuit' }).click()
  await expect(etat(page)).toContainText('14 pièces posées')
})

test('fenêtre basse, au clavier : le bandeau collé ne recouvre ni la pièce qui a le focus ni le champ du nom qu’on tape', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 })
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, atelier: true, brouillon: { elements: pieces('LLGGGGLLGGG'), nom: '' } })
  await arriver(page)
  await expect(etat(page)).toContainText('11 pièces posées')
  // Descendre aux outils fait défiler la page ; remonter sur la première rangée de pièces doit la ressortir de sous le bandeau.
  await page.getByRole('button', { name: 'Tout effacer' }).focus()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(50)
  for (const l of ['D', 'L'] as const) {
    await geste(page, l).focus()
    expect(await decouvert(geste(page, l)), GESTES[l]).toBe(true)
  }
  // On redescend tout en bas, puis on revient d'un cran sur « Finir tout seul » : la boucle se ferme, la page raccourcit,
  // et le champ du nom apparaîtrait sous le bandeau qui vient de grandir.
  await page.getByRole('button', { name: 'Tout effacer' }).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('button', { name: 'Finir tout seul' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toBeFocused()
  const champ = page.getByLabel('Son nom')
  // Le court instant où les boutons ne répondent pas au doigt est passé : on peut demander ce qui est peint.
  await expect(page.locator('.atelier.gele')).toHaveCount(0)
  expect(await decouvert(champ)).toBe(true)
  await page.keyboard.press('Shift+Tab')
  await expect(champ).toBeFocused()
  await champ.pressSequentially('Le tour de Michel')
  await expect(champ).toHaveValue('Le tour de Michel')
  expect(await decouvert(champ)).toBe(true)
  // Le mot « Son nom » aussi se lit, pas seulement le champ.
  const bas = await etat(page).evaluate((e) => e.getBoundingClientRect().bottom)
  expect((await page.getByText('Son nom', { exact: true }).boundingBox())!.y).toBeGreaterThanOrEqual(bas)
})

for (const [largeur, hauteur] of [[375, 667], [390, 664], [360, 640]] as const) {
  test(`petit téléphone ${largeur}×${hauteur} : les pièces, « Retirer », « Finir tout seul », « Tout effacer » et « Reprendre » tiennent à l’écran sans défiler`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await semerAuPremierChargement(page, {
      inventaire: LILLABO_50,
      atelier: true,
      brouillon: { elements: pieces('LLGGGGLLGGG'), nom: '' },
      brouillonAvant: { elements: pieces('LGG'), nom: '', efface: true },
    })
    await arriver(page)
    await expect(etat(page)).toContainText('11 pièces posées')
    const outils = [retirer(page), page.getByRole('button', { name: 'Finir tout seul' }), page.getByRole('button', { name: 'Tout effacer' }), reprendre(page)]
    for (const cible of [...(Object.keys(GESTES) as Lettre[]).map((l) => geste(page, l)), ...outils]) {
      expect(await dansLaFenetre(page, cible), (await cible.textContent()) ?? '').toBe(true)
    }
    // Resserré, mais pas au point de manquer la cible : 60 px de haut pour les outils, et le plan reste lisible.
    for (const cible of outils) expect((await cible.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    expect((await geste(page, 'L').boundingBox())!.height).toBeGreaterThanOrEqual(60)
    expect((await page.locator('.atelier .tapis').boundingBox())!.height).toBeGreaterThanOrEqual(126)
    // La boucle fermée, « Garder » et « Tout effacer » tiennent aussi.
    await poser(page, 'G')
    await expect(etat(page)).toContainText('La boucle est fermée !')
    await page.waitForTimeout(750)
    for (const cible of [page.getByLabel('Son nom'), page.getByRole('button', { name: 'Garder ce circuit' }), retirer(page), page.getByRole('button', { name: 'Tout effacer' })]) {
      expect(await dansLaFenetre(page, cible)).toBe(true)
    }
  })
}

for (const largeur of [320, 360, 375, 390]) {
  test(`à ${largeur} px de large, la palette ne saute pas : chaque message tient dans ses deux lignes`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 })
    // Une seule grande courbe et deux droites dans la caisse : de quoi voir un refus et un échec de « Finir tout seul ».
    await semerAuPremierChargement(page, { inventaire: { 'droite-longue': 12, 'courbe-grande': 1, rampe: 2, pilier: 2 }, atelier: true, brouillon: { elements: [], nom: '' } })
    await arriver(page)
    await expect(etat(page)).toContainText('Touche une pièce pour commencer')
    const haut = async () => Math.round((await page.locator('.palette').boundingBox())!.y)
    const avant = await haut()
    const pareil = async (quoi: string) => expect(await haut(), quoi).toBe(avant)
    await poser(page, 'L')
    await expect(etat(page)).toContainText('Encore 21 cm pour fermer la boucle')
    await pareil('une pièce')
    // Plus d'un mètre à parcourir : la phrase la plus longue.
    await poser(page, 'LLLL')
    await expect(etat(page)).toContainText('Encore 103 cm pour fermer la boucle')
    await pareil('plus d’un mètre')
    await geste(page, 'C').click({ force: true })
    await expect(etat(page)).toContainText('Il n’y en a pas dans la caisse.')
    await pareil('la raison d’un refus')
    await page.getByRole('button', { name: 'Finir tout seul' }).click()
    await expect(etat(page)).toHaveText('Je n’y arrive pas. Il manque des courbes dans la caisse.')
    await pareil('l’échec de « Finir tout seul »')
    await poser(page, 'M')
    await geste(page, 'G').click({ force: true })
    await expect(etat(page)).toContainText('Pas de virage en haut du pont.')
    await pareil('en haut du pont')
    // Sous chaque dessin, deux lignes au plus, et aucun mot ne touche le bord de son bouton.
    const mots = await page.locator('.geste .quoi').evaluateAll((els) =>
      els.map((q) => {
        const zone = document.createRange()
        zone.selectNodeContents(q)
        const t = zone.getBoundingClientRect()
        const b = q.parentElement!.getBoundingClientRect()
        return { mot: q.textContent, lignes: Math.round(t.height / parseFloat(getComputedStyle(q).lineHeight)), marge: Math.min(t.left - b.left, b.right - t.right) }
      }),
    )
    for (const m of mots) {
      expect(m.lignes, m.mot ?? '').toBeLessThanOrEqual(2)
      expect(m.marge, m.mot ?? '').toBeGreaterThanOrEqual(3)
    }
  })
}

/** Vrai si la police de l'application est chargée pour les lettres latines. */
const policeLa = (page: Page) => page.evaluate(() => document.fonts.check('1rem "Baloo 2 Variable"', 'aé'))

test('la police arrive en retard : l’atelier ne se dessine qu’avec elle, et la palette ne bouge plus ensuite', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 844 })
  // Une machine lente ou un réseau lent : le fichier de la police met près d'une demi-seconde à venir.
  await page.route('**/*.woff2', async (route) => {
    await new Promise((fini) => setTimeout(fini, 450))
    await route.continue()
  })
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, atelier: true, brouillon: { elements: [], nom: '' } })
  await page.goto('/')
  await expect(etat(page)).toContainText('Touche une pièce pour commencer')
  // Dès le premier dessin, c'est notre police : rien n'a été peint dans la police de secours de la machine.
  expect(await policeLa(page)).toBe(true)
  const haut = async () => (await page.locator('.palette').boundingBox())!.y
  const avant = await haut()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
  expect(await haut()).toBe(avant)
})

test('la police ne vient jamais : l’atelier s’affiche quand même, dans la police de secours', async ({ page }) => {
  // Le fichier de la police ne répond pas : on n'attend pas plus de trois secondes pour montrer l'écran.
  await page.route('**/*.woff2', () => {})
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, atelier: true, brouillon: { elements: [], nom: '' } })
  // Le navigateur attend la police pour dire la page « chargée » : on n'attend ici que son arrivée.
  await page.goto('/', { waitUntil: 'commit' })
  await expect(etat(page)).toContainText('Touche une pièce pour commencer', { timeout: 8000 })
  expect(await policeLa(page)).toBe(false)
  // Et quand le fichier est refusé d'emblée, l'écran vient tout de suite.
  await page.unroute('**/*.woff2')
  await page.route('**/*.woff2', (route) => route.abort())
  await page.reload()
  await expect(etat(page)).toContainText('Touche une pièce pour commencer', { timeout: 2000 })
})

test('un pilier qui gêne et une pièce à la mauvaise hauteur : le message tient aussi dans ses deux lignes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, atelier: true, brouillon: { elements: [], nom: '' } })
  await arriver(page)
  const hauteur = async () => Math.round((await etat(page).boundingBox())!.height)
  const avant = await hauteur()
  await page.evaluate((b) => {
    const lu = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
    lu.state.brouillon = b
    localStorage.setItem('tchoutchou-v1', JSON.stringify(lu))
  }, { elements: pieces('LG').map((e, i) => (i === 1 ? { piece: 'rampe', sens: -1 } : e)), nom: '' })
  await recharger(page)
  await expect(etat(page)).toHaveText('Une pièce est à la mauvaise hauteur. Retire-la.')
  expect(await hauteur()).toBe(avant)
})

for (const [cas, avant, auMilieu] of [['un circuit à reprendre', true, false], ['« Changer un rail »', false, false], ['la retouche au milieu', false, true]] as const) test(`texte agrandi à 200 % sur téléphone, ${cas} : rien ne dépasse de l’écran ni de son bouton, et aucun bouton n’en recouvre un autre`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await semerAuPremierChargement(page, {
    inventaire: LILLABO_50,
    atelier: true,
    brouillon: { elements: pieces('LLGGGGLLGGG'), nom: '' },
    ...(avant ? { brouillonAvant: { elements: pieces('LGG'), nom: '', efface: true } } : {}),
  })
  await arriver(page)
  await expect(etat(page)).toContainText('11 pièces posées')
  if (auMilieu) await changer(page).click()
  // Le réglage « taille du texte » du téléphone : la police de base double (112,5 % devient 225 %).
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '225%'
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  // Le bouton réservé au clavier n'est pas peint : il n'a rien à faire dépasser.
  const boutons = await page.locator('.atelier button:not(.au-clavier)').evaluateAll((els) =>
    els.map((b) => {
      const zone = document.createRange()
      // Sur une pièce, la pastille du compte dépasse du coin exprès : c'est le mot sous le dessin qu'on mesure.
      zone.selectNodeContents(b.querySelector('.quoi') ?? b)
      const t = zone.getBoundingClientRect()
      const r = b.getBoundingClientRect()
      return { nom: (b.textContent ?? '').trim(), x: r.left, y: r.top, d: r.right, b: r.bottom, depasse: Math.max(r.left - t.left, t.right - r.right, 0) }
    }),
  )
  expect(boutons.length).toBeGreaterThanOrEqual(13)
  // Les pièces passent sur moins de colonnes plutôt que de couper leurs mots : deux lignes au plus sous chaque dessin.
  const lignes = await page.locator('.geste .quoi').evaluateAll((els) => els.map((q) => Math.round(q.getBoundingClientRect().height / parseFloat(getComputedStyle(q).lineHeight))))
  expect(Math.max(...lignes)).toBeLessThanOrEqual(2)
  for (const b of boutons) {
    expect(b.depasse, `« ${b.nom} » dépasse de son bouton`).toBeLessThanOrEqual(0.5)
    expect(b.d, `« ${b.nom} » sort de l’écran`).toBeLessThanOrEqual(390)
  }
  for (const a of boutons) {
    for (const b of boutons) {
      if (a === b) continue
      const recouvre = a.x < b.d - 0.5 && b.x < a.d - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5
      expect(recouvre, `« ${a.nom} » recouvre « ${b.nom} »`).toBe(false)
    }
  }
})

test('sans caisse saisie, la note sur la caisse vide ne pousse aucun outil hors de l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await semerAuPremierChargement(page, { inventaire: {}, atelier: true, brouillon: { elements: pieces('LLG'), nom: '' } })
  await arriver(page)
  await expect(page.getByText('La caisse est vide : tu peux poser toutes les pièces.')).toBeVisible()
  for (const cible of [retirer(page), page.getByRole('button', { name: 'Finir tout seul' }), page.getByRole('button', { name: 'Tout effacer' })]) {
    expect(await dansLaFenetre(page, cible)).toBe(true)
  }
})

test('caisse vide, un huit reçu par lien : l’atelier sans limite ne réclame pas de tunnel', async ({ page }) => {
  await page.goto('/#circuit=LLGGGGGGMNDDDDDD&nom=Huit')
  await page.getByRole('button', { name: 'Modifier', exact: false }).first().click()
  await expect(etat(page)).toHaveAttribute('data-etat', 'ferme')
})

for (const largeur of [320, 360, 390, 768, 900, 1280]) {
  test.describe(`écran large de ${largeur} px`, () => {
    test.use({ viewport: { width: largeur, height: 740 } })

    for (const [cas, voulu] of [['sans demande', {}], ['une demande posée', { rampe: 2 }]] as const) {
      test(`${cas} : « Je veux… » et « Inventer un circuit » sur une ligne, et le bouton pause entier dans la carte`, async ({ page }) => {
        const cadre = async (nom: string | RegExp) => (await page.getByRole('button', { name: nom }).first().boundingBox())!
        await semerAuPremierChargement(page, { inventaire: LILLABO_50, voulu })
        await page.goto('/')
        await expect(page.locator('.idee.vedette')).toBeVisible()
        await expect(page.getByRole('button', { name: 'Tout autoriser' })).toHaveCount(cas === 'sans demande' ? 0 : 1)
        const pause = await cadre(/le petit train$/)
        const carte = (await page.locator('.idee.vedette').boundingBox())!
        expect(pause.x + pause.width).toBeLessThanOrEqual(carte.x + carte.width - 4)
        expect((await cadre('Inventer un circuit')).y).toBeCloseTo((await cadre('Je veux…')).y, 0)
      })
    }
  })
}

/** Le solveur répond une seconde et demie plus tard : le temps de voir l'écran pendant la recherche. */
const retenirLaRecherche = (page: Page) =>
  page.addInitScript(() => {
    const Vrai = window.Worker
    window.Worker = class extends Vrai {
      postMessage(m: unknown) {
        setTimeout(() => super.postMessage(m), 1500)
      }
    } as typeof Worker
  })

test('« Inventer un circuit » ne bouge pas quand les idées arrivent', async ({ page }) => {
  // On mesure pendant la recherche, puis après.
  await retenirLaRecherche(page)
  await semerAuPremierChargement(page, { inventaire: LILLABO_50 })
  await page.goto('/')
  const bouton = page.getByRole('button', { name: 'Inventer un circuit' })
  await expect(page.getByText('On essaie des centaines de circuits…')).toBeVisible()
  const pendant = (await bouton.boundingBox())!
  await expect(page.locator('.idee').first()).toBeVisible()
  expect((await bouton.boundingBox())!.y).toBeCloseTo(pendant.y, 0)
})

test.describe('petit téléphone (360 × 640), pièce dessinée', () => {
  test.use({ viewport: { width: 360, height: 640 } })

  test('« Voir les idées » appuyé pendant la recherche mène aux idées, pas en haut de la page', async ({ page }) => {
    await retenirLaRecherche(page)
    await semerAuPremierChargement(page, { inventaire: LILLABO_50, piece: { largeur: 3000, profondeur: 3000, meubles: [] } })
    await page.goto('/')
    await expect(page.locator('.idee').first()).toBeVisible()
    await page.getByRole('button', { name: 'Je veux…' }).click()
    await page.locator('.je-veux summary').filter({ hasText: 'Pont' }).click()
    await page.getByRole('button', { name: /^En vouloir davantage : Rampe/ }).click()
    await page.getByRole('button', { name: 'Voir les idées' }).click()
    await expect(page.locator('.idee').first()).toBeVisible()
    const menu = (await page.getByRole('navigation').boundingBox())!
    expect((await page.locator('.idee').first().boundingBox())!.y).toBeLessThan(menu.y - 100)
  })
})

const MAISON = { ...LILLABO_50, 'droite-240': 2, 'droite-108': 2, 'droite-72': 2, 'droite-54-trous': 1, 'droite-54-tenons': 1, 'aiguillage-gauche': 1, 'aiguillage-droit': 1, 'passage-a-niveau': 1, 'clochette-brio': 1, 'pont-arcs': 1, 'grand-pont': 1, 'aiguillage-y': 1, 'aiguillage-y-boutons': 1, 'plaque-tournante': 1 }

test('les pièces spéciales de la caisse se posent à la main, les Y à deux', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: MAISON, atelier: true, brouillon: { elements: [], nom: '' } })
  await arriver(page)
  const tiroir = (nom: string) => page.getByRole('group', { name: 'Sortes de pièces' }).getByRole('button', { name: nom, exact: true })
  await expect(tiroir('Rails')).toHaveAttribute('aria-pressed', 'true')
  await tiroir('Autres rails').click()
  await page.getByRole('button', { name: /^Les deux Y ensemble, il en reste 1/ }).click()
  await expect(etat(page)).toContainText('2 pièces posées')
  await expect(page.getByRole('button', { name: /^Les deux Y ensemble, il en reste 0/ })).toBeDisabled()
  // Les deux partent ensemble : un Y seul décalerait la voie.
  await page.getByRole('button', { name: 'Retirer les deux dernières' }).click()
  await expect(etat(page)).toContainText('Touche une pièce pour commencer')
  await page.getByRole('button', { name: /^Grand pont à trois arcs/ }).click()
  await tiroir('Rails').click()
  await poser(page, 'GGGG')
  await tiroir('Autres rails').click()
  await page.getByRole('button', { name: /^Très grande droite/ }).click()
  await tiroir('Rails').click()
  await poser(page, 'GGGG')
  await expect(etat(page)).toContainText('La boucle est fermée !')
})

test('sans pièce spéciale dans la caisse, l’atelier ne montre pas de tiroir', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, atelier: true, brouillon: { elements: [], nom: '' } })
  await arriver(page)
  await expect(etat(page)).toContainText('Touche une pièce pour commencer')
  await expect(page.getByRole('group', { name: 'Sortes de pièces' })).toHaveCount(0)
})

for (const largeur of [320, 360, 390]) {
  test(`à ${largeur} px, les pièces spéciales tiennent dans leurs boutons`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 })
    await semerAuPremierChargement(page, { inventaire: MAISON, atelier: true, brouillon: { elements: [], nom: '' } })
    await arriver(page)
    await page.getByRole('button', { name: 'Autres rails' }).click()
    await expect(page.locator('.geste')).toHaveCount(12)
    const mots = await page.locator('.geste .quoi').evaluateAll((els) =>
      els.map((q) => {
        const zone = document.createRange()
        zone.selectNodeContents(q)
        const t = zone.getBoundingClientRect()
        const b = q.parentElement!.getBoundingClientRect()
        return { mot: q.textContent, lignes: Math.round(t.height / parseFloat(getComputedStyle(q).lineHeight)), marge: Math.min(t.left - b.left, b.right - t.right) }
      }),
    )
    for (const m of mots) {
      expect(m.lignes, m.mot ?? '').toBeLessThanOrEqual(2)
      expect(m.marge, m.mot ?? '').toBeGreaterThanOrEqual(3)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
}

test('les messages des pièces spéciales tiennent dans les deux lignes du bandeau, sur le plus petit téléphone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await semerAuPremierChargement(page, { inventaire: MAISON, atelier: true, brouillon: { elements: [], nom: '' } })
  await arriver(page)
  await expect(etat(page)).toContainText('Touche une pièce pour commencer')
  const bandeau = async () => (await etat(page).boundingBox())!.height
  const haut = await bandeau()
  const autres = () => page.getByRole('button', { name: 'Autres rails' }).click()
  const piece = (nom: RegExp) => page.getByRole('button', { name: nom }).click({ force: true })
  await poser(page, 'M')
  await autres()
  await piece(/^Passage à niveau/)
  await expect(etat(page)).toContainText('Pas cette pièce en haut du pont.')
  expect(await bandeau()).toBe(haut)
  await page.getByRole('button', { name: 'Rails', exact: true }).click()
  await poser(page, 'N')
  await autres()
  await piece(/^Passage à niveau/)
  await expect(etat(page)).toContainText('Pas juste après une rampe.')
  expect(await bandeau()).toBe(haut)
  await retirer(page).click()
  await retirer(page).click()
  await piece(/^Passage à niveau/)
  await page.getByRole('button', { name: 'Rails', exact: true }).click()
  await piece(/^Rampe qui monte/)
  await expect(etat(page)).toContainText('Pas de rampe après cette pièce.')
  expect(await bandeau()).toBe(haut)
})

test('une route qui tombe sur la voie d’à côté, une pièce contre une rampe : l’atelier le dit', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await semerAuPremierChargement(page, { inventaire: MAISON, atelier: true, brouillon: { elements: [{ piece: 'passage-a-niveau' }, { piece: 'courbe-petite', sens: -1 }, ...pieces('GGGGGGGg')], nom: '' } })
  await arriver(page)
  await expect(etat(page)).toHaveAttribute('data-etat', 'deborde')
  await expect(etat(page)).toHaveText('Cette pièce gêne la voie d’à côté. Retire des pièces.')
  expect((await etat(page).boundingBox())!.height).toBeLessThanOrEqual(64)
})

test('texte agrandi à 200 % : les deux tiroirs et leurs pièces restent dans l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await semerAuPremierChargement(page, { inventaire: MAISON, atelier: true, brouillon: { elements: [], nom: '' } })
  await arriver(page)
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await page.getByRole('button', { name: 'Autres rails' }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  // La pastille du compte dépasse exprès : on mesure les mots.
  const debords = await page.locator('.geste .quoi, .tiroirs .bouton').evaluateAll((els) => els.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent))
  expect(debords).toEqual([])
})

test('le contour de focus de « Retour » reste entier en haut de l’écran', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  const retour = page.locator('.atelier .retour')
  // Au clavier : le contour ne se montre qu'à lui.
  await retour.focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(retour).toBeFocused()
  // Ce qui dépasse du lien : le contour et son liseré blanc.
  const haut = await retour.evaluate((e) => {
    const s = getComputedStyle(e)
    const contour = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth)
    const lisere = Math.max(0, ...[...s.boxShadow.matchAll(/0px 0px 0px (\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1])))
    return e.getBoundingClientRect().top + window.scrollY - Math.max(contour, lisere)
  })
  expect(haut).toBeGreaterThanOrEqual(0)
})

test('revenue au-dessus du départ, la voie dit de redescendre avant, pas « encore 0 cm »', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LGGGGLLGGGGM')
  await expect(etat(page)).toHaveAttribute('data-etat', 'ouvert')
  await expect(etat(page)).toHaveText('La voie revient trop haut. Retire des pièces, puis descends.')
})

test('deux voies se touchent : la palette s’éteint, « Retire la dernière pièce » reste vrai (issue 155)', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LLGGGGGGL')
  await expect(etat(page)).toHaveText('Deux voies se touchent ici. Retire la dernière pièce.')
  for (const l of Object.keys(GESTES) as Lettre[]) await expect(geste(page, l)).toBeDisabled()
  // Un doigt insistant ne pose rien : le bandeau dit quoi faire d'abord.
  await geste(page, 'L').click({ force: true })
  await expect(etat(page)).toContainText('Retire d’abord une pièce.')
  await expect(page.getByRole('img', { name: /^Plan du circuit en construction, 9 pièces/ })).toBeVisible()
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(etat(page)).toHaveAttribute('data-etat', 'ouvert')
  await expect(geste(page, 'L')).toBeEnabled()
})

test('quand la dernière pièce n’est pas seule en cause, le bandeau dit d’en retirer plusieurs (issue 155)', async ({ page }) => {
  await ouvrirAtelier(page)
  // Un brouillon gardé d'avant que la palette s'éteigne : une droite posée après le chevauchement.
  await page.evaluate(() => {
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
    const L = { piece: 'droite-longue' }
    const G = { piece: 'courbe-grande', sens: 1 }
    garde.state.brouillon = { nom: '', elements: [L, L, G, G, G, G, G, G, L, L] }
    localStorage.setItem('tchoutchou-v1', JSON.stringify(garde))
  })
  await page.reload()
  await expect(etat(page)).toHaveText('Deux voies se touchent ici. Retire des pièces.')
})

/** Le rond de Lillabo en ovale : deux droites de chaque côté. */
const OVALE = 'LLGGGGLLGGGG'
const changer = (page: Page) => page.getByRole('button', { name: 'Changer un rail' })
/** Le plan de l'atelier en train d'être construit, et le nombre de rails qu'il montre. */
const rails = (page: Page, n: number) => page.getByRole('img', { name: new RegExp(`^Plan du circuit en construction, ${n} pièces`) })

test('retoucher au milieu : allonger les deux côtés d’un ovale sans tout défaire (issue 171)', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, OVALE)
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await changer(page).click()
  await expect(etat(page)).toContainText('Rail 6 sur 12. On pose après.')
  await expect(page.locator('[data-choisi]')).toHaveCount(1)
  await poser(page, 'L')
  await expect(etat(page)).toContainText('Rail 7 sur 13. On pose après.')
  await expect(etat(page)).toHaveAttribute('data-etat', 'ouvert')
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Rail d’après' }).click()
  await expect(etat(page)).toContainText('Rail 13 sur 13.')
  await expect(page.getByRole('button', { name: 'Rail d’après' })).toBeDisabled()
  await poser(page, 'L')
  // La boucle se referme : on reste au milieu tant qu'on n'a pas fini.
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await expect(rails(page, 14)).toBeVisible()
  await page.getByRole('button', { name: 'J’ai fini' }).click()
  await expect(page.getByLabel('Son nom')).toBeVisible()
  await expect(page.locator('[data-choisi]')).toHaveCount(0)
})

test('retirer un rail au milieu, puis reposer le même : le circuit revient tel quel (issue 171)', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LGdCD')
  const lus = async () => (await garde(page)).brouillon!.elements
  const avant = await lus()
  await changer(page).click()
  await expect(etat(page)).toContainText('Rail 3 sur 5.')
  await page.getByRole('button', { name: 'Retirer ce rail' }).click()
  await expect(etat(page)).toContainText('Rail 2 sur 4.')
  await poser(page, 'd')
  expect(await lus()).toEqual(avant)
  // Jusqu'au départ : on peut aussi poser avant le premier rail.
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Rail d’avant' }).click()
  await expect(etat(page)).toContainText('Au départ, avant le rail 1.')
  await expect(page.getByRole('button', { name: 'Retirer ce rail' })).toBeDisabled()
  await poser(page, 'C')
  await expect(etat(page)).toContainText('Rail 1 sur 6.')
  expect(await lus()).toEqual([{ piece: 'droite-courte' }, ...avant])
})

test('toucher un rail du plan le choisit, même sur une boucle ouverte par « Modifier » (issue 171)', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, atelier: true, brouillon: { elements: pieces(OVALE), nom: 'Le rond', origine: OVALE } })
  await page.goto('/')
  await expect(page.getByText('Au milieu : touche un rail.')).toBeVisible()
  const rail = (await page.locator('.atelier .plan g[data-rail]').nth(1).boundingBox())!
  await page.mouse.click(rail.x + rail.width / 2, rail.y + rail.height / 2)
  await expect(etat(page)).toContainText('Rail 2 sur 12. On pose après.')
  await expect(geste(page, 'L')).toBeVisible()
  // Le « retour » du téléphone revient au bout de la voie, sans quitter l'atelier.
  await page.goBack()
  await expect(etat(page)).not.toContainText('On pose après')
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
  await expect(page.getByText('Au milieu : touche un rail.')).toBeVisible()
})

test('au clavier, choisir un rail et finir sans perdre le focus ; tout reste à l’écran (issue 171)', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LGdCD')
  await changer(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Rail d’avant' })).toBeFocused()
  const hauteur = page.viewportSize()!.height
  for (const cible of [geste(page, 'L'), geste(page, 'N'), page.getByRole('button', { name: 'Retirer ce rail' }), page.getByRole('button', { name: 'J’ai fini' })]) {
    const boite = (await cible.boundingBox())!
    expect(boite.y + boite.height).toBeLessThanOrEqual(hauteur)
  }
  await page.getByRole('button', { name: 'J’ai fini' }).focus()
  await page.waitForTimeout(800)
  await page.keyboard.press('Enter')
  await expect(changer(page)).toBeFocused()
})

test('sur un grand circuit, le plan s’approche du rail choisi (issue 171)', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: {}, atelier: true, brouillon: { elements: pieces('L'.repeat(40)), nom: '' } })
  await page.goto('/')
  const vue = async () => Number((await page.locator('.atelier .plan').getAttribute('viewBox'))!.split(' ')[2])
  expect(await vue()).toBeGreaterThan(5000)
  await changer(page).click()
  expect(await vue()).toBeLessThan(1500)
  await expect(page.locator('[data-choisi]')).toBeInViewport()
  // Vus de près, la flèche et le drapeau restent des repères, pas des panneaux qui cachent la voie.
  expect((await page.locator('.atelier .plan [data-fleche]').boundingBox())!.width).toBeLessThan(40)
})

test('au milieu, sur le dernier rail d’une voie qui se touche, la palette reste éteinte (issues 155 et 171)', async ({ page }) => {
  await ouvrirAtelier(page)
  await poser(page, 'LLGGGGGGL')
  await changer(page).click()
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Rail d’après' }).click()
  await expect(etat(page)).toContainText('Rail 9 sur 9.')
  await expect(geste(page, 'L')).toBeDisabled()
  await page.getByRole('button', { name: 'Rail d’avant' }).click()
  await expect(geste(page, 'L')).toBeEnabled()
})

test('quand un circuit attend d’être repris, « Changer un rail » reste au clavier sans pousser la rangée (issue 171)', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, atelier: true, brouillon: { elements: pieces('LGGCC'), nom: '' }, brouillonAvant: { elements: pieces('LGG'), nom: '', efface: true } })
  await page.goto('/')
  expect((await changer(page).boundingBox())!.width).toBeLessThanOrEqual(1)
  await reprendre(page).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(changer(page)).toBeFocused()
  expect((await changer(page).boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await page.keyboard.press('Enter')
  await expect(etat(page)).toContainText('Rail 3 sur 5.')
})

test('boucle neuve fermée, un circuit à reprendre : on peut encore changer un rail, au bouton comme au doigt (issue 171)', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_50, atelier: true, brouillon: { elements: pieces(OVALE), nom: '' }, brouillonAvant: { elements: pieces('LGG'), nom: '', efface: true } })
  await page.goto('/')
  await expect(etat(page)).toContainText('La boucle est fermée !')
  // La palette est partie : sans bouton à l'écran, rien ne permettait de retoucher au doigt.
  expect((await changer(page).boundingBox())!.width).toBeGreaterThanOrEqual(60)
  const rail = (await page.locator('.atelier .plan g[data-rail]').nth(1).boundingBox())!
  await page.mouse.click(rail.x + rail.width / 2, rail.y + rail.height / 2)
  await expect(etat(page)).toContainText('Rail 2 sur 12. On pose après.')
})
