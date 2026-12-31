import { arriver, recharger } from './entree'
import { expect, test, type Page } from '@playwright/test'
import { ecrireMemoire } from './memoire'

/** Lot 188 : « Je veux… », au moins tant de pièces de chaque sorte dans chaque idée. */

const CAISSE = { 'courbe-grande': 12, 'courbe-petite': 4, 'droite-longue': 6, 'droite-courte': 4, rampe: 2, pilier: 2, tunnel: 5 }
const COFFRET_20 = { 'courbe-grande': 8, 'droite-longue': 2, 'droite-courte': 2, rampe: 2, pilier: 2, tunnel: 6 }

async function idees(page: Page, inventaire: Record<string, number>) {
  await arriver(page)
  await ecrireMemoire(page, { inventaire })
  await recharger(page)
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee').first()).toBeVisible()
}

const cartes = (page: Page) => page.locator('.idee')
const signatures = (page: Page) => cartes(page).evaluateAll((c) => c.map((x) => x.getAttribute('data-signature')))
const plus = (page: Page, nom: string) => page.getByRole('button', { name: `En vouloir davantage : ${nom}` })
const toutes = (page: Page, nom: string) => page.getByRole('button', { name: `Tout utiliser : ${nom}` })
/** Les rayons du panneau sont repliés : on les déplie tous, comme le ferait le parent. */
async function ouvrirJeVeux(page: Page) {
  await page.getByRole('button', { name: 'Je veux…' }).click()
  const replies = page.locator('.je-veux details:not([open]) > summary')
  await expect(page.locator('.je-veux summary').first()).toBeVisible()
  while ((await replies.count()) > 0) await replies.first().click()
}
const bilan = (page: Page) => page.locator('.bilan')

/** Chaque carte annonce la demande, et il n'y en a pas une sans. */
async function toutesAnnoncent(page: Page, texte: RegExp) {
  await expect(async () => {
    const n = await cartes(page).count()
    expect(n).toBeGreaterThan(0)
    await expect(page.locator('.idee .contient').filter({ hasText: texte })).toHaveCount(n, { timeout: 500 })
  }).toPass()
}

test('cinq tunnels : chaque idée les porte, « D’autres idées » aussi, et la fiche les montre', async ({ page }) => {
  await idees(page, CAISSE)
  await ouvrirJeVeux(page)
  await toutes(page, 'Tunnel').click()
  await expect(page.getByLabel('Nombre voulu : Tunnel')).toHaveText('5')
  // Jamais plus que la caisse.
  await expect(plus(page, 'Tunnel')).toBeDisabled()
  await toutesAnnoncent(page, /5.tunnels ✓/)
  await expect(cartes(page).first().locator('[data-habit="tunnel"]')).toHaveCount(5)
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await toutesAnnoncent(page, /5.tunnels ✓/)
  await cartes(page).first().getByRole('button', { name: /^Ouvrir le circuit/ }).click()
  // La première idée s'ouvre en relief ; le plan imprimé, caché, ne se calcule plus qu'à l'impression.
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect(page.locator('.fiche .plan [data-habit="tunnel"]')).toHaveCount(5)
  await expect(page.locator('.liste-pieces li').filter({ hasText: 'Tunnel' }).first()).toContainText('5')
  await expect(page.getByText('Les toits violets, sur le plan')).toBeVisible()
})

test('la demande reste après un rechargement, et se retire d’un geste', async ({ page }) => {
  await idees(page, CAISSE)
  const avant = await signatures(page)
  await ouvrirJeVeux(page)
  await plus(page, 'Droite longue').click()
  await plus(page, 'Droite longue').click()
  await toutesAnnoncent(page, /droites longues ✓/)
  await recharger(page)
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.demande-posee')).toContainText(/Je veux au moins.: 2.droites longues/)
  await toutesAnnoncent(page, /droites longues ✓/)
  await page.getByRole('button', { name: 'Tout autoriser' }).click()
  await expect(page.locator('.demande-posee')).toHaveCount(0)
  await expect(cartes(page).first()).toBeVisible()
  await expect(page.locator('.idee .contient')).toHaveCount(0)
  expect(avant.length).toBe(6)
  // Sans la demande, la recherche repart : pas le lot d'avant, déjà vu, laissé à l'écran.
  expect(await signatures(page)).not.toEqual(avant)
})

test('rien ne convient : l’écran dit pourquoi et propose le plus proche', async ({ page }) => {
  await idees(page, COFFRET_20)
  await ouvrirJeVeux(page)
  await toutes(page, 'Tunnel').click()
  const avis = page.locator('.rien .avis')
  await expect(avis).toContainText(/je n’ai pas trouvé de circuit avec tout ce que vous demandez/i)
  await expect(avis).toContainText(/Le plus proche que j’aie trouvé.: 4.tunnels au lieu de 6\. Un tunnel se pose/)
  await expect(bilan(page)).toHaveText(/rien ne convient/i)
  await expect(page.getByRole('button', { name: /D’autres idées|Revoir les idées/ })).toHaveCount(0)
  await page.getByRole('button', { name: /^Chercher avec \d.tunnels/ }).click()
  await toutesAnnoncent(page, /tunnels ✓/)
})

for (const largeur of [320, 390, 1280]) {
  test(`à ${largeur} de large : des boutons d’au moins 44 px, rien ne déborde`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 })
    await idees(page, CAISSE)
    await ouvrirJeVeux(page)
    await plus(page, 'Tunnel').click()
    const boutons = page.locator('.je-veux button, .je-veux summary')
    for (const boite of await boutons.evaluateAll((b) => b.map((x) => x.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(boite.height).toBeGreaterThanOrEqual(44)
      expect(boite.width).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })
}

test('téléphone : les rayons sont repliés, et « Voir les idées » mène au résultat', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await idees(page, CAISSE)
  await page.getByRole('button', { name: 'Je veux…' }).click()
  await expect(page.locator('.je-veux details')).not.toHaveCount(0)
  await expect(page.locator('.je-veux details[open]')).toHaveCount(0)
  const voir = page.getByRole('button', { name: 'Voir les idées' })
  // Repliés, les rayons tiennent avec « Voir les idées » dans un écran : avant, le panneau en faisait plusieurs.
  expect((await page.locator('.panneau').boundingBox())!.height).toBeLessThan(560)
  await page.locator('.je-veux summary').filter({ hasText: 'Ponts et tunnel' }).click()
  await plus(page, 'Tunnel').click()
  await plus(page, 'Tunnel').click()
  // Ouvert, le rayon garde son titre court ; replié, il dit ce qu'on y a demandé (issue 884).
  await expect(page.locator('.je-veux summary').filter({ hasText: 'Ponts et tunnel' })).toHaveText('Ponts et tunnel')
  await page.locator('.je-veux summary').filter({ hasText: 'Ponts et tunnel' }).click()
  await expect(page.locator('.je-veux summary').filter({ hasText: 'Ponts et tunnel' })).toHaveText(/^Ponts et tunnel.: 2.tunnels$/)
  await voir.click()
  await expect(page.locator('.panneau')).toHaveCount(0)
  await expect(bilan(page)).toBeFocused()
  await expect(bilan(page)).toBeInViewport()
  await expect(bilan(page)).toHaveText(/^\d idées? avec votre demande\.$/)
  // Rouvert, le rayon qui porte une demande est déjà déplié, et lui seul.
  await page.getByRole('button', { name: 'Je veux…' }).click()
  await expect(page.locator('.je-veux details[open]')).toHaveCount(1)
})

test('au clavier : le focus ne se perd jamais', async ({ page }) => {
  await idees(page, CAISSE)
  await ouvrirJeVeux(page)
  const actif = async (bouton: ReturnType<typeof plus>) => {
    await bouton.focus()
    await page.keyboard.press('Enter')
  }
  // « Tout utiliser » et « + » s'éteignent, « − » aussi au retour à zéro : ils gardent le focus.
  await actif(toutes(page, 'Droite courte'))
  await expect(toutes(page, 'Droite courte')).toBeFocused()
  await expect(toutes(page, 'Droite courte')).toHaveAttribute('aria-disabled', 'true')
  const moins = page.getByRole('button', { name: 'En vouloir moins : Droite longue' })
  await plus(page, 'Droite longue').click()
  await actif(moins)
  await expect(moins).toBeFocused()
  await actif(moins)
  await expect(page.getByLabel('Nombre voulu : Droite longue')).toHaveText('0')
  // « Tout autoriser » disparaît : le focus revient sur « Je veux… ».
  await actif(page.getByRole('button', { name: 'Tout autoriser' }))
  await expect(page.locator('#bouton-je-veux')).toBeFocused()
})

test('au clavier : « Chercher avec… » mène au bilan, « Tout autoriser » du « rien ne convient » rend le focus', async ({ page }) => {
  for (const [nom, vers] of [[/^Chercher avec/, '#bilan'], [/^Tout autoriser$/, '#bouton-je-veux']] as const) {
    await idees(page, COFFRET_20)
    await ouvrirJeVeux(page)
    await toutes(page, 'Tunnel').click()
    const bouton = page.locator('.rien').getByRole('button', { name: nom })
    await bouton.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator(vers)).toBeFocused()
  }
})

test('le bilan s’annonce dans une zone qui reste là', async ({ page }) => {
  await idees(page, CAISSE)
  await expect(bilan(page)).toHaveAttribute('role', 'status')
  await expect(bilan(page)).toHaveText('6 idées.')
  await bilan(page).evaluate((b) => b.setAttribute('data-la-meme', ''))
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator('.bilan[data-la-meme]')).toHaveText('6 idées.')
})

test('rien ne convient : seul ce qui change est dit, et pas de conseil sur un tunnel qu’on a', async ({ page }) => {
  await idees(page, { 'courbe-grande': 8, 'droite-longue': 3, tunnel: 1 })
  await ouvrirJeVeux(page)
  await toutes(page, 'Tunnel').click()
  await toutes(page, 'Droite longue').click()
  const avis = page.locator('.rien .avis')
  await expect(avis).toContainText(/Le plus proche que j’aie trouvé.: 2.droites longues au lieu de 3\./)
  await expect(avis).not.toContainText('Un tunnel se pose')
  await expect(avis).not.toContainText(/1.tunnel/)
  await expect(page.getByRole('button', { name: /^Chercher avec 2.droites longues$/ })).toBeVisible()
})

test('les rampes se demandent par deux', async ({ page }) => {
  await idees(page, CAISSE)
  await ouvrirJeVeux(page)
  await plus(page, 'Rampe de pont').click()
  await expect(page.getByLabel('Nombre voulu : Rampe de pont')).toHaveText('2')
  await page.getByRole('button', { name: 'En vouloir moins : Rampe de pont' }).click()
  await expect(page.getByLabel('Nombre voulu : Rampe de pont')).toHaveText('0')
})

const gardee = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.voulu as Record<string, number>)
async function ideesAvec(page: Page, state: Record<string, unknown>) {
  await arriver(page)
  await ecrireMemoire(page, state)
  await page.reload()
  await expect(page.locator('.idee').first()).toBeVisible()
}

test('la caisse ne permet plus toute la demande : l’écran le dit, et ce qui est parti ne revient pas seul', async ({ page }) => {
  await ideesAvec(page, { inventaire: { ...CAISSE, tunnel: 2, rampe: 0 }, voulu: { tunnel: 5, rampe: 2, 'droite-longue': 2 } })
  const avis = page.locator('.demande-ajustee')
  await expect(avis).toHaveText(/^J’ai ajusté «.Je veux….» à vos rails.: 2.tunnels au lieu de 5, sans rampe de pont\.$/)
  await expect(avis).toBeInViewport()
  await expect(page.locator('.demande-posee')).toContainText(/2.droites longues, 2.tunnels/)
  expect(await gardee(page)).toEqual({ tunnel: 2, 'droite-longue': 2 })
  // Un tunnel de plus dans la caisse : la demande reste celle qu'on lit, et l'avis a fait son temps.
  await page.getByRole('button', { name: 'Mes rails' }).click()
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Tunnel' }).click()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await toutesAnnoncent(page, /2.tunnels ✓/)
  await expect(page.locator('.demande-posee')).toContainText(/2.tunnels/)
  await expect(avis).toHaveCount(0)
})

test('changer la demande efface l’avis d’ajustement', async ({ page }) => {
  await ideesAvec(page, { inventaire: CAISSE, voulu: { tunnel: 9 } })
  await expect(page.locator('.demande-ajustee')).toBeVisible()
  await page.getByRole('button', { name: 'Tout autoriser' }).click()
  await expect(page.locator('.demande-ajustee')).toHaveCount(0)
})

for (const width of [320, 390]) {
  test(`${width} px : avec l’avis d’ajustement, deux appuis de suite sur « + » tombent sur « + »`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await ideesAvec(page, { inventaire: { ...CAISSE, tunnel: 2 }, voulu: { tunnel: 5 } })
    await expect(page.locator('.demande-ajustee')).toBeVisible()
    await ouvrirJeVeux(page)
    const bouton = plus(page, 'Grande courbe')
    await bouton.scrollIntoViewIfNeeded()
    const b = (await bouton.boundingBox())!
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    await expect(page.getByLabel('Nombre voulu : Grande courbe')).toHaveText('1')
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    await expect(page.getByLabel('Nombre voulu : Grande courbe')).toHaveText('2')
    // Le panneau refermé, l'avis a fait son temps.
    await page.getByRole('button', { name: 'Fermer « Je veux… »' }).click()
    await expect(page.locator('.demande-ajustee')).toHaveCount(0)
  })
}

test('texte à 200 % sur un petit téléphone : l’avis d’ajustement se lit au-dessus du menu', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await ideesAvec(page, { inventaire: { ...CAISSE, tunnel: 2 }, voulu: { tunnel: 5 } })
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await page.evaluate(() => window.scrollTo(0, 0))
  const avis = (await page.locator('.demande-ajustee').boundingBox())!
  const menu = (await page.getByRole('navigation').first().boundingBox())!
  expect(avis.y + avis.height).toBeLessThanOrEqual(menu.y)
})

test('caisse vidée : la demande s’en va en le disant, et un coffret ajouté ne la réveille pas', async ({ page }) => {
  await ideesAvec(page, { inventaire: {}, voulu: { tunnel: 1 } })
  await expect(page.locator('.demande-ajustee')).toContainText('La caisse est vide')
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee').first()).toBeVisible()
  await expect(page.locator('.demande-posee')).toHaveCount(0)
})

test('le titre d’un rayon nomme chaque sorte demandée, sans les additionner', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await idees(page, CAISSE)
  await ouvrirJeVeux(page)
  await plus(page, 'Droite longue').click()
  await plus(page, 'Droite longue').click()
  await plus(page, 'Droite courte').click()
  const droites = page.locator('.je-veux summary').filter({ hasText: 'Droites' })
  // Replié : ouvert, ses nombres sont juste dessous.
  await droites.click()
  await expect(droites).toHaveText(/^Droites.: 2.droites longues, 1.droite courte$/)
  await expect(page.locator('.je-veux summary').filter({ hasText: 'Courbes' })).toHaveText('Courbes')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('une mini-droite vient toujours avec l’autre sorte : le panneau la nomme', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await idees(page, { ...CAISSE, 'droite-54-trous': 2, 'droite-54-tenons': 2 })
  await ouvrirJeVeux(page)
  const ligne = (id: string) => page.locator(`.je-veux [data-sorte="${id}"] .nom`)
  await expect(ligne('droite-54-trous')).toContainText(/Se pose toujours avec.: mini-droite à deux boutons/)
  await expect(ligne('droite-54-tenons')).toContainText(/Se pose toujours avec.: mini-droite à deux creux/)
  await expect(ligne('droite-longue')).not.toContainText('Se pose')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})
