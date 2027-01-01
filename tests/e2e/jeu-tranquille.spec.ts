import { expect, test, type Page } from '@playwright/test'
import { arriverAvec, jeNeLaTrouvePas, passerLePlateau } from './entree'
import { ouvrirReglages } from './porte'
import { caisses50 } from '../unit/caisses'

/** « Jeu tranquille » : chaque récompense se voit sans lui, disparaît avec lui, et revient quand on le coupe. */

const CLE = 'tchoutchou-jeu-tranquille-v1'
const G = { piece: 'courbe-grande', sens: 1 }
const L = { piece: 'droite-longue' }
const rond = Array(8).fill(G)
const ovale = [...Array(4).fill(G), L, ...Array(4).fill(G), L]
const long = [...Array(4).fill(G), L, L, ...Array(4).fill(G), L, L]
const HIER = Date.now() - 86_400_000
const FAVORIS = [
  { circuit: { id: 'a', nom: 'Le rond', elements: rond }, ajoute: 1, monte: { dernier: HIER, fois: 3 } },
  { circuit: { id: 'b', nom: 'L’ovale', elements: ovale }, ajoute: 2, monte: { dernier: HIER, fois: 1 } },
  { circuit: { id: 'c', nom: 'Le long', elements: long }, ajoute: 3 },
]
const ETAT = { favoris: FAVORIS, inventaire: caisses50(1), graine: 1, defisReussis: ['virages'] }

async function regler(page: Page, oui: boolean) {
  await page.evaluate(([cle, o]) => {
    if (o) localStorage.setItem(cle, 'oui')
    else localStorage.removeItem(cle)
  }, [CLE, oui] as const)
  await page.reload()
  // Rechargée sur une fiche, l'application y revient : on repart de sa liste.
  const retour = page.getByRole('button', { name: 'Retour aux circuits' })
  await page.locator('h1').first().waitFor()
  if ((await retour.count()) > 0) await retour.click()
}
const onglet = (page: Page, nom: string) => page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: nom }).click()
/** Aucun mot de récompense dans l’écran affiché. « L’étoile » est aussi le nom d’un circuit. */
const sansRecompense = (page: Page) => expect(page.locator('main')).not.toContainText(/défi|collection|(?<!L’)étoile|drapeau|monté|médaille/i)

test('la case se règle au toucher et au clavier dans Réglages, reste sur l’appareil, et s’éteint', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await ouvrirReglages(page)
  const reglage = page.getByRole('checkbox', { name: 'Jeu tranquille' })
  await expect(reglage).not.toBeChecked()
  await expect(reglage).toHaveAccessibleDescription(/Rien n’est effacé/)
  expect((await page.locator('label', { has: reglage }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await reglage.focus()
  await page.keyboard.press('Space')
  await expect(reglage).toBeChecked()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.reload()
  await ouvrirReglages(page)
  await expect(reglage).toBeChecked()
  await reglage.uncheck()
  expect(await page.evaluate((cle) => localStorage.getItem(cle), CLE)).toBeNull()
})

test('« Mes circuits » : ni compte, ni piles, ni drapeau, ni défis, ni collection ; tout revient', async ({ page }) => {
  await arriverAvec(page, ETAT)
  const recompenses = () => [
    page.locator('.bilan-montes'),
    page.getByRole('heading', { name: 'Tes préférés (1)' }),
    page.getByRole('heading', { name: 'À monter (1)' }),
    page.getByRole('heading', { name: 'Déjà montés (1)' }),
    page.getByText('Monté 3 fois, hier'),
    page.getByRole('button', { name: 'Des défis' }),
    page.getByRole('button', { name: 'Ma collection' }),
  ]
  for (const tranquille of [false, true, false]) {
    await regler(page, tranquille)
    await onglet(page, 'Mes circuits')
    await expect(page.locator('.idee')).toHaveCount(3)
    for (const r of recompenses()) await expect(r).toHaveCount(tranquille ? 0 : 1)
    if (tranquille) {
      await sansRecompense(page)
      await expect(page.getByRole('heading', { level: 2, name: 'Circuits gardés' })).toBeVisible()
      await expect(page.getByRole('button', { name: /Inventer/ })).toBeVisible()
    }
  }
  // Rien n'a été effacé en route.
  const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state)
  expect(garde.favoris.map((f: { monte?: { fois: number } }) => f.monte?.fois ?? 0)).toEqual([3, 1, 0])
  expect(garde.defisReussis).toEqual(['virages'])
})

test('sans circuit gardé, « Mes circuits » ne propose ni défis ni collection', async ({ page }) => {
  await arriverAvec(page, { inventaire: caisses50(1) })
  for (const tranquille of [false, true]) {
    await regler(page, tranquille)
    await onglet(page, 'Mes circuits')
    await expect(page.getByRole('button', { name: 'Des défis' })).toHaveCount(tranquille ? 0 : 1)
    await expect(page.getByRole('button', { name: 'Ma collection' })).toHaveCount(tranquille ? 0 : 1)
  }
})

for (const caisse of ['pleine', 'vide'])
  test(`« Idées », caisse ${caisse} : ni défis, ni « Déjà monté », ni « jamais montés »`, async ({ page }) => {
    await arriverAvec(page, { ...ETAT, ...(caisse === 'vide' ? { inventaire: {} } : {}) })
    for (const tranquille of [false, true]) {
      await regler(page, tranquille)
      await onglet(page, 'Idées')
      await expect(page.locator('.idee').first()).toBeVisible({ timeout: 30_000 })
      await expect(page.getByRole('button', { name: 'Des défis' })).toHaveCount(tranquille ? 0 : 1)
      if (caisse === 'pleine') {
        await page.getByRole('button', { name: 'Je veux…', exact: true }).click()
        await expect(page.getByRole('checkbox', { name: 'Seulement des circuits jamais montés' })).toHaveCount(tranquille ? 0 : 1)
      }
      if (tranquille) await sansRecompense(page)
    }
  })

test('une idée déjà montée ne porte plus son drapeau', async ({ page }) => {
  await arriverAvec(page, ETAT)
  await onglet(page, 'Idées')
  const carte = page.locator('.idee').first()
  await expect(carte).toBeVisible({ timeout: 30_000 })
  await carte.getByRole('button', { name: /^Ouvrir le circuit/ }).click()
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  // Rechargée sans le réglage, la même liste le porte encore : ce n'est pas le rechargement qui l'enlève.
  for (const tranquille of [false, true, false]) {
    await regler(page, tranquille)
    await onglet(page, 'Idées')
    await expect(page.locator('.idee').first()).toBeVisible({ timeout: 30_000 })
    if (tranquille) await expect(page.locator('.marque-monte')).toHaveCount(0)
    else await expect(page.locator('.idee .marque-monte').first()).toHaveText('Déjà monté')
  }
})

test('la fiche : ni drapeau, ni « On l’a monté ! », ni retrait ; monter, piloter et décorer restent', async ({ page }) => {
  await arriverAvec(page, ETAT)
  for (const tranquille of [false, true]) {
    await regler(page, tranquille)
    await onglet(page, 'Mes circuits')
    await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
    await expect(page.locator('.marque-monte')).toHaveCount(tranquille ? 0 : 1)
    await expect(page.getByRole('button', { name: 'Monté encore une fois' })).toHaveCount(tranquille ? 0 : 1)
    await expect(page.getByRole('button', { name: /Enlever le drapeau/ })).toHaveCount(tranquille ? 0 : 1)
    if (!tranquille) continue
    await sansRecompense(page)
    for (const nom of ['Monter ce circuit', 'Piloter dans le jeu', 'Décorer']) await expect(page.getByRole('button', { name: nom })).toBeVisible()
  }
})

for (const manque of [false, true])
  test(`au bout du guide${manque ? ', une pièce manquante' : ''} : pas de fête, le train roule et la sortie est le gros bouton`, async ({ page }) => {
    await arriverAvec(page, ETAT)
    for (const tranquille of [false, true]) {
      await regler(page, tranquille)
      await onglet(page, 'Mes circuits')
      await page.getByRole('button', { name: 'Ouvrir le circuit Le long' }).click()
      await page.getByRole('button', { name: 'Monter ce circuit' }).click()
      await passerLePlateau(page)
      for (let i = 0; i < long.length; i++) {
        if (i === 0 && manque) await jeNeLaTrouvePas(page)
        else await page.getByRole('button', { name: 'Pièce posée' }).click()
        await page.waitForTimeout(500)
      }
      await expect(page.getByRole('heading', { name: /^Circuit terminé/ })).toBeVisible()
      await expect(page.getByRole('button', { name: 'On l’a monté !' })).toHaveCount(tranquille ? 0 : 1)
      const sortie = page.getByRole('button', { name: 'Retour au circuit' })
      if (!tranquille) {
        if (manque) await expect(page.getByText('Le drapeau est là pour le dire.')).toBeVisible()
        await page.waitForTimeout(1100)
        await sortie.click()
        continue
      }
      await sansRecompense(page)
      await expect(sortie).toHaveClass(/principal/)
      await page.waitForTimeout(1100)
      await sortie.click()
      await expect(page.getByRole('heading', { level: 1, name: 'Le long' })).toBeVisible()
    }
  })

test('allumé pendant un défi ou la collection (autre onglet), l’écran se referme, et l’essai revient ensuite', async ({ page, context }) => {
  await arriverAvec(page, ETAT)
  await onglet(page, 'Mes circuits')
  const autre = await context.newPage()
  await autre.goto('/')
  const regleAilleurs = (oui: boolean) => autre.evaluate(([cle, o]) => (o ? localStorage.setItem(cle, 'oui') : localStorage.removeItem(cle)), [CLE, oui] as const)
  await page.bringToFront()
  await page.getByRole('button', { name: 'Ma collection' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ma collection' })).toBeVisible()
  await regleAilleurs(true)
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await regleAilleurs(false)
  await page.getByRole('button', { name: 'Des défis' }).click()
  await page.locator('.relever').first().click()
  await page.locator('.palette .geste').first().click()
  await expect(page.getByRole('heading', { level: 1, name: /^Défi :/ })).toBeVisible()
  await regleAilleurs(true)
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await sansRecompense(page)
  await regleAilleurs(false)
  await page.getByRole('button', { name: 'Des défis' }).click()
  await page.locator('.relever').first().click()
  await expect(page.locator('.avis.etat')).toContainText('1 pièce posée')
})

test('rechargé sur « Ma collection », l’écran ne revient pas une fois le réglage allumé', async ({ page }) => {
  await arriverAvec(page, ETAT)
  await onglet(page, 'Mes circuits')
  await page.getByRole('button', { name: 'Ma collection' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ma collection' })).toBeVisible()
  await regler(page, true)
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await sansRecompense(page)
})

test('la copie de secours l’emporte : reprise, elle l’allume, et l’annuler l’éteint', async ({ page }) => {
  await page.goto('/')
  await ouvrirReglages(page)
  const reglage = page.getByRole('checkbox', { name: 'Jeu tranquille' })
  await reglage.check()
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enregistrer une copie' }).click()])
  const chemin = await fichier.path()
  await reglage.uncheck()
  await page.getByLabel('Fichier de copie').setInputFiles(chemin)
  await expect(page.getByRole('group', { name: 'Reprendre cette copie ?' })).toContainText('Elle allumera aussi « Jeu tranquille ».')
  await page.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await expect(reglage).toBeChecked()
  await page.getByRole('button', { name: 'Annuler ce remplacement' }).click()
  await expect(reglage).not.toBeChecked()
})
