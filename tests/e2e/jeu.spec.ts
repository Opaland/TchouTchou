import { expect, test, type Page } from '@playwright/test'
import { ecrireMemoire } from './memoire'

type Points = Array<{ x: number; y: number }>
interface Scrutee {
  emprise: { gauche: number; droite: number; haut: number; bas: number }
  part: number
  train: Points
  autour: Points
  voie: Points
  sol: Points
}

interface Etat {
  images: number
  vue: string
  ambiance: string
  voile: number
  livres: number
  gagnee: boolean
  aiguilles: Record<string, number>
  aiguillages: Record<string, { x: number; y: number }>
  trains: Record<string, { x: number; y: number }>
  rames: Array<{ id: string; vitesse: number; cran: number; chemin: string[] }>
}

const toile = (page: Page) => page.getByRole('img', { name: 'La table de rails en trois dimensions' })
const etat = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Etat>
const devant = (page: Page, gare: string) => toile(page).evaluate((c, g) => (c as unknown as { devant: () => Record<string, number | null> }).devant()[g], gare)

async function ouvrirLeJeu(page: Page, etoiles?: Record<string, number>) {
  await page.goto('/')
  // Jeu resté ouvert : l'application recule l'historique au démarrage, et ce recul couperait le rechargement (issue 962).
  await page.waitForFunction(() => !(history.state as { tchou?: number } | null)?.tchou)
  if (etoiles) {
    await page.evaluate((e) => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(e)), etoiles)
    await page.reload()
  }
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
}

/** Roule vite jusqu'à l'approche de la gare, puis demande l'arrêt : le train vient se ranger tout seul. */
async function arreterA(page: Page, gare: string) {
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect.poll(async () => {
    const d = await devant(page, gare)
    return d !== null && d !== undefined && d > 120 && d < 420
  }, { timeout: 40_000, intervals: [50] }).toBe(true)
  await page.getByRole('button', { name: 'Arrêt' }).click()
  await expect.poll(async () => (await etat(page)).rames[0]!.vitesse, { timeout: 30_000 }).toBe(0)
}

test('le premier niveau se joue jusqu’à la victoire et ouvre le suivant', async ({ page }) => {
  test.setTimeout(150_000)
  await ouvrirLeJeu(page)
  await expect(page.getByRole('button', { name: /^Niveau 2, .*fermé/ })).toBeDisabled()
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await arreterA(page, 'ville')
  await arreterA(page, 'plage')
  const fini = page.getByRole('dialog', { name: 'Bravo !' })
  await expect(fini).toBeVisible()
  await expect(page.getByTestId('livres')).toHaveText('2/2')
  // Chaque étoile dit à quoi elle tient, avec le temps demandé.
  const lignes = fini.getByRole('listitem')
  await expect(lignes).toHaveText([/Mission réussie/, /Aucun «\sBoum\s!\s»/, /\d+\ss\s: (dans les|il fallait) 45\ss/])
  // Téléphone couché, puis texte à 200 % : la carte garde ses boutons à l'écran et rien n'en sort sur les côtés.
  const taille = page.viewportSize()!
  await page.setViewportSize({ width: 667, height: 375 })
  for (const nom of ['Niveau suivant', 'Rejouer', 'Retour']) await expect(fini.getByRole('button', { name: nom })).toBeInViewport({ ratio: 1 })
  await page.setViewportSize({ width: 320, height: 568 })
  const gros = await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await expect.poll(() => page.locator('.jeu-bravo').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  // Et rien n'est à faire défiler (issue 721).
  await expect.poll(() => page.locator('.jeu-bravo').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0)
  // Les boutons restent sous le doigt, sans avoir à découvrir que la carte défile (issue 750).
  for (const nom of ['Niveau suivant', 'Rejouer', 'Retour']) await expect(fini.getByRole('button', { name: nom })).toBeInViewport({ ratio: 1 })
  await expect(fini.getByRole('heading', { name: 'Bravo !' })).toBeInViewport({ ratio: 1 })
  // Arrivé en bas, la dernière ligne du bilan n'est pas cachée derrière eux.
  await page.locator('.jeu-bravo').evaluate((e) => e.scrollTo(0, e.scrollHeight))
  const basDuBilan = (await lignes.last().boundingBox())!
  expect(basDuBilan.y + basDuBilan.height).toBeLessThanOrEqual((await fini.getByRole('button', { name: 'Niveau suivant' }).boundingBox())!.y)
  await gros.evaluate((e) => (e as Element).remove())
  await page.setViewportSize(taille)
  await fini.getByRole('button', { name: 'Niveau suivant' }).click()
  await expect(page.getByRole('heading', { name: '2. Trois gares' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByRole('button', { name: /^Niveau 2, Trois gares, 0 étoiles/ })).toBeEnabled()
})

test('un aiguillage se bascule au doigt sur la table, au clavier et avec son bouton', async ({ page }) => {
  await ouvrirLeJeu(page, { depart: 1, 'trois-gares': 1, colline: 1 })
  await page.getByRole('button', { name: /^Niveau 4,/ }).click()
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(2)
  const point = (await etat(page)).aiguillages['p:avant']!
  const cadre = (await toile(page).boundingBox())!
  await page.mouse.click(cadre.x + point.x, cadre.y + point.y)
  await expect.poll(async () => (await etat(page)).aiguilles['p:avant']).toBe(1)
  await page.keyboard.press('1')
  await expect.poll(async () => (await etat(page)).aiguilles['p:avant']).toBe(0)
  await page.getByRole('button', { name: /^Aiguillage 1 :/ }).click()
  await expect.poll(async () => (await etat(page)).aiguilles['p:avant']).toBe(1)
})

test('trois vues, et les deux trains se choisissent', async ({ page }) => {
  await ouvrirLeJeu(page, { depart: 1, 'trois-gares': 1, colline: 1, aiguillage: 1, 'wagon-oublie': 1, 'deux-boucles': 1, 'train-lent': 1, croisement: 1 })
  await page.getByRole('button', { name: /^Niveau 9,/ }).click()
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(2)
  // Rien n'a roulé : les trains marquent où la table est cadrée.
  const depart = (await etat(page)).trains
  expect(Object.keys(depart).length).toBeGreaterThan(1)
  for (const [nom, vue] of [['Vue d’en haut', 'suivre'], ['Suivre le train', 'cabine'], ['Dans la cabine', 'table']] as const) {
    await page.getByRole('button', { name: `Changer de vue (${nom})` }).click()
    await expect.poll(async () => (await etat(page)).vue).toBe(vue)
  }
  // De retour d'en haut, la table est cadrée comme à l'ouverture.
  await expect.poll(async () => {
    const la = (await etat(page)).trains
    return Math.max(0, ...Object.entries(depart).map(([id, p]) => Math.hypot(la[id]!.x - p.x, la[id]!.y - p.y)))
  }).toBeLessThan(3)
  await page.getByRole('button', { name: 'Train bleu' }).click()
  await page.getByRole('button', { name: 'Doucement' }).click()
  await expect.poll(async () => (await etat(page)).rames.find((r) => r.id === 'bleu')!.vitesse).toBeGreaterThan(20)
  expect((await etat(page)).rames.find((r) => r.id === 'rouge')!.vitesse).toBe(0)
})

test('on pilote le circuit d’une fiche, et « retour » ramène à la fiche', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Voir le train rouler/ }).first().click()
  const nom = await page.locator('h1').innerText()
  await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
  await expect(toile(page)).toBeVisible()
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect.poll(async () => (await etat(page)).rames[0]!.vitesse).toBeGreaterThan(50)
  await page.getByRole('button', { name: 'Un train qui roule tout seul' }).click()
  await expect.poll(async () => (await etat(page)).rames.length).toBe(2)
  await page.goBack()
  await expect(page.locator('h1')).toHaveText(nom)
})

test('les commandes du jeu tiennent à l’écran d’un petit téléphone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page, { depart: 1, 'trois-gares': 1, colline: 1, aiguillage: 1, 'wagon-oublie': 1, 'deux-boucles': 1, 'train-lent': 1, croisement: 1, 'deux-trains': 1 })
  await page.getByRole('button', { name: /^Niveau 10,/ }).click()
  for (const nom of ['Arrêt', 'Doucement', 'Vite', 'Changer de sens', 'Klaxon']) await expect(page.getByRole('button', { name: nom, exact: true })).toBeInViewport({ ratio: 1 })
  // Il reste de quoi voir la table.
  expect((await toile(page).boundingBox())!.height).toBeGreaterThan(200)
})

test('au retour du jeu, le menu ne recouvre pas le bas de l’écran', async ({ page }) => {
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: 'Retour' }).click()
  const menu = page.getByRole('navigation', { name: 'Menu principal' })
  await expect(menu).toBeVisible()
  const haut = (await menu.boundingBox())!.height
  await expect.poll(() => page.locator('main').evaluate((m) => parseFloat(getComputedStyle(m).paddingBottom))).toBeGreaterThanOrEqual(haut)
})

const TOUS = { depart: 1, 'trois-gares': 1, colline: 1, aiguillage: 1, 'wagon-oublie': 1, 'deux-boucles': 1, 'train-lent': 1, croisement: 1, 'deux-trains': 1 }

test('téléphone couché : toutes les commandes du dernier niveau s’atteignent', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 })
  await ouvrirLeJeu(page, TOUS)
  await page.getByRole('button', { name: /^Niveau 10,/ }).click()
  const boutons = page.locator('.jeu-bas button')
  for (const bouton of await boutons.all()) {
    await bouton.scrollIntoViewIfNeeded()
    await expect(bouton).toBeInViewport({ ratio: 0.95 })
  }
})

test('texte à 200 % : la table reste visible et rien ne sort sur les côtés', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page, TOUS)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await page.getByRole('button', { name: /^Niveau 10,/ }).click()
  expect((await toile(page).boundingBox())!.height).toBeGreaterThan(150)
  const titre = (await page.getByRole('heading', { level: 1 }).boundingBox())!
  expect(titre.width).toBeGreaterThan(100)
  for (const bouton of await page.locator('.jeu-bas button').all()) {
    const b = (await bouton.boundingBox())!
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(321)
  }
})

for (const taille of ['100%', '200%']) {
  test(`le menu du bas, cinq wagons à 320 px (texte à ${taille}) : une seule rangée, et chacun s’atteint`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('/')
    await page.addStyleTag({ content: `html { font-size: ${taille} !important }` })
    const wagons = page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button')
    await expect(wagons).toHaveCount(5)
    const hauts: number[] = []
    for (const wagon of await wagons.all()) {
      await wagon.focus()
      await expect(wagon).toBeInViewport({ ratio: 0.95 })
      hauts.push((await wagon.boundingBox())!.y)
    }
    // Le wagon allumé se hausse un peu ; une seconde rangée serait bien plus bas.
    expect(Math.max(...hauts) - Math.min(...hauts)).toBeLessThan(30)
  })
}

const conduite = (page: Page) => page.getByRole('group', { name: 'Conduire le train' }).getByRole('button')

for (const [largeur, hauteur] of [[375, 667], [390, 664], [1024, 600], [568, 320], [667, 375]] as const) {
  test(`à ${largeur} × ${hauteur}, les cinq commandes sont à l’écran dès l’ouverture`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrirLeJeu(page, TOUS)
    await page.getByRole('button', { name: /^Niveau 10,/ }).click()
    await expect(conduite(page)).toHaveCount(5)
    for (const bouton of await conduite(page).all()) await expect(bouton).toBeInViewport({ ratio: 1 })
  })
}

test('police du navigateur à 32 px : les commandes ne se chevauchent pas', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const client = await page.context().newCDPSession(page)
  await client.send('Page.enable')
  await client.send('Page.setFontSizes', { fontSizes: { standard: 32 } })
  await ouvrirLeJeu(page, TOUS)
  await page.getByRole('button', { name: /^Niveau 10,/ }).click()
  await expect(conduite(page)).toHaveCount(5)
  const coupes = await conduite(page).evaluateAll((bs) => bs.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent))
  expect(coupes).toEqual([])
})

test('« Bravo » s’affiche dans l’écran, même si la page avait défilé', async ({ page }) => {
  test.setTimeout(150_000)
  await page.setViewportSize({ width: 375, height: 667 })
  await ouvrirLeJeu(page)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await arreterA(page, 'ville')
  await expect.poll(async () => (await etat(page)).rames[0]!.vitesse).toBe(0)
  await page.waitForTimeout(500)
  await arreterA(page, 'plage')
  const fini = page.getByRole('dialog', { name: 'Bravo !' })
  await expect(fini.getByRole('heading', { name: 'Bravo !' })).toBeInViewport({ ratio: 1 })
})

test('un aiguillage par pastille : au niveau 10, chacune bascule le sien', async ({ page }) => {
  await ouvrirLeJeu(page, TOUS)
  await page.getByRole('button', { name: /^Niveau 10,/ }).click()
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(2)
  const pastilles = Object.values((await etat(page)).aiguillages)
  for (const [i, a] of pastilles.entries()) for (const b of pastilles.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(20)
})

test('sans lire : au premier niveau, le bouton à toucher clignote', async ({ page }) => {
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await expect(page.getByRole('button', { name: 'Doucement' })).toHaveClass(/appel/)
  await page.getByRole('button', { name: 'Doucement' }).click()
  await expect(page.getByRole('button', { name: 'Arrêt' })).toHaveClass(/appel/, { timeout: 30_000 })
})

test('arrêté loin d’une gare, le jeu le dit', async ({ page }) => {
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await page.getByRole('button', { name: 'Doucement' }).click()
  // Loin des deux gares : ni l'une juste devant (le train s'y rangerait), ni sous le train.
  // Une fois la ville passée d'un bon bout : juste derrière, elle serait encore sous le train.
  await expect.poll(async () => {
    const plage = await devant(page, 'plage')
    return plage != null && plage > 650 && plage < 850
  }, { timeout: 40_000, intervals: [50] }).toBe(true)
  await page.getByRole('button', { name: 'Arrêt' }).click()
  await expect(page.getByRole('status')).toContainText('Pas de gare ici', { timeout: 20_000 })
})

test('un seul appui sur « Recommencer » n’efface pas la partie', async ({ page }) => {
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await page.getByRole('button', { name: 'Doucement' }).click()
  await page.getByRole('button', { name: 'Recommencer' }).click()
  await expect(page.getByRole('button', { name: 'Doucement' })).toHaveAttribute('aria-pressed', 'true')
  // La demande de confirmation retombe au bout de 3 s. Une machine chargée peut mettre plus entre deux
  // appuis de Playwright : les deux partent donc de la page, à 100 ms d’écart.
  await page.getByRole('button', { name: 'Recommencer' }).evaluate(async (bouton: HTMLButtonElement) => {
    bouton.click()
    await new Promise((fini) => setTimeout(fini, 100))
    bouton.click()
  })
  await expect(page.getByRole('button', { name: 'Doucement' })).toHaveAttribute('aria-pressed', 'false')
})

test('au clavier, chaque écran du jeu commence à son titre', async ({ page }) => {
  await ouvrirLeJeu(page)
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeFocused()
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await expect(page.getByRole('heading', { name: '1. Premier départ' })).toBeFocused()
})

for (const [largeur, hauteur, taille] of [[390, 844, '100%'], [320, 568, '100%'], [667, 375, '100%'], [320, 568, '200%']] as const) {
  test(`à ${largeur} × ${hauteur} (texte à ${taille}), les boutons ronds font au moins 60 px et restent à l'écran`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('/')
    // Avec un circuit à soi, il y a un bouton rond de plus : le train qui roule tout seul.
    await page.getByRole('button', { name: /^Voir le train rouler/ }).first().click()
    await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
    await page.addStyleTag({ content: `html { font-size: ${taille} !important }` })
    const ronds = page.locator('.jeu-rond')
    await expect(ronds).toHaveCount(6)
    for (const rond of await ronds.all()) {
      const b = (await rond.boundingBox())!
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(60)
      expect(b.x).toBeGreaterThanOrEqual(0)
      expect(b.x + b.width).toBeLessThanOrEqual(largeur + 1)
    }
  })
}
test('jeu libre : un circuit gardé qui se recoupe ne se joue pas, et le menu le dit sous les yeux', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto('/')
  // Un huit gardé sans pont : il se ferme, mais sa fiche dit qu'il ne se monte pas tel quel.
  const boucle = (sens: number) => Array.from({ length: 6 }, () => ({ piece: 'courbe-grande', sens }))
  const droites = [{ piece: 'droite-longue' }, { piece: 'droite-longue' }]
  const circuit = { id: 'huit', nom: 'Huit sans pont', elements: [...droites, ...boucle(1), ...droites, ...boucle(-1)] }
  await ecrireMemoire(page, { favoris: [{ circuit, ajoute: 1 }] })
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await page.getByRole('button', { name: 'Huit sans pont' }).click()
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('alert')).toHaveText('Deux rails se croisent sans pont.')
  await expect(toile(page)).toBeHidden()
})

test('de près, en suivant le train et dans la cabine, ni panneau ni pastille ne couvre la scène', async ({ page }) => {
  test.setTimeout(150_000)
  await ouvrirLeJeu(page, { depart: 1, 'trois-gares': 1, colline: 1 })
  await page.getByRole('button', { name: /^Niveau 4,/ }).click()
  await page.getByRole('button', { name: 'Changer de vue (Vue d’en haut)' }).click()
  await page.getByRole('button', { name: 'Vite' }).click()
  // Un tour entier passe devant les deux gares et les deux aiguillages : on relève le plus gros repère vu.
  const plusGros = () => toile(page).evaluate((c) => new Promise<number>((fini) => {
    const sonde = (c as unknown as { sonde: () => { reperes: Array<{ part: number }> } }).sonde
    let max = 0
    const debut = performance.now()
    const voir = () => {
      for (const r of sonde().reperes) max = Math.max(max, r.part)
      if (performance.now() - debut > 20_000) fini(max)
      else setTimeout(voir, 100)
    }
    setTimeout(voir, 1500)
  }))
  for (const nom of ['Suivre le train', 'Dans la cabine']) {
    const max = await plusGros()
    expect(max).toBeGreaterThan(0.04)
    expect(max).toBeLessThan(0.11)
    await page.getByRole('button', { name: `Changer de vue (${nom})` }).click()
  }
})

test('le temps qu’il fait se choisit sur la table, et se retient', async ({ page }) => {
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await page.getByRole('button', { name: 'Changer le temps (Beau temps)' }).click()
  await expect.poll(async () => (await etat(page)).ambiance).toBe('soir')
  await page.keyboard.press('m')
  await expect.poll(async () => (await etat(page)).ambiance).toBe('nuit')
  // La scène repeint encore après le changement.
  const images = (await etat(page)).images
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(images + 2)
  await page.getByRole('button', { name: 'Retour' }).click()
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await expect.poll(async () => (await etat(page)).ambiance).toBe('nuit')
})

test('les dix niveaux s’ouvrent et se regardent depuis la cabine, sans erreur', async ({ page }) => {
  test.setTimeout(300_000)
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('Service Worker') && erreurs.push(m.text()))
  await ouvrirLeJeu(page, TOUS)
  for (let n = 1; n <= 10; n++) {
    await page.getByRole('button', { name: new RegExp(`^Niveau ${n},`) }).click()
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(1)
    await page.keyboard.press('c')
    await page.keyboard.press('c')
    await expect.poll(async () => (await etat(page)).vue).toBe('cabine')
    const images = (await etat(page)).images
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(images + 2)
    await page.getByRole('button', { name: 'Retour' }).click()
  }
  expect(erreurs).toEqual([])
})

test('avec « moins d’animations », sous la neige et train arrêté, rien ne bouge', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ouvrirLeJeu(page)
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-ambiance', 'neige'))
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(4)
  // Une capture d'écran : ce qui est peint en 3D ne se relit pas dans le canevas.
  const avant = await toile(page).screenshot()
  const images = (await etat(page)).images
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(images + 6)
  expect((await toile(page).screenshot()).equals(avant)).toBe(true)
})

// Debout, la table est haute et la caméra loin : la brume d'un jour de brouillard effaçait rails et train.
test('par temps de brouillard, la table se lit encore, debout sur un téléphone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await ouvrirLeJeu(page, { depart: 1, 'trois-gares': 1, colline: 1 })
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-ambiance', 'brouillard'))
  await page.getByRole('button', { name: /^Niveau 4,/ }).click()
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(2)
  // La part de ce qu'on regarde qui traverse la brume : il en reste, mais on voit les trois quarts.
  const { voile } = await etat(page)
  expect(voile).toBeGreaterThan(0.7)
  expect(voile).toBeLessThan(0.9)
})

// Le bouton du temps, quatrième de la rangée, la renvoyait sous les gares : la table y perdait une rangée.
test('téléphone couché : le bouton du temps ne prend pas de hauteur à la table', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 })
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  expect((await toile(page).boundingBox())!.height).toBeGreaterThan(205)
})

test('petit téléphone : le joueur et son score ne rognent pas la table', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await expect(page.getByRole('img', { name: /^Joueur :/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /^Score :/ })).toBeVisible()
  // 227 px quand l'animal et les étoiles, sur une ligne, faisaient passer la mission à la ligne (issue 751).
  expect((await toile(page).boundingBox())!.height).toBeGreaterThanOrEqual(255)
})

// Les hauteurs de la table en 1.4.0, avant le bouton du temps : il ne doit rien lui prendre.
for (const [largeur, hauteur, niveau, table] of [[390, 844, 1, 490], [375, 667, 4, 247], [412, 915, 10, 396], [360, 740, 9, 162]] as const) {
  test(`à ${largeur} × ${hauteur}, niveau ${niveau}, le bouton du temps ne prend pas de hauteur à la table`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrirLeJeu(page, TOUS)
    await page.getByRole('button', { name: new RegExp(`^Niveau ${niveau},`) }).click()
    expect((await toile(page).boundingBox())!.height).toBeGreaterThanOrEqual(table - 1)
  })
}

test('à 320 × 568 en jeu libre, les cinq boutons ne prennent pas de hauteur à la table', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await page.getByRole('button', { name: /^Voir le train rouler/ }).first().click()
  await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
  expect((await toile(page).boundingBox())!.height).toBeGreaterThanOrEqual(261)
})

test('sans carte graphique, la table du dernier niveau reste légère à dessiner', async ({ page }) => {
  // Chaque sommet est calculé par le processeur : à 400 000 triangles la page ne répondait plus aux appuis.
  await ouvrirLeJeu(page, TOUS)
  // Figé, pour que le test dise la même chose sur une machine avec carte graphique.
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-qualite', 'econome'))
  await page.getByRole('button', { name: /^Niveau 9,/ }).click()
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(2)
  const { triangles } = (await etat(page)) as Etat & { triangles: number }
  expect(triangles).toBeLessThan(220_000)
})

test('quand chaque image coûte cher, la page reste libre entre deux', async ({ page }) => {
  // La table la plus chargée, en grand : sans carte graphique, une image prend bien plus qu'un battement d'écran.
  await ouvrirLeJeu(page, TOUS)
  await page.getByRole('button', { name: /^Niveau 10,/ }).click()
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(5)
  const battements = await page.evaluate(
    () =>
      new Promise<number[]>((fini) => {
        const ecarts: number[] = []
        let avant = performance.now()
        const debut = avant
        const battre = (t: number) => {
          ecarts.push(t - avant)
          avant = t
          if (t - debut < 4000) requestAnimationFrame(battre)
          else fini(ecarts)
        }
        requestAnimationFrame(battre)
      }),
  )
  // Plus d'un battement sur deux arrive à l'heure.
  expect(battements.sort((a, b) => a - b)[Math.floor(battements.length / 2)]).toBeLessThan(60)
})

const scruter = (page: Page) => toile(page).evaluate((c) => (c as unknown as { scruter: () => Scrutee }).scruter())
const dessinee = (page: Page, images = 8) => expect.poll(async () => (await etat(page)).images, { timeout: 30_000 }).toBeGreaterThan(images)

/** Les contrastes (au sens des règles d'accessibilité) lus sur une capture : la voie et le train contre le sol. */
async function contrastes(page: Page) {
  const s = await scruter(page)
  const capture = (await toile(page).screenshot()).toString('base64')
  return page.evaluate(
    async ([png, s]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const feuille = document.createElement('canvas')
      feuille.width = image.width
      feuille.height = image.height
      const trait = feuille.getContext('2d')!
      trait.drawImage(image, 0, 0)
      const k = image.width / document.querySelector('.jeu-toile')!.clientWidth
      const clartes = (points: Array<{ x: number; y: number }>) =>
        points
          .filter((p) => p.x >= 0 && p.y >= 0 && p.x * k < image.width && p.y * k < image.height)
          .map((p) => {
            const [r, v, b] = [...trait.getImageData(p.x * k, p.y * k, 1, 1).data].map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4))
            return 0.2126 * r! + 0.7152 * v! + 0.0722 * b!
          })
          .sort((a, b) => a - b)
      const milieu = (l: number[]) => l[l.length >> 1]!
      const contraste = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const fond = milieu(clartes(s.autour))
      const train = clartes(s.train).map((l) => contraste(l, fond)).sort((a, b) => a - b)
      // Pour le train, son quart le plus lisible : ses roues et son toit restent sombres, et c'est voulu.
      return { voie: contraste(milieu(clartes(s.voie)), milieu(clartes(s.sol))), train: train[Math.floor(train.length * 0.75)]! }
    },
    [capture, s] as const,
  )
}

for (const temps of ['soir', 'nuit', 'pluie']) {
  test(`sur un téléphone, par temps « ${temps} », les rails et le train se détachent du sol`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.evaluate((t) => localStorage.setItem('tchoutchou-jeu-ambiance', t), temps)
    await ouvrirLeJeu(page, TOUS)
    await page.getByRole('button', { name: /^Niveau 4,/ }).click()
    await dessinee(page)
    await expect.poll(async () => (await contrastes(page)).voie).toBeGreaterThan(1.35)
    expect((await contrastes(page)).train).toBeGreaterThan(1.5)
  })
}

test('dans la cabine, sur un téléphone, sa locomotive ne bouche pas la vue', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await ouvrirLeJeu(page, TOUS)
  await page.getByRole('button', { name: /^Niveau 4,/ }).click()
  await page.getByRole('button', { name: /^Changer de vue/ }).click()
  await page.getByRole('button', { name: /^Changer de vue/ }).click()
  await expect.poll(async () => (await etat(page)).vue).toBe('cabine')
  await dessinee(page)
  // Elle reste visible : on est à bord. La caméra y vient à l'image suivante.
  await expect.poll(async () => (await scruter(page)).part).toBeGreaterThan(0.1)
  expect((await scruter(page)).part).toBeLessThan(0.34)
})

for (const [largeur, hauteur, niveau] of [[1280, 800, 4], [1280, 800, 7], [844, 390, 4]] as const) {
  test(`à ${largeur} × ${hauteur}, niveau ${niveau}, la locomotive est entière au départ`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrirLeJeu(page, TOUS)
    await page.getByRole('button', { name: new RegExp(`^Niveau ${niveau},`) }).click()
    await dessinee(page, 3)
    const cadre = (await toile(page).boundingBox())!
    const { emprise } = await scruter(page)
    expect(emprise.gauche).toBeGreaterThan(cadre.width * 0.018)
    expect(emprise.droite).toBeLessThan(cadre.width * 0.982)
    expect(emprise.haut).toBeGreaterThan(0)
    expect(emprise.bas).toBeLessThan(cadre.height)
  })
}

test('au premier soir, les matières sont déjà prêtes : rien à recalculer, donc pas d’image figée', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('tchoutchou-jeu-qualite', 'allege')
    const compte = window as unknown as { matieres: number }
    compte.matieres = 0
    const proto = WebGL2RenderingContext.prototype
    const lier = proto.linkProgram
    proto.linkProgram = function (p) {
      if (this.getAttachedShaders(p)?.some((s) => this.getShaderSource(s)?.includes('SHADER_NAME fragment:pbr'))) compte.matieres++
      return lier.call(this, p)
    }
  })
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  const matieres = () => page.evaluate(() => (window as unknown as { matieres: number }).matieres)
  // Le niveau est prêt quand plus aucune matière ne s'ajoute.
  let avant = 0
  await expect.poll(async () => {
    const vues = avant
    avant = await matieres()
    return avant > 0 && avant === vues
  }, { intervals: [1500] }).toBe(true)
  await page.locator('button.jeu-temps').click()
  await expect.poll(async () => (await etat(page)).ambiance).toBe('soir')
  const { images } = await etat(page)
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(images + 5)
  expect(await matieres()).toBe(avant)
})

test('le vent souffle aussi sur la table du jeu, après le brouillard', async ({ page }) => {
  await ouvrirLeJeu(page)
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-ambiance', 'brouillard'))
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await page.getByRole('button', { name: 'Changer le temps (Brouillard)' }).click()
  await expect.poll(async () => (await etat(page)).ambiance).toBe('vent')
  const images = (await etat(page)).images
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(images + 2)
  await page.getByRole('button', { name: 'Changer le temps (Vent)' }).click()
  await expect.poll(async () => (await etat(page)).ambiance).toBe('beau')
})
