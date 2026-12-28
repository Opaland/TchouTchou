import { arriver, recharger, deuxAppuis } from './entree'
import { expect, test, type Page } from '@playwright/test'

// Ce que la variété des idées, « On l'a monté ! », l'atelier et « Ma pièce » donnent ensemble.

const COFFRET_50 = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 }
const G = { piece: 'courbe-grande', sens: 1 }
const L = { piece: 'droite-longue' }
/** Un salon de 2 m sur 1,80 m avec une table dans un coin. */
const SALON = { largeur: 2000, profondeur: 1800, meubles: [{ id: 'm1', genre: 'table', x: 1300, y: 1200, largeur: 700, profondeur: 600 }] }

async function semer(page: Page, state: Record<string, unknown>) {
  await arriver(page)
  await page.evaluate((s) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: s, version: 0 })), state)
  await recharger(page)
}

async function idees(page: Page) {
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
}

const memoire = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.dejaVus as string[])

test('« On l’a monté ! », une fois enfoncé, reste un bouton plein : il ne pâlit pas comme un bouton éteint', async ({ page }) => {
  await semer(page, { inventaire: COFFRET_50 })
  await idees(page)
  await page.locator('.idee .apercu').first().click()
  const bouton = page.locator('.bouton.monte')
  await bouton.click()
  await expect(bouton).toHaveAttribute('aria-disabled', 'true')
  await expect(bouton).toHaveCSS('opacity', '1')
  await expect(bouton).toHaveCSS('cursor', 'default')
  // Un bouton vraiment éteint, lui, reste pâle : dans l'atelier vide, il n'y a rien à retirer.
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  const eteint = page.getByRole('button', { name: 'Retirer la dernière pièce' })
  await expect(eteint).toHaveAttribute('aria-disabled', 'true')
  await expect(eteint).toHaveCSS('opacity', '0.45')
})

test('dans une pièce dessinée, une idée déjà montée garde son drapeau et se voit posée entre les meubles', async ({ page }) => {
  await semer(page, { inventaire: COFFRET_50, piece: SALON })
  await idees(page)
  // Le plus grand ouvre le lot, dans la pièce aussi.
  const rails = (await page.locator('.idee .mesures-idee').allTextContents()).map((t) => Number(/^(\d+)\srails sur 48/.exec(t)![1]))
  expect(rails[0]).toBe(Math.max(...rails))
  const carte = page.locator('.idee').nth(1)
  const forme = (await carte.getAttribute('data-signature'))!
  await carte.locator('.apercu').click()

  // La fiche réunit tout : le dessin dans la pièce, « On l'a monté ! » et l'entrée de l'atelier.
  await expect(page.getByRole('heading', { name: 'Dans votre pièce' })).toBeVisible()
  await expect(page.locator('.pose .plan-piece [data-voie]')).toBeVisible()
  await expect(page.locator('.pose .plan-piece [data-meuble]')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Modifier ce circuit' })).toBeVisible()
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()

  // De retour aux idées : la carte porte son drapeau, passe après celles qui restent à découvrir, et garde son plan de pièce.
  const montee = page.locator(`.idee[data-signature="${forme}"]`)
  await expect(montee.locator('.marque-monte')).toHaveText('Déjà monté')
  await expect(page.locator('.idee').last()).toHaveAttribute('data-signature', forme)
  await expect(montee.locator('.pose.compact .plan-piece [data-voie]')).toBeVisible()
  await expect(montee.locator('.mesures-idee')).toContainText(/\d+\s×\s\d+\scm une fois posé/)
  await expect(montee.getByRole('button', { name: /^Ne plus garder/ })).toHaveAttribute('aria-pressed', 'true')

  // Au lot suivant, ni lui ni les cinq autres ne reviennent, et tout tient encore dans la pièce.
  const vus = await page.locator('.idee').evaluateAll((l) => l.map((c) => c.getAttribute('data-signature')))
  await page.locator('.idee').first().evaluate((c) => c.setAttribute('data-ancien-lot', ''))
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator('.idee[data-ancien-lot]')).toHaveCount(0)
  await expect(page.locator('.idee')).toHaveCount(6)
  const suite = await page.locator('.idee').evaluateAll((l) => l.map((c) => c.getAttribute('data-signature')))
  expect(suite.filter((cle) => vus.includes(cle))).toEqual([])
  for (const plan of await page.locator('.idee .plan-piece').all()) await expect(plan).toHaveAttribute('data-rotation', /^\d+$/)
  expect(await memoire(page)).toHaveLength(12)
})

test('un meuble ajouté fait repartir la mémoire des idées ; le même meuble renommé, non', async ({ page }) => {
  await semer(page, { inventaire: COFFRET_50, piece: SALON })
  await idees(page)
  expect(await memoire(page)).toHaveLength(6)
  const lot = await page.locator('.idee').evaluateAll((l) => l.map((c) => c.getAttribute('data-signature')))
  // Ouvrir « Ma pièce » et en ressortir sans rien toucher : le lot reste, rien n'est oublié ni compté deux fois.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await page.locator('.idee').evaluateAll((l) => l.map((c) => c.getAttribute('data-signature')))).toEqual(lot)
  expect(await memoire(page)).toHaveLength(6)
  // Un meuble de plus : ce qui tenait ne tient peut-être plus, on repart de zéro.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('button', { name: 'Ajouter : Autre' }).click()
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await memoire(page)).toHaveLength(6)
  await expect(page.locator('.idee .plan-piece [data-meuble]').first()).toBeVisible()
  expect(await page.locator('.idee').first().locator('.plan-piece [data-meuble]').count()).toBe(2)
})

test('un circuit inventé dans l’atelier se fête comme les autres, et « Mes circuits » le range parmi les montés', async ({ page }) => {
  const rond = { circuit: { id: 'rond', nom: 'Rond', elements: Array(8).fill(G) }, ajoute: 1, monte: { dernier: Date.now(), fois: 2 } }
  const ovale = [G, G, G, G, L, G, G, G, G, L]
  await semer(page, { inventaire: COFFRET_50, favoris: [rond], atelier: true, brouillon: { elements: ovale, nom: 'Mon ovale' } })
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mon ovale' })).toBeVisible()
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByText('Les 2 circuits sont montés')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Tes préférés (1)' }).getByRole('heading')).toHaveText(['Rond'])
  await expect(page.getByRole('list', { name: 'Déjà montés (1)' }).getByRole('heading')).toHaveText(['Mon ovale'])
  // L'entrée de l'atelier reste en tête, au-dessus des piles.
  const inventer = (await page.locator('.entree-atelier').boundingBox())!
  const pile = (await page.getByRole('heading', { name: 'Tes préférés (1)' }).boundingBox())!
  expect(inventer.y + inventer.height).toBeLessThanOrEqual(pile.y)
})

const gardes = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.favoris as Array<{ circuit: { id: string; nom: string } }>).map((f) => `${f.circuit.id} ${f.circuit.nom}`))

test('une idée de même forme qu’un circuit inventé et nommé dit son nom : « Ne plus garder » ne le retire pas sous un autre nom', async ({ page }) => {
  const leo = { circuit: { id: 'atelier-abc', nom: 'Circuit de Léo', elements: Array(8).fill(G) }, ajoute: 1 }
  // Huit grandes courbes : la seule idée possible est le rond, celui que Léo a inventé.
  await semer(page, { inventaire: { 'courbe-grande': 8 }, favoris: [leo] })
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  const carte = page.locator('.idee')
  await expect(carte).toHaveCount(1)
  await expect(carte.getByRole('heading', { level: 2 })).toHaveText('Le petit tour')
  await expect(carte.locator('.deja-garde')).toHaveText(/^Déjà gardé\s: Circuit de Léo$/)
  const coeur = carte.locator('.coeur')
  await expect(coeur).toHaveAttribute('aria-pressed', 'true')
  await expect(coeur).toHaveAccessibleName('Ne plus garder le circuit Circuit de Léo')
  // Retiré en connaissance de cause, il se reprend sous son nom tant qu'on ne quitte pas les idées.
  await deuxAppuis(coeur)
  expect(await gardes(page)).toEqual([])
  await expect(coeur).toHaveAccessibleName('Garder le circuit Circuit de Léo')
  // Un second appui trop proche serait pris pour un double appui.
  await page.waitForTimeout(500)
  await coeur.click()
  expect(await gardes(page)).toEqual(['atelier-abc Circuit de Léo'])
  await expect(carte.locator('.deja-garde')).toBeVisible()
  // Une idée gardée telle quelle n'a rien de plus à dire.
  await semer(page, { inventaire: { 'courbe-grande': 8 }, favoris: [] })
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await page.getByRole('button', { name: 'Garder le circuit Le petit tour' }).click()
  await expect(page.getByRole('button', { name: 'Ne plus garder le circuit Le petit tour' })).toBeVisible()
  await expect(page.locator('.idee .deja-garde')).toHaveCount(0)
})

test('inventer un circuit de même forme qu’un circuit gardé ne fait pas un doublon : la fiche du circuit gardé s’ouvre et le dit', async ({ page }) => {
  const D = { piece: 'courbe-grande', sens: -1 }
  const tour = { circuit: { id: 'DDDDDDDD', nom: 'Le petit tour', elements: Array(8).fill(D) }, ajoute: 1, monte: { dernier: Date.now(), fois: 1 } }
  await semer(page, { inventaire: { 'courbe-grande': 8 }, favoris: [tour], atelier: true, brouillon: { elements: Array(8).fill(G), nom: 'Rond gauche' } })
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Vous aviez déjà gardé ce circuit' })).toBeVisible()
  expect(await gardes(page)).toEqual(['DDDDDDDD Le petit tour'])
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByText('Ton circuit est monté')).toBeVisible()
  await expect(page.locator('.idee')).toHaveCount(1)
  // L'atelier est vide, et l'idée jumelle porte bien son drapeau.
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee .marque-monte')).toHaveText('Déjà monté')
  // Rouverte plus tard, la fiche n'en parle plus.
  await page.locator('.idee .apercu').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
  await expect(page.getByText('Vous aviez déjà gardé ce circuit')).toHaveCount(0)
})

test('une sauvegarde qui garde deux circuits de même forme, dont un monté : l’idée jumelle dit « Déjà monté »', async ({ page }) => {
  const tour = { circuit: { id: 'DDDDDDDD', nom: 'Le petit tour', elements: Array(8).fill({ piece: 'courbe-grande', sens: -1 }) }, ajoute: 1 }
  const leo = { circuit: { id: 'atelier-abc', nom: 'Rond gauche', elements: Array(8).fill(G) }, ajoute: 2, monte: { dernier: Date.now(), fois: 1 } }
  await semer(page, { inventaire: { 'courbe-grande': 8 }, favoris: [tour, leo] })
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(1)
  await expect(page.locator('.idee .marque-monte')).toHaveText('Déjà monté')
})

test('dans une pièce dessinée, quand tout a été montré, l’écran parle de la pièce et le bouton devient « Revoir les idées »', async ({ page }) => {
  // Huit grandes courbes : un seul circuit possible. La pièce est assez grande pour lui.
  await semer(page, { inventaire: { 'courbe-grande': 8 }, piece: { largeur: 2000, profondeur: 1800, meubles: [] } })
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(1)
  await expect(page.locator('.idee .marque')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'D’autres idées' })).toBeVisible()
  await page.locator('.idee').evaluate((c) => c.setAttribute('data-ancien-lot', ''))
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator('.idee[data-ancien-lot]')).toHaveCount(0)
  await expect(page.locator('.idee .marque')).toHaveText('Déjà vu')
  const note = page.getByRole('status').filter({ hasText: 'Pas d’idée nouvelle' })
  await expect(note).toHaveText(/^Pas d’idée nouvelle pour l’instant dans cette pièce\s: ces circuits ont déjà été montrés\. Ajoutez des rails pour en voir d’autres\.$/)
  await expect(page.getByRole('button', { name: 'Revoir les idées' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'D’autres idées' })).toHaveCount(0)
  // Sans pièce, la même situation parle de la caisse.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('button', { name: 'Effacer la pièce' }).click()
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(1)
  await page.locator('.idee').evaluate((c) => c.setAttribute('data-ancien-lot', ''))
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator('.idee[data-ancien-lot]')).toHaveCount(0)
  await expect(note).toHaveText(/^Pas d’idée nouvelle pour l’instant avec cette caisse\s:/)
})

test('boîte pleine : l’atelier le dit, et le circuit inventé n’est pas perdu au rechargement', async ({ page }) => {
  // Deux cents circuits tous différents : un ovale de plus en plus long.
  const cote = (i: number) => [...Array((i % 20) + 1).fill(L), ...Array(Math.floor(i / 20)).fill({ piece: 'droite-courte' })]
  const favoris = Array.from({ length: 200 }, (_, i) => ({
    circuit: { id: `c${i}`, nom: `Circuit ${i}`, elements: [G, G, G, G, ...cote(i), G, G, G, G, ...cote(i)] },
    ajoute: i,
  }))
  await semer(page, { inventaire: COFFRET_50, favoris, atelier: true, brouillon: { elements: Array(8).fill(G), nom: 'Mon rond' } })
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  const avis = page.locator('.atelier .boite-pleine')
  await expect(avis).toContainText('La boîte est pleine')
  await expect(avis).toBeInViewport()
  // On est toujours dans l'atelier, le circuit toujours là, même après un rechargement.
  await expect(page.locator('.atelier .etat')).toContainText('La boucle est fermée !')
  await recharger(page)
  await expect(page.locator('.atelier .etat')).toContainText('La boucle est fermée !')
  const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state)
  expect(garde.favoris).toHaveLength(200)
  expect(garde.brouillon.elements).toHaveLength(8)
  expect(garde.brouillon.nom).toBe('Mon rond')
  // L'avis ne déborde pas du téléphone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

/** Les espaces ordinaires là où le français en veut une insécable, dans tout ce qui est écrit à l'écran. */
function espacesFautives(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const fautes: string[] = []
    const lecteur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = lecteur.nextNode(); n; n = lecteur.nextNode()) {
      // La phrase entière, même quand un nombre y est glissé à part.
      const texte = n.textContent?.trim() ? (n.parentElement?.textContent ?? '') : ''
      if (/ [!?:;»]|« |\d (cm|m|rails?|fois|pièces?|piliers?|meubles?)(?![\p{L}\d])|n° \d/u.test(texte) && !fautes.includes(texte)) fautes.push(texte)
    }
    return fautes
  })
}

test('les espaces du français tiennent aussi dans « Ma pièce », sur les idées posées dans la pièce et sur la fiche', async ({ page }) => {
  // Tous les écrans sont relevés avant de juger : une faute sur le premier ne cache pas les suivantes.
  const fautes: Record<string, string[]> = {}
  const relever = async (ecran: string) => {
    const trouvees = await espacesFautives(page)
    if (trouvees.length > 0) fautes[ecran] = trouvees
  }
  await semer(page, { inventaire: COFFRET_50 })
  await idees(page)
  await relever('Idées sans pièce')
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await relever('Ma pièce vide')
  await page.getByLabel('Largeur', { exact: true }).pressSequentially('120')
  await relever('Ma pièce, une seule mesure')
  await page.getByLabel('Longueur', { exact: true }).pressSequentially('150')
  await page.getByRole('button', { name: 'Ajouter : Autre' }).click()
  await expect(page.getByRole('heading', { name: 'Meubles posés' })).toBeVisible()
  await relever('Ma pièce dessinée, un meuble choisi')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee').first()).toBeVisible()
  await expect(page.locator('.idee .tourne').first()).toBeVisible()
  await relever('Idées dans la pièce')
  await page.locator('.idee').filter({ has: page.locator('.tourne') }).first().locator('.apercu').click()
  await expect(page.getByRole('heading', { name: 'Dans votre pièce' })).toBeVisible()
  await relever('Fiche dans la pièce')
  // Une pièce où rien ne tient, puis une pièce effacée : leurs messages aussi.
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByLabel('Largeur', { exact: true }).fill('')
  await page.getByLabel('Largeur', { exact: true }).pressSequentially('35')
  await page.getByLabel('Longueur', { exact: true }).fill('')
  await page.getByLabel('Longueur', { exact: true }).pressSequentially('35')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByText('Aucun circuit ne tient dans cette pièce')).toBeVisible()
  await relever('Rien ne tient')
  await page.getByRole('button', { name: 'Effacer la pièce' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  await relever('Pièce effacée')
  expect(fautes).toEqual({})
})
