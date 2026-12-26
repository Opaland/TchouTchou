import { expect, test, type Locator, type Page } from '@playwright/test'

const LEGENDE = { sol: '#e6c88f', pente: '#f39a2b', haut: '#e2483d', pilier: '#2a5fb0' } as const

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })

/** Ouvre un circuit dans une vue 3D. `dejaRempli` : la caisse est gardée d'une visite précédente. */
async function ouvrir(page: Page, circuit = 'Le huit', vue = 'En relief', dejaRempli = false) {
  if (!dejaRempli) {
    await page.goto('/')
    await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  }
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: `Ouvrir le circuit ${circuit}` }).click()
  await page.getByRole('button', { name: vue }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/)
  await page.locator('.scene').scrollIntoViewIfNeeded()
}

function surveiller(page: Page): string[] {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL context/i.test(m.text())) erreurs.push(m.text())
  })
  return erreurs
}

/** Vraie capture de la vue 3D, en pixels CSS : c'est ce que l'enfant voit. */
async function capture(page: Page): Promise<Buffer> {
  return page.locator('canvas').screenshot({ scale: 'css' })
}

const vitesse = async (page: Page) => Number(await page.locator('canvas').getAttribute('data-vitesse'))

/** Couleur des pixels d'une capture, aux points donnés. */
async function pixels(page: Page, image: Buffer, points: [number, number][]): Promise<[number, number, number][]> {
  return page.evaluate(
    async ({ donnees, points }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${donnees}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      return points.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data.slice(0, 3)] as [number, number, number])
    },
    { donnees: image.toString('base64'), points },
  )
}

async function clarteMoyenne(page: Page, image: Buffer): Promise<number> {
  const grille: [number, number][] = []
  const boite = (await page.locator('canvas').boundingBox())!
  for (let x = 0.1; x < 1; x += 0.1) for (let y = 0.1; y < 1; y += 0.1) grille.push([Math.floor(boite.width * x), Math.floor(boite.height * y)])
  const p = await pixels(page, image, grille)
  return p.reduce((s, [r, v, b]) => s + r + v + b, 0) / (p.length * 3)
}

async function taille(cible: Locator) {
  const b = (await cible.boundingBox())!
  return { largeur: Math.round(b.width), hauteur: Math.round(b.height) }
}

/** Noms des boutons de la scène réellement peints et atteignables, relevés en une seule passe. */
async function boutonsAtteignables(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.scene button')]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && dessus !== null && (el === dessus || el.contains(dessus))
      })
      .map((el) => el.getAttribute('aria-label') ?? el.textContent ?? ''),
  )
}

/** Vrai si l'élément est réellement peint à l'écran, et non masqué ou rogné. */
async function estPeint(cible: Locator): Promise<boolean> {
  return cible.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && dessus !== null && (el === dessus || el.contains(dessus))
  })
}

test.describe('mouvements réduits : rien ne bouge que le train', () => {
  test.use({ reducedMotion: 'reduce' })

  test('les trois vitesses changent vraiment l’image, et l’arrêt la fige', async ({ page }) => {
    const erreurs = surveiller(page)
    await ouvrir(page)
    // Avec les mouvements réduits, le train attend à l'arrêt : deux captures à une seconde d'écart sont identiques.
    await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
    await page.waitForTimeout(600)
    const a = await capture(page)
    await page.waitForTimeout(1000)
    expect((await capture(page)).equals(a)).toBe(true)

    await page.getByRole('button', { name: 'Rouler doucement' }).click()
    // Pas de saut : un instant après, le train n'a pas encore sa vitesse.
    await page.waitForTimeout(150)
    const depart = await vitesse(page)
    expect(depart).toBeGreaterThan(0)
    expect(depart).toBeLessThan(100)
    await page.waitForTimeout(1800)
    const b = await capture(page)
    await page.waitForTimeout(1000)
    expect((await capture(page)).equals(b)).toBe(false)
    const lente = await vitesse(page)
    expect(lente).toBeGreaterThan(100)
    expect(lente).toBeLessThanOrEqual(165)

    await page.getByRole('button', { name: 'Rouler vite' }).click()
    await expect(page.getByRole('button', { name: 'Rouler vite' })).toHaveAttribute('aria-pressed', 'true')
    await page.waitForTimeout(2500)
    expect(await vitesse(page)).toBeGreaterThan(lente + 60)
    const c = await capture(page)
    await page.waitForTimeout(1000)
    expect((await capture(page)).equals(c)).toBe(false)

    await page.getByRole('button', { name: 'Arrêter le train' }).click()
    await page.waitForTimeout(150)
    // Le freinage aussi est progressif.
    expect(await vitesse(page)).toBeGreaterThan(100)
    await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0')
    await page.waitForTimeout(600)
    const d = await capture(page)
    await page.waitForTimeout(1000)
    expect((await capture(page)).equals(d)).toBe(true)
    expect(erreurs).toEqual([])
  })

  test('les rails en relief gardent les teintes de la légende', async ({ page }) => {
    await ouvrir(page)
    // On éloigne le train du pont, puis on l'arrête : rien ne cache les rails mesurés.
    await page.getByRole('button', { name: 'Rouler vite' }).click()
    await page.waitForTimeout(5000)
    await page.getByRole('button', { name: 'Arrêter le train' }).click()
    await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0')
    await page.addStyleTag({ content: '.scene .commandes, .scene .reglages-train { visibility: hidden }' })
    await page.waitForTimeout(700)
    const reperes = JSON.parse((await page.locator('canvas').getAttribute('data-reperes'))!) as [keyof typeof LEGENDE, number, number][]
    const boite = (await page.locator('canvas').boundingBox())!
    const visibles = reperes.filter(([, x, y]) => x >= 0 && y >= 0 && x < Math.floor(boite.width) && y < Math.floor(boite.height))
    const couleurs = await pixels(page, await capture(page), visibles.map(([, x, y]) => [x, y]))
    const ecart = (c: [number, number, number], hex: string) => Math.max(...[1, 3, 5].map((i, k) => Math.abs(c[k]! - parseInt(hex.slice(i, i + 2), 16))))
    const mesures: Record<string, number[]> = {}
    visibles.forEach(([niveau], i) => (mesures[niveau] ??= []).push(ecart(couleurs[i]!, LEGENDE[niveau])))
    for (const niveau of ['sol', 'pente', 'haut', 'pilier'] as const) expect(mesures[niveau]?.length, niveau).toBeGreaterThan(0)
    // Le bois au sol, en plein soleil : à 8 près par canal, sur la plupart des rails (les autres sont à l'ombre d'un arbre).
    const sol = mesures.sol!.filter((e) => e <= 8).length
    expect(sol / mesures.sol!.length).toBeGreaterThan(0.5)
    // La pente penche vers le soleil et le pont porte son garde-corps : on tolère un peu plus.
    expect(Math.min(...mesures.pente!)).toBeLessThanOrEqual(24)
    expect(Math.min(...mesures.haut!)).toBeLessThanOrEqual(24)
    // Le pilier ne se voit que par ses flancs, à l'ombre : bleu reconnaissable, pas la teinte exacte.
    expect(Math.min(...mesures.pilier!)).toBeLessThanOrEqual(40)
  })
})

test('en marche l’image bouge, et « Arrêter le train » arrête vraiment le train', async ({ page }) => {
  const erreurs = surveiller(page)
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
  await expect(page.getByRole('button', { name: 'Rouler doucement' })).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(1200)
  const a = await capture(page)
  await page.waitForTimeout(1000)
  expect((await capture(page)).equals(a)).toBe(false)
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0')
  expect(erreurs).toEqual([])
})

test('les commandes du train sont assez grosses pour un doigt de quatre ans', async ({ page }) => {
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
  await page.getByRole('button', { name: 'Changer de locomotive' }).click()
  const boutons = page.locator('.scene button')
  const nombre = await boutons.count()
  expect(nombre).toBeGreaterThanOrEqual(13)
  for (let i = 0; i < nombre; i++) {
    const b = boutons.nth(i)
    const t = await taille(b)
    const nom = (await b.getAttribute('aria-label')) ?? (await b.textContent())
    expect(t.largeur, `largeur de « ${nom} »`).toBeGreaterThanOrEqual(44)
    expect(t.hauteur, `hauteur de « ${nom} »`).toBeGreaterThanOrEqual(44)
    expect(await estPeint(b), `« ${nom} » est atteignable`).toBe(true)
  }
})

test('le son : aucun bruit avant un geste, un réglage gardé, tout se tait en quittant la vue', async ({ page }) => {
  const erreurs = surveiller(page)
  // On garde la trace de chaque contexte audio créé par la page.
  await page.addInitScript(() => {
    const liste: AudioContext[] = []
    const Vrai = window.AudioContext
    ;(window as unknown as { contextes: AudioContext[] }).contextes = liste
    window.AudioContext = class extends Vrai {
      constructor(options?: AudioContextOptions) {
        super(options)
        liste.push(this)
      }
    }
  })
  const etats = () => page.evaluate(() => (window as unknown as { contextes: AudioContext[] }).contextes.map((c) => c.state))
  await ouvrir(page)
  // La vue s'ouvre, le train roule : pas de contexte audio tant que personne n'a rien touché.
  expect(await etats()).toEqual([])
  const son = page.getByRole('button', { name: 'Son', exact: true })
  await expect(son).toHaveAttribute('aria-pressed', 'true')

  // Premier geste : l'avertisseur. Il ne lève aucune erreur et ouvre le son.
  await page.getByRole('button', { name: 'Klaxon du train' }).click()
  await expect.poll(etats).toEqual(['running'])
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await page.waitForTimeout(800)
  expect(await etats()).toEqual(['running'])

  // L'onglet passe derrière : silence. Il revient : le son reprend.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(etats).toEqual(['suspended'])
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(etats).toEqual(['running'])

  // Couper le son ferme le contexte ; le réglage survit au rechargement.
  await son.click()
  await expect(son).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(etats).toEqual(['closed'])
  await page.reload()
  await ouvrir(page, 'Le huit', 'En relief', true)
  await expect(son).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Klaxon du train' }).click()
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  expect(await etats()).toEqual([])

  // Remettre le son, puis quitter la vue : le contexte audio est fermé.
  await son.click()
  await expect(son).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(etats).toEqual(['running'])
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  expect(await etats()).toEqual(['running'])
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect.poll(etats).toEqual(['closed'])
  expect(erreurs).toEqual([])
})

test('on choisit sa locomotive par un dessin, et elle est gardée', async ({ page }) => {
  const erreurs = surveiller(page)
  await ouvrir(page)
  await page.addStyleTag({ content: '.scene .commandes, .scene .reglages-train { opacity: 0 }' })
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0')
  const choix = page.getByRole('group', { name: 'Choisir la locomotive' })
  await expect(choix).toHaveCount(0)
  await page.getByRole('button', { name: 'Changer de locomotive' }).click()
  await expect(choix.getByRole('button')).toHaveCount(4)
  await expect(choix.getByRole('button', { name: 'Locomotive à piles' })).toHaveAttribute('aria-pressed', 'true')
  await choix.getByRole('button', { name: 'Locomotive diesel' }).click()
  await expect(choix).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Corne du train' })).toBeVisible()
  await page.getByRole('button', { name: 'Changer de locomotive' }).click()
  await choix.getByRole('button', { name: 'Locomotive vapeur' }).click()
  await expect(page.getByRole('button', { name: 'Sifflet du train' })).toBeVisible()
  await page.getByRole('button', { name: 'Sifflet du train' }).click()
  await page.reload()
  await ouvrir(page, 'Le huit', 'En relief', true)
  await expect(page.getByRole('button', { name: 'Sifflet du train' })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-train-v1')!).modele)).toBe('vapeur')
  // Les réglages du train ne se mêlent pas à la caisse ni aux favoris.
  expect(await page.evaluate(() => 'modele' in JSON.parse(localStorage.getItem('tchoutchou-v1')!).state)).toBe(false)
  expect(erreurs).toEqual([])
})

test('la nuit tombe d’un bouton, et reste après un rechargement', async ({ page }) => {
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
  const nuit = page.getByRole('button', { name: 'Nuit', exact: true })
  await expect(nuit).toHaveAttribute('aria-pressed', 'false')
  const jour = await clarteMoyenne(page, await capture(page))
  await nuit.click()
  await expect(nuit).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(400)
  const sombre = await clarteMoyenne(page, await capture(page))
  expect(sombre).toBeLessThan(jour * 0.6)
  await page.reload()
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive', true)
  await expect(nuit).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(400)
  expect(await clarteMoyenne(page, await capture(page))).toBeLessThan(jour * 0.6)
})

test('le plein écran couvre la fenêtre, garde les commandes, et se quitte par le bouton ou par Échap', async ({ page }) => {
  // Trois entrées en vrai plein écran, sans carte graphique : c'est le plus long des parcours.
  test.setTimeout(300_000)
  const erreurs = surveiller(page)
  await ouvrir(page, 'Le petit tour')
  const scene = page.locator('.scene')
  const avant = await taille(scene)
  const fenetre = page.viewportSize()!
  for (const sortie of ['bouton', 'echap', 'retour'] as const) {
    await page.getByRole('button', { name: 'Plein écran', exact: true }).click()
    await expect(scene).toHaveAttribute('data-plein', 'true')
    await expect.poll(() => taille(scene)).toEqual({ largeur: fenetre.width, hauteur: fenetre.height })
    // Le canevas suit : l'image n'est ni étirée ni rognée.
    await expect.poll(() => taille(page.locator('canvas'))).toEqual({ largeur: fenetre.width, hauteur: fenetre.height })
    await expect
      .poll(() => page.locator('canvas').evaluate((c: HTMLCanvasElement) => Math.abs(c.width / c.height - c.clientWidth / c.clientHeight)))
      .toBeLessThan(0.01)
    // Le mode casque ne s'y mêle pas.
    await expect(scene).toHaveAttribute('data-casque', 'false')
    expect(await boutonsAtteignables(page)).toEqual(['Son', 'Nuit', 'Changer de locomotive', 'Quitter le plein écran', 'Arrêter le train', 'Rouler doucement', 'Rouler vite', 'Klaxon du train'])
    await page.getByRole('button', { name: 'Rouler vite' }).click()
    await expect(page.getByRole('button', { name: 'Rouler vite' })).toHaveAttribute('aria-pressed', 'true')
    if (sortie === 'bouton') await page.getByRole('button', { name: 'Quitter le plein écran' }).click()
    else if (sortie === 'echap') await page.keyboard.press('Escape')
    else {
      // Le geste retour du téléphone sort du plein écran sans passer par nos boutons.
      await page.evaluate(async () => {
        if (document.fullscreenElement) await document.exitFullscreen()
        else document.dispatchEvent(new Event('fullscreenchange'))
      })
    }
    await expect(scene).toHaveAttribute('data-plein', 'false')
    await expect.poll(() => taille(scene)).toEqual(avant)
    await expect.poll(() => taille(page.locator('canvas'))).toEqual(avant)
    await expect(page.getByRole('button', { name: 'Plein écran', exact: true })).toBeVisible()
  }
  expect(erreurs).toEqual([])
})

test('là où le vrai plein écran est refusé, le plein cadre suit la rotation de l’appareil', async ({ page }) => {
  // Comme sur iPhone : le navigateur refuse le plein écran, la scène s'étale par CSS.
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('plein écran refusé'))
  })
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
  await page.getByRole('button', { name: 'Plein écran', exact: true }).click()
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'true')
  const depart = page.viewportSize()!
  for (const fenetre of [{ width: depart.height, height: depart.width }, depart]) {
    await page.setViewportSize(fenetre)
    await expect.poll(() => taille(page.locator('canvas'))).toEqual({ largeur: fenetre.width, hauteur: fenetre.height })
    await expect
      .poll(() => page.locator('canvas').evaluate((c: HTMLCanvasElement) => Math.abs(c.width / c.height - c.clientWidth / c.clientHeight)))
      .toBeLessThan(0.01)
    expect(await boutonsAtteignables(page)).toEqual(['Son', 'Nuit', 'Changer de locomotive', 'Quitter le plein écran', 'Arrêter le train', 'Rouler doucement', 'Rouler vite', 'Klaxon du train'])
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'false')
})

test('sortir du plein écran par le geste retour quitte aussi le mode casque', async ({ page }) => {
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
  await page.getByRole('button', { name: 'Mode casque' }).click()
  await expect(page.locator('.scene')).toHaveAttribute('data-casque', 'true')
  await expect(page.getByRole('button', { name: 'Plein écran', exact: true })).toHaveCount(0)
  await page.evaluate(async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else document.dispatchEvent(new Event('fullscreenchange'))
  })
  await expect(page.locator('.scene')).toHaveAttribute('data-casque', 'false')
  await expect(page.getByRole('button', { name: 'Mode casque' })).toHaveAttribute('aria-pressed', 'false')
})

test('ouvrir et refermer la vue en relief douze fois rend chaque fois la carte graphique', async ({ page }) => {
  const erreurs = surveiller(page)
  // On garde la trace de chaque contexte WebGL demandé par la page.
  await page.addInitScript(() => {
    const liste: WebGLRenderingContext[] = []
    ;(window as unknown as { webgl: WebGLRenderingContext[] }).webgl = liste
    const origine = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      const ctx = (origine as (...a: unknown[]) => unknown).apply(this, args)
      if (ctx && String(args[0]).startsWith('webgl') && !liste.includes(ctx as WebGLRenderingContext)) liste.push(ctx as WebGLRenderingContext)
      return ctx
    } as typeof origine
  })
  await ouvrir(page, 'Le petit tour')
  for (let i = 0; i < 12; i++) {
    await page.getByRole('button', { name: 'Plan', exact: true }).click()
    await expect(page.locator('canvas')).toHaveCount(0)
    await page.getByRole('button', { name: i % 2 ? 'En relief' : 'Dans la locomotive' }).click()
    await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/)
  }
  // Seul le contexte de la vue affichée est encore en vie ; tous les autres ont été rendus.
  const vivants = () => page.evaluate(() => (window as unknown as { webgl: WebGLRenderingContext[] }).webgl.filter((c) => !c.isContextLost()).length)
  expect(await page.evaluate(() => (window as unknown as { webgl: WebGLRenderingContext[] }).webgl.length)).toBeGreaterThanOrEqual(13)
  await expect.poll(vivants).toBe(1)
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect.poll(vivants).toBe(0)
  expect(erreurs).toEqual([])
})
