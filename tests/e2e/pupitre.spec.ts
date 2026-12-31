import { expect, test, type Page } from '@playwright/test'

const STADE = '/#circuit=LLLLGGGGLLLLGGGG&nom=Stade'
const manette = (page: Page) => page.getByRole('slider', { name: 'Manette du train' })
const vitesse = async (page: Page) => Number(await page.locator('canvas').getAttribute('data-vitesse'))
const lu = async (page: Page) => Number(await page.locator('.chiffre').textContent())

async function auPupitre(page: Page, lien = STADE) {
  await page.goto(lien)
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await page.getByRole('button', { name: 'Poste de conduite' }).click()
  await expect(manette(page)).toBeVisible()
}
/** Le milieu du cran, sur la page. */
async function milieu(page: Page, cran: number) {
  const b = (await page.locator(`.manette [data-cran="${cran}"]`).boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

test('au départ, les trois boutons ; le pupitre se choisit, et se retrouve au rechargement', async ({ page }) => {
  await page.goto(STADE)
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(page.getByRole('group', { name: 'Vitesse du train' })).toBeVisible()
  await expect(manette(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Poste de conduite' }).click()
  await expect(manette(page)).toBeVisible()
  await expect(page.getByRole('group', { name: 'Vitesse du train' })).toHaveCount(0)
  await page.reload()
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(manette(page)).toBeVisible()
  // En relief, on regarde de loin : les trois boutons, sans compteur.
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(manette(page)).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Vitesse du train' })).toBeVisible()
})

test('pousser la manette du doigt, sans la lâcher, fait accélérer ; la ramener au frein arrête', async ({ page }) => {
  await auPupitre(page)
  const bas = await milieu(page, 1)
  const haut = await milieu(page, 3)
  await page.mouse.move(bas.x, bas.y)
  await page.mouse.down()
  await page.mouse.move(haut.x, haut.y, { steps: 6 })
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Traction 3')
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBeGreaterThan(250)
  const frein = await milieu(page, -1)
  await page.mouse.move(frein.x, frein.y, { steps: 6 })
  await page.mouse.up()
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Frein')
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBe(0)
  await expect.poll(() => lu(page)).toBe(0)
  // La manette lâchée ne suit plus la souris.
  await page.mouse.move(haut.x, haut.y)
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Frein')
})

test('à l’élan, le train roule encore, en perdant de la vitesse', async ({ page }) => {
  await auPupitre(page)
  await manette(page).focus()
  await page.keyboard.press('End')
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBeGreaterThan(250)
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowUp')
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Élan')
  const lance = await vitesse(page)
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBeLessThan(lance - 15)
  expect(await vitesse(page)).toBeGreaterThan(50)
})

test('à l’élan sur un train arrêté, le premier cran clignote : on sait quoi pousser', async ({ page }) => {
  await auPupitre(page)
  await manette(page).focus()
  await page.keyboard.press('Home')
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBe(0)
  const appel = () => page.locator('.manette [data-cran="1"]').evaluate((e) => getComputedStyle(e).animationName)
  expect(await appel()).toBe('none')
  await page.keyboard.press('ArrowUp')
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Élan')
  await expect.poll(appel).toBe('manette-appel')
  await expect(manette(page)).toHaveAccessibleDescription(/poussez la manette/)
  // Dès qu'on tire, il se tait ; et un train qui file à l'élan n'a rien à apprendre.
  await page.keyboard.press('ArrowUp')
  await expect.poll(appel).toBe('none')
  await page.keyboard.press('End')
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBeGreaterThan(200)
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowUp')
  expect(await appel()).toBe('none')
  await expect(manette(page)).not.toHaveAttribute('data-sans-elan')
})

test('le compteur montre la vitesse à l’échelle du train choisi', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ son: false, modele: 'grandeVitesse', nuit: false, pupitre: true })))
  await page.goto(STADE)
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await manette(page).focus()
  await page.keyboard.press('End')
  await expect.poll(() => lu(page), { timeout: 30_000 }).toBeGreaterThan(260)
  expect(await lu(page)).toBeLessThanOrEqual(320)
  await expect(page.getByRole('img', { name: 'Compteur de vitesse, gradué jusqu’à 320 km/h' })).toBeVisible()
})

test('trop vite dans la courbe, le cadran se teinte ; en ligne droite il redevient clair', async ({ page }) => {
  await auPupitre(page)
  await manette(page).focus()
  await page.keyboard.press('End')
  await expect(page.locator('.compteur')).toHaveAttribute('data-trop', '', { timeout: 30_000 })
  await expect(page.locator('.compteur')).not.toHaveAttribute('data-trop', '', { timeout: 30_000 })
  // Tranquille, il ne se teinte jamais : on fait tout un tour au premier cran.
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Traction 1')
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBeLessThan(160)
  await page.waitForTimeout(1500)
  const teintes = await page.locator('.compteur').evaluate((c) => new Promise<number>((fini) => {
    let n = 0
    const depart = performance.now()
    const voir = () => {
      if (c.hasAttribute('data-trop')) n++
      if (performance.now() - depart > 12_000) fini(n)
      else requestAnimationFrame(voir)
    }
    voir()
  }))
  expect(teintes).toBe(0)
})

test('l’aiguille suit la vitesse, et retombe à zéro à l’arrêt', async ({ page }) => {
  await auPupitre(page)
  const angle = () => page.locator('.compteur g[transform]').evaluate((g) => Number(/rotate\((-?[\d.]+)/.exec(g.getAttribute('transform')!)![1]))
  await manette(page).focus()
  await page.keyboard.press('Home')
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBe(0)
  await page.waitForTimeout(500)
  const repos = await angle()
  await page.keyboard.press('End')
  await expect.poll(angle, { timeout: 30_000 }).toBeGreaterThan(repos + 90)
  await page.keyboard.press('Home')
  await expect.poll(angle, { timeout: 30_000 }).toBe(repos)
})

test('« Gare » conduit tout seul depuis le pupitre ; arrivé, la manette est au frein', async ({ page }) => {
  await auPupitre(page, '/#circuit=LGGGGLGGGG&nom=Ovale')
  await page.locator('.va-gare').click()
  await expect(page.locator('.voyage')).toContainText('mont', { timeout: 60_000 })
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Frein')
  await expect.poll(() => vitesse(page)).toBe(0)
  // Pousser la manette fait repartir.
  await manette(page).focus()
  await page.keyboard.press('End')
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBeGreaterThan(40)
})

for (const [largeur, hauteur] of [[320, 568], [360, 640], [360, 740], [390, 844], [568, 320], [667, 375], [844, 390], [1024, 768]] as const) {
  test(`à ${largeur} × ${hauteur}, rien ne se chevauche au pupitre, et chaque cran et chaque bouton de conduite fait au moins 60 px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await auPupitre(page)
    for (const plein of [false, true]) {
    if (plein) await page.getByRole('button', { name: 'Plein écran' }).click()
    await page.locator('.scene').scrollIntoViewIfNeeded()
    const boites = await page.locator('.scene').evaluate((s) =>
      ['.compteur', '.manette', '.vers-pupitre:not(.vers-vue-douce)', '.vers-vue-douce', '.avertisseur', '.voyage', '.va-gare', '.mini-carte', ...s.querySelectorAll('.rond:not(.place-vide)')].map((quoi, i) => {
        const [q, e] = typeof quoi === 'string' ? [quoi, s.querySelector(quoi)!] : [`rond ${i} ${quoi.getAttribute('aria-label')}`, quoi]
        const b = e.getBoundingClientRect()
        return { q, g: b.left, d: b.right, h: b.top, b: b.bottom }
      }),
    )
    for (const a of boites) {
      expect(a.g, a.q).toBeGreaterThanOrEqual(0)
      expect(a.d, a.q).toBeLessThanOrEqual(largeur)
      if (plein) expect(a.b, a.q).toBeLessThanOrEqual(hauteur)
      for (const c of boites) if (a.q < c.q) expect(Math.min(a.d, c.d) - Math.max(a.g, c.g) > 1 && Math.min(a.b, c.b) - Math.max(a.h, c.h) > 1, `${a.q} et ${c.q}`).toBe(false)
    }
    // Un doigt de quatre ans : la poignée comme les autres crans, le klaxon, « Pupitre » et « Gare ».
    for (const q of [...[-1, 0, 1, 2, 3].map((c) => `.manette [data-cran="${c}"]`), '.avertisseur', '.vers-pupitre:not(.vers-vue-douce)', '.vers-vue-douce', '.va-gare']) {
      const b = (await page.locator(q).boundingBox())!
      expect(Math.min(b.width, b.height), q).toBeGreaterThanOrEqual(60)
    }
    }
  })
}

test('sur un petit téléphone, choisir le pupitre amène toute la manette à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await auPupitre(page)
  await expect.poll(async () => { const b = (await manette(page).boundingBox())!; return b.y >= 0 && b.y + b.height <= 640 }).toBe(true)
})

test('le frein se reconnaît à son rouge, même quand la poignée est ailleurs', async ({ page }) => {
  await auPupitre(page)
  await expect(page.locator('.manette [data-cran="-1"]')).not.toHaveAttribute('data-ici')
  await expect(page.locator('.manette [data-cran="-1"]')).toHaveCSS('color', 'rgb(214, 58, 47)')
})

test('texte agrandi de moitié et du double, la manette reste dans la scène et ne couvre pas « Gare »', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await auPupitre(page)
  for (const taille of ['150%', '200%']) {
    await page.addStyleTag({ content: `html { font-size: ${taille} !important }` })
    const scene = (await page.locator('.scene').boundingBox())!
    const m = (await manette(page).boundingBox())!
    const gare = (await page.locator('.va-gare').boundingBox())!
    expect(m.x + m.width).toBeLessThanOrEqual(scene.x + scene.width)
    expect(m.y + m.height).toBeLessThanOrEqual(scene.y + scene.height)
    expect(m.y >= gare.y + gare.height || m.x >= gare.x + gare.width || gare.x >= m.x + m.width).toBe(true)
  }
})

test('« Gare » en route : la manette le montre, et toucher « Frein », même déjà au frein, rend la conduite', async ({ page }) => {
  await auPupitre(page)
  await manette(page).focus()
  await page.keyboard.press('Home')
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBe(0)
  await page.locator('.va-gare').click()
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBeGreaterThan(80)
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Le train va seul à la gare')
  await expect(page.locator('.manette [data-ici]')).toHaveCount(0)
  const frein = await milieu(page, -1)
  await page.mouse.click(frein.x, frein.y)
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Frein')
  await expect(page.locator('.va-gare')).not.toHaveAttribute('data-en-route', 'true')
})

test('un train mort sur son élan ne repart ni au frein, ni en revenant aux trois boutons', async ({ page }) => {
  await auPupitre(page, '/#circuit=LGGGGLGGGG&nom=Ovale')
  await manette(page).focus()
  // On cherche un arrêt dans l'approche de la gare : c'est là que le frein le faisait repartir.
  const ecart = () => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => { gare: { ecart: number } } }).sonde().gare.ecart)
  await expect.poll(async () => { const e = await ecart(); return e > -700 && e < -480 }, { timeout: 60_000, intervals: [30] }).toBe(true)
  await page.keyboard.press('Home')
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBe(0)
  expect(await ecart()).toBeLessThan(-200)
  // Un souffle de traction, sans quitter l'approche, puis l'élan jusqu'à l'arrêt.
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect.poll(() => vitesse(page), { timeout: 20_000, intervals: [20] }).toBeGreaterThan(80)
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => vitesse(page), { timeout: 40_000 }).toBe(0)
  const ici = await ecart()
  // Dans l'approche (450 mm), mais avant le quai : ailleurs, rien ne l'aurait fait repartir.
  expect(ici).toBeLessThan(-20)
  expect(ici).toBeGreaterThan(-450)
  await page.keyboard.press('Home')
  await page.waitForTimeout(1200)
  expect(await ecart()).toBeCloseTo(ici, 0)
  await page.keyboard.press('ArrowUp')
  await page.getByRole('button', { name: 'En relief' }).click()
  await page.waitForTimeout(1200)
  expect(await ecart()).toBeCloseTo(ici, 0)
  await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
})

test('au casque, le train parti pour la gare continue de rouler', async ({ page }) => {
  await auPupitre(page)
  await manette(page).focus()
  // Un peu plus loin que la gare : demandée tout près d'elle, le train y serait avant le casque.
  await page.waitForTimeout(3000)
  await page.keyboard.press('Home')
  await page.locator('.va-gare').click()
  await page.getByRole('button', { name: /casque/i }).click()
  // Resté au frein, il ne dépasserait jamais le pas : on lui laisse le temps de prendre sa vitesse, puis on regarde s'il la garde.
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBeGreaterThan(130)
  await page.waitForTimeout(1500)
  expect(await vitesse(page)).toBeGreaterThan(80)
})

test('un pouce posé sur l’image ne bloque pas la manette', async ({ page }) => {
  await auPupitre(page)
  await manette(page).focus()
  await page.keyboard.press('Home')
  await page.locator('.manette').evaluate((m) => {
    const r = m.getBoundingClientRect()
    const o = { bubbles: true, pointerType: 'touch', button: 0, clientX: r.x + r.width / 2 }
    m.setPointerCapture = () => undefined
    m.dispatchEvent(new PointerEvent('pointerdown', { ...o, pointerId: 7, isPrimary: false, clientY: r.y + 10 }))
    m.dispatchEvent(new PointerEvent('pointerup', { ...o, pointerId: 7, isPrimary: false, clientY: r.y + 10 }))
  })
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Traction 3')
})

test('un doigt qui tremble entre deux crans ne fait pas trembler la manette', async ({ page }) => {
  await auPupitre(page)
  const [haut, bas] = [await milieu(page, 2), await milieu(page, 1)]
  const bord = (haut.y + bas.y) / 2
  await page.mouse.move(haut.x, haut.y)
  await page.mouse.down()
  for (let i = 0; i < 10; i++) {
    await page.mouse.move(haut.x, bord + (i % 2 ? 3 : -3))
    await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Traction 2')
  }
  await page.mouse.move(bas.x, bas.y)
  await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Traction 1')
  await page.mouse.up()
})

for (const [largeur, hauteur] of [[390, 844], [667, 375]] as const) {
  test(`à ${largeur} × ${hauteur}, choisir sa locomotive au pupitre ne couvre pas les boutons ronds`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await auPupitre(page)
    if (hauteur < 500) await page.getByRole('button', { name: 'Plein écran' }).click()
    await page.getByRole('button', { name: 'Changer de train' }).click()
    const choix = (await page.locator('.choix-loco').boundingBox())!
    for (const rond of await page.locator('.scene .rond').all()) {
      const b = (await rond.boundingBox())!
      expect(choix.y).toBeGreaterThanOrEqual(b.y + b.height - 1)
    }
    await page.getByRole('button', { name: 'Vapeur' }).click()
    await expect(manette(page)).toBeVisible()
  })
}
