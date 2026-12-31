/** Constats bas du jeu « Chef de gare » : places, cibles, messages, repos. */
import { expect, test, type Page } from '@playwright/test'

interface Etat {
  images: number
  vue: string
  debit: number
  clochettes: number
  aiguilles: Record<string, number>
  aiguillages: Record<string, { x: number; y: number }>
}
const TOUS = { depart: 1, 'trois-gares': 1, colline: 1, aiguillage: 1, 'wagon-oublie': 1, 'deux-boucles': 1, 'train-lent': 1, croisement: 1, 'deux-trains': 1 }
const toile = (page: Page) => page.locator('canvas.jeu-toile')
const etat = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Etat>
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const boite = async (page: Page, quoi: string) => (await page.locator(quoi).first().boundingBox())!

async function ouvrirLeJeu(page: Page) {
  await page.addInitScript((e) => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(e)), TOUS)
  await page.goto('/')
  await bouton(page, 'Jouer').click()
  await expect(page.getByRole('heading', { name: 'Chef de gare', exact: true })).toBeVisible()
}
async function ouvrirNiveau(page: Page, n: number) {
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: new RegExp(`^Niveau ${n},`) }).click()
  await expect.poll(async () => (await etat(page)).images, { timeout: 30_000 }).toBeGreaterThan(3)
}
const agrandir = (page: Page, taille: number) => page.addStyleTag({ content: `html { font-size: ${taille}% !important }` })

test('deux aiguillages touchés coup sur coup basculent tous les deux (issue 986)', async ({ page }) => {
  await ouvrirNiveau(page, 10)
  // Le menu s'ouvre sous le doigt : la garde d'une seconde est passée.
  await page.waitForTimeout(1100)
  const { aiguillages, aiguilles } = await etat(page)
  const cadre = (await toile(page).boundingBox())!
  // Les deux plus éloignés, à l'écart des trains.
  const libres = Object.entries(aiguillages).filter(([id]) => ['p:avant', 'r:avant'].includes(id))
  expect(libres).toHaveLength(2)
  for (const [, { x, y }] of libres) await page.mouse.click(cadre.x + x, cadre.y + y)
  await expect.poll(async () => {
    const la = (await etat(page)).aiguilles
    return libres.filter(([id]) => la[id] !== aiguilles[id]).length
  }).toBe(2)
})

for (const [largeur, hauteur, table] of [[375, 667, 230], [360, 740, 300], [390, 844, 427]] as const) {
  test(`à ${largeur} × ${hauteur}, la table du niveau 10 a sa place, et tous les aiguillages se voient en entier (issues 573, 780)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrirNiveau(page, 10)
    expect((await toile(page).boundingBox())!.height).toBeGreaterThanOrEqual(table)
    await expect(page.locator('.jeu-ajoutee')).toHaveCount(0)
    await toutSeVoit(page)
  })
}

/** Chaque bouton d'aiguillage, entier dans le bloc qui défile. */
async function toutSeVoit(page: Page) {
  const bloc = await boite(page, '.jeu-reglages')
  const boutons = await page.locator('.jeu-aiguillages button').all()
  expect(boutons).toHaveLength(5)
  for (const b of boutons) {
    const ici = (await b.boundingBox())!
    expect(ici.y).toBeGreaterThanOrEqual(bloc.y - 1)
    expect(ici.y + ici.height).toBeLessThanOrEqual(bloc.y + bloc.height + 1)
  }
}

test('à 320 × 568, niveau 10, aucun aiguillage n’est à moitié masqué (issue 774)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirNiveau(page, 10)
  await toutSeVoit(page)
})

for (const [largeur, hauteur] of [[360, 740], [740, 360]] as const) {
  test(`texte à 200 %, ${largeur} × ${hauteur} : « À toi ! » et « Doucement » sont à l’écran ensemble (issue 933)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    // Le texte agrandi avant la partie, comme sur un vrai téléphone.
    await ouvrirLeJeu(page)
    await agrandir(page, 200)
    await page.getByRole('button', { name: /^Niveau 1,/ }).click()
    await expect(page.locator('.jeu-a-toi')).toBeInViewport({ ratio: 0.99 })
    await expect(bouton(page, 'Doucement')).toBeInViewport({ ratio: 0.99 })
  })
}

test('à 320 px, douze pixels séparent les animaux entre eux (issue 935)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page)
  const animaux = await page.getByRole('group', { name: 'Qui joue ?' }).getByRole('button').all()
  const places = await Promise.all(animaux.map(async (a) => (await a.boundingBox())!))
  for (let i = 1; i < places.length; i++) expect(places[i]!.x - places[i - 1]!.x - places[i - 1]!.width).toBeGreaterThanOrEqual(12)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('la gare qui vient s’annonce au lecteur d’écran, le temps se voit, et l’étoile perdue se dit (issues 720, 916)', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone', 'Une fois suffit : c’est long.')
  test.setTimeout(120_000)
  await ouvrirNiveau(page, 1)
  const annonce = page.locator('.jeu-annonce')
  const reste = () => page.locator('.jeu-joueur').evaluate((e) => Number(getComputedStyle(e).getPropertyValue('--reste')))
  expect(await reste()).toBe(1)
  await bouton(page, 'Doucement').click()
  await expect(annonce).toHaveText('Gare Ville, bientôt.', { timeout: 30_000 })
  await bouton(page, 'Arrêt').click()
  await expect(annonce).toHaveText('Gare Ville, à quai.', { timeout: 30_000 })
  expect(await reste()).toBeLessThan(0.98)
  await expect(page.locator('.jeu-message')).toHaveText(/L’étoile du temps est partie/, { timeout: 90_000 })
  expect(await reste()).toBe(0)
})

test('mémoire pleine : une phrase le dit pendant la partie, l’encadré au menu, et il mène aux Réglages (issues 610, 611)', async ({ page }) => {
  await page.addInitScript(() => {
    const ecrire = Storage.prototype.setItem
    Storage.prototype.setItem = function (cle, valeur) {
      if (cle === 'tchoutchou-jeu-ambiance') throw new DOMException('plein', 'QuotaExceededError')
      ecrire.call(this, cle, valeur)
    }
  })
  await ouvrirNiveau(page, 1)
  await page.getByRole('button', { name: /^Changer le temps/ }).click()
  await expect(page.locator('.jeu-message')).toHaveText('Soleil couchant')
  await expect(page.locator('.jeu-message')).toHaveText('L’appareil n’enregistre plus : appelle un grand.')
  await expect(page.locator('.memoire-pleine')).toHaveCount(0)
  await bouton(page, 'Retour').click()
  await expect(page.locator('.memoire-pleine')).toBeVisible()
  await page.waitForTimeout(1100)
  await bouton(page, 'Aller aux Réglages').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible()
})

test('au menu laissé ouvert, le petit train se repose, et repart au premier geste (issue 699)', async ({ page }) => {
  await page.clock.install()
  await ouvrirLeJeu(page)
  const arrete = () => page.locator('[aria-current="step"] svg.jeu-vignette').evaluate((s) => (s as SVGSVGElement).animationsPaused())
  await expect.poll(arrete).toBe(false)
  await page.clock.fastForward(31_000)
  await expect.poll(arrete).toBe(true)
  await page.keyboard.press('Shift')
  await expect.poll(arrete).toBe(false)
})

test('un fichier retiré par une mise à jour : l’écran dit de recharger, pas qu’un rail a sauté (issue 731)', async ({ page }) => {
  await page.route(/assets\/Jeu-.*\.js/, (r) => r.fulfill({ status: 404 }))
  await page.goto('/')
  await bouton(page, 'Jouer').click()
  await expect(page.getByRole('heading', { name: 'Cette page est à recharger' })).toBeVisible()
  await page.unroute(/assets\/Jeu-.*\.js/)
  await bouton(page, 'Recharger').click()
  await bouton(page, 'Jouer').click()
  await expect(page.getByRole('heading', { name: 'Chef de gare', exact: true })).toBeVisible()
})

test('en suivant le train, la fumée s’éclaircit : elle cachait les gares (issue 779)', async ({ page }) => {
  await ouvrirNiveau(page, 1)
  const { debit } = await etat(page)
  expect(debit).toBeGreaterThan(0)
  await page.getByRole('button', { name: /^Changer de vue/ }).click()
  await expect.poll(async () => (await etat(page)).vue).toBe('suivre')
  await expect.poll(async () => (await etat(page)).debit).toBeLessThan(debit * 0.5)
})

test('jeu libre : la gare ajoutée se dit, et les clochettes de la fiche tintent au passage (issues 829, 833)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ melodie: [0, 1, 2, 3, 4, 5, 6, 0] })))
  await page.goto('/#circuit=LLGGGGLLGGGG&nom=Le%20tour')
  await bouton(page, 'Piloter dans le jeu').click()
  await expect(page.locator('.jeu-mission')).toContainText('La gare Plage est ajoutée pour jouer.')
  await page.waitForTimeout(1100)
  await bouton(page, 'Vite').click()
  await expect.poll(async () => (await etat(page)).clochettes, { timeout: 30_000 }).toBeGreaterThan(1)
})

test('de nuit au téléphone, même le milieu du train se détache du sol, pas seulement ses parties claires (issue 811)', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone', 'Un seul format suffit.')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('tchoutchou-jeu-ambiance', 'nuit'))
  await ouvrirNiveau(page, 4)
  const median = async () => {
    const s = await toile(page).evaluate((c) => (c as unknown as { scruter: () => Record<'train' | 'autour', Array<{ x: number; y: number }>> }).scruter())
    const png = (await toile(page).screenshot()).toString('base64')
    return page.evaluate(async ([png, s]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const feuille = document.createElement('canvas')
      feuille.width = image.width
      feuille.height = image.height
      const trait = feuille.getContext('2d')!
      trait.drawImage(image, 0, 0)
      const clartes = (points: Array<{ x: number; y: number }>) =>
        points
          .filter((p) => p.x >= 0 && p.y >= 0 && p.x < image.width && p.y < image.height)
          .map((p) => {
            const [r, v, b] = [...trait.getImageData(p.x, p.y, 1, 1).data].map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4))
            return 0.2126 * r! + 0.7152 * v! + 0.0722 * b!
          })
          .sort((a, b) => a - b)
      const milieu = (l: number[]) => l[l.length >> 1]!
      const fond = milieu(clartes(s.autour))
      return milieu(clartes(s.train).map((l) => (Math.max(l, fond) + 0.05) / (Math.min(l, fond) + 0.05)).sort((a, b) => a - b))
    }, [png, s] as const)
  }
  // 1,28 avant l'éclat de lune, 1,61 après.
  await expect.poll(median, { timeout: 30_000 }).toBeGreaterThan(1.45)
})
