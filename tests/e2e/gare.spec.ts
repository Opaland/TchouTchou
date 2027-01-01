import { expect, test, type Page } from '@playwright/test'

// Le train doit faire un tour ou deux : sur une machine qui peint quatre images par seconde, il avance au ralenti.
test.describe.configure({ timeout: 120_000 })

interface Gare {
  voyageurs: number
  attendent: number
  surLeQuai: number
  signal: boolean
  montes: number
  tours: number
  arret: number
  ecart: number
}
const gare = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => { gare: Gare | null } }).sonde().gare)

async function enRelief(page: Page, lettres: string) {
  await page.goto(`/#circuit=${lettres}&nom=Essai`)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toBeVisible()
  await expect.poll(() => gare(page)).not.toBeNull()
}

/**
 * Laisse le train approcher du quai, puis demande l'arrêt : à cette allure il s'immobilise le long du quai.
 * La page guette elle-même, image par image. Un sondage depuis le test ne voyait le train que tous les 77 mm sur
 * une machine lente, et cette fenêtre en fait 70 : il passait entre deux regards (mise en ligne arrêtée le 27/12).
 * D'une image à l'autre, le train avance de 15 mm au plus.
 */
async function arreterEnGare(page: Page) {
  await expect(page.getByRole('button', { name: 'Arrêter le train' })).toBeVisible()
  const arret = await page.getByRole('button', { name: 'Arrêter le train' }).elementHandle()
  await page.locator('canvas').evaluate(
    (c, bouton) =>
      new Promise<void>((fini) => {
        const guetter = () => {
          const e = (c as unknown as { sonde: () => { gare: { ecart: number } } }).sonde().gare.ecart
          if (e <= -110 || e >= -40) return requestAnimationFrame(guetter)
          ;(bouton as HTMLElement).click()
          fini()
        }
        guetter()
      }),
    arret,
  )
}

for (const [nom, lettres] of [['un rond, sans une seule droite', 'GGGGGGGG'], ['un stade', 'LGGGGLGGGG']] as const) {
  test(`la gare, sur ${nom} : les voyageurs du quai montent quand le train s’y arrête, et d’autres arrivent quand il repart`, async ({ page }) => {
    await enRelief(page, lettres)
    const depart = (await gare(page))!
    expect(depart.voyageurs).toBe(0)
    expect(depart.attendent).toBeGreaterThan(0)
    await expect(page.locator('.voyage')).toContainText('0 voyageur')
    await arreterEnGare(page)
    await expect(page.locator('.voyage')).toContainText(`+${depart.attendent} montent`)
    // Le chiffre et le mot ne se collent pas.
    expect(await page.locator('.montee').evaluate((m) => { const r = document.createRange(); r.selectNodeContents(m.firstChild!); const c = document.createRange(); c.selectNodeContents(m.childNodes[1]!); return m.querySelector('.mot')!.getBoundingClientRect().left - c.getBoundingClientRect().right })).toBeGreaterThan(2)
    await expect(page.locator('.voyage')).toContainText(/\d+ tour/)
    const aQuai = (await gare(page))!
    expect(aQuai.voyageurs).toBe(depart.attendent)
    expect(aQuai.attendent).toBe(0)
    await page.getByRole('button', { name: 'Doucement' }).click()
    await expect.poll(async () => (await gare(page))!.attendent, { timeout: 30_000 }).toBeGreaterThan(0)
    await expect(page.locator('.voyage')).toContainText(`${depart.attendent} voyageurs`)
    await expect(page.locator('.voyage')).not.toContainText('montent')
  })
}

test('le train qui passe devant la gare sans s’arrêter ne prend personne, et les tours se comptent', async ({ page }) => {
  await enRelief(page, 'GGGGGGGG')
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect(page.locator('.voyage')).toContainText('1 tour', { timeout: 30_000 })
  expect((await gare(page))!.voyageurs).toBe(0)
  await expect(page.locator('.voyage')).toContainText('0 voyageur')
})

test('s’arrêter loin de la gare ne fait monter personne', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  // À l'opposé du quai : au moins deux longueurs de quai d'écart.
  await expect.poll(async () => Math.abs((await gare(page))!.ecart), { timeout: 60_000, intervals: [40] }).toBeGreaterThan(450)
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0')
  expect((await gare(page))!.voyageurs).toBe(0)
  await expect(page.locator('.voyage')).toContainText('0 voyageur')
  // Loin de la gare, le train freine sur place : « Gare » ne s'allume pas.
  await expect(page.locator('.va-gare')).not.toHaveAttribute('data-en-route', 'true')
})

test('les voyageurs dessinés sur le quai sont ceux qui attendent : là au départ, partis une fois montés, revenus ensuite', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const depart = (await gare(page))!
  expect(depart.surLeQuai).toBe(depart.attendent)
  expect(depart.surLeQuai).toBeGreaterThan(0)
  await arreterEnGare(page)
  await expect.poll(async () => (await gare(page))!.surLeQuai).toBe(0)
  await page.getByRole('button', { name: 'Doucement' }).click()
  await expect.poll(async () => (await gare(page))!.surLeQuai, { timeout: 30_000 }).toBeGreaterThan(0)
  const apres = (await gare(page))!
  expect(apres.surLeQuai).toBe(apres.attendent)
})

for (const lettres of ['GGGGGGGG', 'LGGGGLGGGG']) test(`sur un petit écran (${lettres}), le compteur et les boutons ne cachent pas le quai : on voit où s’arrêter`, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await enRelief(page, lettres)
  const quai = await page.locator('canvas').evaluate((c) => {
    const r = c.getBoundingClientRect()
    const p = (c as unknown as { sonde: () => { reperes: [string, number, number][] } }).sonde().reperes.find((x) => x[0] === 'quai')!
    return { x: p[1] + r.x, y: p[2] + r.y }
  })
  // L'aide « Glissez pour tourner autour » part au premier geste ; le compteur, lui, reste.
  await page.locator('canvas').dispatchEvent('pointerdown')
  await expect(page.locator('.scene .aide')).toHaveCount(0)
  const boites = await page.locator('.scene .commandes > *, .scene .reglages-train > *, .scene .voyage, .scene .va-gare').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { c: e.className, x: r.x, y: r.y, w: r.width, h: r.height } }))
  expect(boites.some((b) => b.c.includes('voyage'))).toBe(true)
  const dessus = boites.filter((b) => !b.c.includes('ligne') && b.w > 1 && quai.x >= b.x && quai.x <= b.x + b.w && quai.y >= b.y && quai.y <= b.y + b.h)
  const toile = (await page.locator('canvas').boundingBox())!
  expect(quai.x > toile.x && quai.x < toile.x + toile.width && quai.y > toile.y && quai.y < toile.y + toile.height, 'le quai est dans l’image').toBe(true)
  expect(dessus, `quai en (${Math.round(quai.x)}, ${Math.round(quai.y)})`).toEqual([])
})

test('le lecteur d’écran entend monter les voyageurs, pas chaque tour bouclé', async ({ page }) => {
  await enRelief(page, 'GGGGGGGG')
  const annonce = page.locator('.scene [role="status"]')
  await expect(annonce).toHaveText('')
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect(page.locator('.voyage')).toContainText('1 tour', { timeout: 30_000 })
  await expect(annonce).toHaveText('')
  await page.getByRole('button', { name: 'Doucement' }).click()
  await arreterEnGare(page)
  await expect(annonce).toContainText('voyageurs montent')
})

test('sur un téléphone, un voyageur du quai fait au moins 20 pixels de haut, et une flèche le signale tant qu’il attend', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await enRelief(page, 'LGGGGLGGGG')
  const haut = await page.locator('canvas').evaluate((c) => {
    const r = (c as unknown as { sonde: () => { reperes: [string, number, number][] } }).sonde().reperes
    return r.find((x) => x[0] === 'voyageur-pied')![2] - r.find((x) => x[0] === 'voyageur-tete')![2]
  })
  expect(haut).toBeGreaterThanOrEqual(20)
  expect((await gare(page))!.signal).toBe(true)
  await arreterEnGare(page)
  await expect.poll(async () => (await gare(page))!.signal).toBe(false)
  await page.getByRole('button', { name: 'Doucement' }).click()
  await expect.poll(async () => (await gare(page))!.attendent, { timeout: 30_000 }).toBeGreaterThan(0)
  expect((await gare(page))!.signal).toBe(true)
})

test('on entend monter les voyageurs : un son à la montée, aucun à un arrêt hors de la gare', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const montees = () => page.locator('canvas').evaluate((c) => (c as unknown as { sondeSon: () => { montees: number } | null }).sondeSon()?.montees ?? null)
  await page.locator('canvas').click({ position: { x: 20, y: 220 } })
  await expect.poll(montees).toBe(0)
  await arreterEnGare(page)
  await expect.poll(montees).toBe(1)
  await page.getByRole('button', { name: 'Doucement' }).click()
  await expect.poll(async () => (await gare(page))!.ecart, { timeout: 30_000, intervals: [50] }).toBeGreaterThan(500)
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0')
  expect(await montees()).toBe(1)
})

test('« Gare » : un appui, et le train y va tout seul puis s’arrête à quai', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const bouton = page.getByRole('button', { name: 'Aller à la gare' })
  // Même à l'arrêt : le train se met en route.
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0')
  expect((await gare(page))!.voyageurs).toBe(0)
  await bouton.click()
  await expect(bouton).toHaveAttribute('data-en-route', 'true')
  await expect.poll(async () => (await gare(page))!.voyageurs, { timeout: 60_000 }).toBe(2)
  const arrivee = (await gare(page))!
  expect(Math.abs(arrivee.ecart)).toBeLessThan(30)
  await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
  await expect(bouton).not.toHaveAttribute('data-en-route', 'true')
})

test('reprendre le levier annule « Gare » : le train passe devant sans s’arrêter', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const bouton = page.getByRole('button', { name: 'Aller à la gare' })
  await bouton.click()
  await page.getByRole('button', { name: 'Doucement' }).click()
  await expect(bouton).not.toHaveAttribute('data-en-route', 'true')
  await expect.poll(async () => (await gare(page))!.ecart, { timeout: 30_000, intervals: [50] }).toBeGreaterThan(300)
  expect((await gare(page))!.voyageurs).toBe(0)
  await expect(page.getByRole('button', { name: 'Doucement' })).toHaveAttribute('aria-pressed', 'true')
})

test('toucher la gare dans le paysage y envoie le train, faire tourner la vue depuis la gare ne l’y envoie pas', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const ou = () => page.locator('canvas').evaluate((c) => {
    c.scrollIntoView({ block: 'center' })
    const r = c.getBoundingClientRect()
    const p = (c as unknown as { sonde: () => { reperes: [string, number, number][] } }).sonde().reperes.find((x) => x[0] === 'quai')!
    return { x: p[1] + r.x, y: p[2] + r.y }
  })
  const bouton = page.getByRole('button', { name: 'Aller à la gare' })
  // Train arrêté loin de la gare : un départ par erreur se verrait, au bouton allumé ou aux voyageurs montés.
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  const a = await ou()
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  // Le doigt part et revient : la gare est de nouveau dessous quand il se lève.
  await page.mouse.move(a.x + 60, a.y + 5, { steps: 4 })
  await page.mouse.move(a.x, a.y, { steps: 4 })
  await page.mouse.up()
  // Lu une seule fois, le temps que l'écran suive : une attente passerait au vert quand le train, parti par erreur, arrive.
  await page.waitForTimeout(400)
  expect(await bouton.getAttribute('data-en-route')).toBeNull()
  // La vue finit de tourner avant qu'on vise de nouveau.
  let avant = await ou()
  await expect.poll(async () => { const n = await ou(); const d = Math.hypot(n.x - avant.x, n.y - avant.y); avant = n; return d }, { timeout: 30_000 }).toBeLessThan(1.5)
  await page.mouse.click(avant.x, avant.y)
  await expect(bouton).toHaveAttribute('data-en-route', 'true')
})

test('« Gare » reste allumé jusqu’à ce que le train soit arrêté à quai, même demandé juste devant', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const bouton = page.getByRole('button', { name: 'Aller à la gare' })
  // Demandé dans l'approche du quai : il répond quand même, et la page note la vitesse au moment où il s'éteint.
  await expect.poll(async () => { const e = (await gare(page))!.ecart; return e > -400 && e < -150 }, { timeout: 60_000, intervals: [40] }).toBe(true)
  await page.evaluate(() => {
    const b = document.querySelector('.va-gare')!
    const c = document.querySelector('canvas') as unknown as { sonde: () => { vitesse: number } }
    const w = window as unknown as { suivi: { allume: boolean; vitesse: number }[] }
    w.suivi = []
    new MutationObserver(() => w.suivi.push({ allume: b.hasAttribute('data-en-route'), vitesse: c.sonde().vitesse })).observe(b, { attributes: true })
  })
  await bouton.click()
  const suivi = () => page.evaluate(() => (window as unknown as { suivi: { allume: boolean; vitesse: number }[] }).suivi)
  await expect.poll(async () => (await suivi()).length, { timeout: 30_000 }).toBe(2)
  const [debut, fin] = await suivi()
  expect(debut!.allume).toBe(true)
  expect(fin!.allume).toBe(false)
  expect(fin!.vitesse).toBeLessThan(2)
  await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
})

test('« Arrêt » juste avant la gare : « Gare » s’allume le temps de la glisse, et un appui dessus ne relance pas un tour', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const bouton = page.getByRole('button', { name: 'Aller à la gare' })
  await expect(bouton).not.toHaveAttribute('data-en-route', 'true')
  await arreterEnGare(page)
  // Il roule encore vers le quai, et l'écran le dit.
  await expect(bouton).toHaveAttribute('data-en-route', 'true')
  await expect(page.locator('.scene [role="status"]')).toHaveText('Le train s’arrête à la gare.')
  // Un petit doigt appuie sur ce qui s'allume, pendant la glisse puis juste après : le train reste à quai.
  // Les deux appuis partent de la page : d'ici, un aller-retour lent les faisait tomber après les deux secondes de répit.
  expect(await page.evaluate(() => new Promise<boolean>((fini) => {
    const b = document.querySelector<HTMLElement>('.va-gare')!
    const allume = () => b.hasAttribute('data-en-route')
    const pendant = allume()
    b.click()
    const guetter = () => {
      if (allume()) return requestAnimationFrame(guetter)
      setTimeout(() => {
        b.click()
        fini(pendant)
      }, 300)
    }
    guetter()
  })), 'le premier appui tombe pendant la glisse').toBe(true)
  await page.waitForTimeout(800)
  expect(Math.abs((await gare(page))!.ecart)).toBeLessThan(30)
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0')
  await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
})

test('pendant la glisse, « Doucement » reprend la main et « Gare » s’éteint', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const bouton = page.getByRole('button', { name: 'Aller à la gare' })
  await arreterEnGare(page)
  await expect(bouton).toHaveAttribute('data-en-route', 'true')
  await page.getByRole('button', { name: 'Doucement' }).click()
  await expect(bouton).not.toHaveAttribute('data-en-route', 'true')
})

test('au poste de conduite, le frein juste avant la gare allume « Gare » aussi', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await page.getByRole('button', { name: /^Pupitre/ }).click()
  await expect(page.getByRole('slider', { name: 'Manette du train' })).toBeVisible()
  await page.locator('canvas').evaluate((c) => new Promise<void>((fini) => {
    const guetter = () => {
      const e = (c as unknown as { sonde: () => { gare: { ecart: number } } }).sonde().gare.ecart
      if (e <= -200 || e >= -80) return requestAnimationFrame(guetter)
      document.querySelector('.manette')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
      fini()
    }
    guetter()
  }))
  await expect(page.locator('.va-gare')).toHaveAttribute('data-en-route', 'true')
  // La manette le dit aussi : le train finit tout seul.
  const manette = page.getByRole('slider', { name: 'Manette du train' })
  await expect(manette).toHaveAttribute('aria-valuetext', 'Le train va seul à la gare')
  await expect(page.locator('.va-gare')).not.toHaveAttribute('data-en-route', 'true', { timeout: 30_000 })
  await expect(manette).toHaveAttribute('aria-valuetext', 'Frein')
  expect(Math.abs((await gare(page))!.ecart)).toBeLessThan(30)
})

test('un petit doigt qui appuie plusieurs fois sur « Gare » ne fait pas repartir le train qui arrive', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const bouton = page.getByRole('button', { name: 'Aller à la gare' })
  await bouton.click()
  // Les deux appuis suivants partent de la page, à la suite, sans retour au test : le deuxième pendant qu'il
  // freine le long du quai, le troisième juste après l'arrivée, à l'image où les voyageurs montent. Lancés d'ici,
  // un aller-retour lent les faisait tomber après les deux secondes de répit, et le train repartait à bon droit :
  // en neuf images d'un dixième de seconde il était à 69 mm, la valeur vue en CI, pour 30 permis.
  expect(await page.evaluate(() => new Promise<boolean>((fini) => {
    const c = document.querySelector('canvas') as unknown as { sonde: () => { gare: { ecart: number; voyageurs: number } } }
    const bouton = document.querySelector<HTMLElement>('.va-gare')!
    let enRoute: boolean | null = null
    const voir = () => {
      const { ecart, voyageurs } = c.sonde().gare
      if (enRoute === null && ecart > -80 && ecart < -20) {
        enRoute = bouton.hasAttribute('data-en-route')
        bouton.click()
      }
      if (voyageurs < 2) return requestAnimationFrame(voir)
      setTimeout(() => {
        bouton.click()
        fini(enRoute === true)
      }, 300)
    }
    voir()
  })), 'le deuxième appui tombe avant l’arrivée').toBe(true)
  await page.waitForTimeout(800)
  expect(Math.abs((await gare(page))!.ecart)).toBeLessThan(30)
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0')
  // Il n'est pas coincé pour autant : un peu plus tard, « Gare » refait un tour.
  await page.waitForTimeout(2000)
  await bouton.click()
  await expect(bouton).toHaveAttribute('data-en-route', 'true')
  await expect.poll(async () => Number(await page.locator('canvas').getAttribute('data-vitesse')), { timeout: 5_000 }).toBeGreaterThan(20)
})

test('passer par le plan ne fait oublier ni la gare demandée, ni où était le train, ni les voyageurs', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const distance = () => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => { distance: number } }).sonde().distance)
  await page.locator('.va-gare').click()
  await expect.poll(async () => (await gare(page))!.voyageurs, { timeout: 60_000 }).toBe(2)
  await page.waitForTimeout(2200)
  await page.locator('.va-gare').click()
  await expect.poll(async () => Math.abs((await gare(page))!.ecart), { timeout: 60_000 }).toBeGreaterThan(300)
  const avant = await distance()
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect.poll(() => gare(page)).not.toBeNull()
  expect(await distance()).toBeGreaterThanOrEqual(avant)
  expect((await gare(page))!.voyageurs).toBe(2)
  await expect(page.locator('.va-gare')).toHaveAttribute('data-en-route', 'true')
  // Il y va vraiment, et s'y arrête.
  await expect.poll(async () => (await gare(page))!.voyageurs, { timeout: 90_000 }).toBeGreaterThan(2)
})

for (const [quoi, dehors, attendu] of [['appuie sur « Vite »', 0, 'true'], ['glisse hors de « Vite » avant de se lever : rien ne change', -200, 'false']] as const) {
  test(`un pouce tient l’image, l’autre ${quoi}`, async ({ page }) => {
    await enRelief(page, 'LGGGGLGGGG')
    const vite = page.getByRole('button', { name: 'Vite' })
    await vite.scrollIntoViewIfNeeded()
    await vite.evaluate((b, dehors) => {
      const r = b.getBoundingClientRect()
      const doigt = (type: string, dy: number) => b.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 9, isPrimary: false, button: 0, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 + dy }))
      doigt('pointerdown', 0)
      doigt('pointerup', dehors)
    }, dehors)
    await page.waitForTimeout(200)
    await expect(vite).toHaveAttribute('aria-pressed', attendu)
  })
}

const vitesse = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => { vitesse: number } }).sonde().vitesse)
/** Le plan, puis la vue en relief : la scène est refaite de zéro. Rend sa vitesse dès sa première image. */
async function parLePlan(page: Page) {
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect.poll(() => gare(page)).not.toBeNull()
}

test('laissé sur son élan au poste de conduite, puis envoyé à la gare : passer par le plan ne l’arrête pas en route', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await page.getByRole('button', { name: /^Pupitre/ }).click()
  await expect.poll(() => vitesse(page), { timeout: 30_000 }).toBeGreaterThan(100)
  const manette = page.getByRole('slider', { name: 'Manette du train' })
  await manette.focus()
  await page.keyboard.press('ArrowDown')
  await expect(manette).toHaveAttribute('aria-valuetext', 'Élan')
  await page.locator('.va-gare').click()
  await parLePlan(page)
  expect(await vitesse(page)).toBeGreaterThan(20)
  await expect.poll(async () => (await gare(page))!.voyageurs, { timeout: 90_000 }).toBeGreaterThan(0)
})

test('arrêt demandé juste avant la gare, puis un détour par le plan : le train finit bien le long du quai', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  await expect.poll(async () => { const e = (await gare(page))!.ecart; return e > -330 && e < -120 }, { timeout: 60_000, intervals: [40] }).toBe(true)
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await parLePlan(page)
  await expect.poll(async () => (await gare(page))!.voyageurs, { timeout: 30_000 }).toBeGreaterThan(0)
})

test('au retour du plan, personne ne remonte dans le train : le quai vide reste vide', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  // À l'ouverture, deux attendent : le troisième bonhomme n'est pas là, il ne monte pas non plus.
  const montent = () => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => { gare: { surLeQuai: number; enMontee: number } } }).sonde().gare.enMontee)
  expect(await montent()).toBe(0)
  await page.locator('.va-gare').click()
  await expect.poll(async () => (await gare(page))!.voyageurs, { timeout: 60_000 }).toBe(2)
  await page.waitForTimeout(1500)
  await parLePlan(page)
  expect(await montent()).toBe(0)
})

const coupOeil = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => { coupOeil: number } }).sonde().coupOeil)

test('dans la locomotive, à quai, on voit monter les voyageurs, puis on regarde de nouveau la voie', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await page.locator('.va-gare').click()
  expect(await coupOeil(page)).toBe(0)
  // Relevé dans la page, image par image : les voyageurs mettent moins d'une seconde à monter.
  const vu = await page.locator('canvas').evaluate(
    (c) =>
      new Promise<{ aLEcran: boolean; hesite: boolean; montentVus: number }>((fini) => {
        let [tourne, hesite, montentVus] = [false, false, 0]
        const suivre = () => {
          const s = (c as unknown as { sonde: () => { coupOeil: number; gare: { montes: number; enMontee: number }; reperes: [string, number, number][] } }).sonde()
          if (s.coupOeil === 1) tourne = true
          // Tourné vers le quai, le regard y reste jusqu'à ce que tout le monde soit monté.
          if (tourne && s.coupOeil < 1) hesite = true
          if (tourne) montentVus = Math.max(montentVus, s.gare.enMontee)
          if (s.gare.montes === 0 || !tourne || s.gare.enMontee > 0) return requestAnimationFrame(suivre)
          const [, x, y] = s.reperes.find((r) => r[0] === 'quai')!
          fini({ aLEcran: x > 0 && x < c.clientWidth && y > 0 && y < c.clientHeight, hesite, montentVus })
        }
        suivre()
      }),
  )
  expect(vu).toEqual({ aLEcran: true, hesite: false, montentVus: 2 })
  await expect.poll(() => coupOeil(page), { timeout: 30_000 }).toBe(0)
  // Toujours à l'arrêt : c'est bien le regard qui est revenu, pas le train qui est parti.
  expect((await gare(page))!.montes).toBeGreaterThan(0)
})

test('dans la locomotive, repartir pendant que les voyageurs montent rend aussitôt la voie', async ({ page }) => {
  await enRelief(page, 'GGGGGGGG')
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await page.locator('.va-gare').click()
  await expect.poll(() => coupOeil(page), { timeout: 60_000, intervals: [40] }).toBe(1)
  await page.getByRole('button', { name: 'Doucement' }).evaluate((b) => (b as HTMLElement).click())
  await expect.poll(() => coupOeil(page), { timeout: 20_000 }).toBe(0)
})

test.describe('en mouvements réduits', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('la vue ne tourne pas toute seule vers le quai', async ({ page }) => {
    await enRelief(page, 'LGGGGLGGGG')
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await page.locator('.va-gare').click()
    await expect.poll(async () => (await gare(page))!.montes, { timeout: 60_000 }).toBeGreaterThan(0)
    await page.waitForTimeout(700)
    expect(await coupOeil(page)).toBe(0)
  })
})

test('sur un écran de 320 px, rien n’est écrit par-dessus le quai à l’ouverture', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await enRelief(page, 'GGGGGGGG')
  await expect(page.getByText('Glissez pour tourner autour.')).toBeHidden()
})

test('avoir insisté sur « Gare » pendant la glisse ne s’oublie pas avec un détour par le plan', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  await arreterEnGare(page)
  await expect(page.locator('.va-gare')).toHaveAttribute('data-en-route', 'true')
  // Tout se joue dans la page : la glisse est courte, et un aller-retour du test pouvait la manquer.
  // L'appui et le passage au plan partent ensemble. Au retour, l'appui de trop tombe à l'instant même
  // où « Gare » s'éteint à l'arrivée : il est dans le répit, si lente que soit la machine.
  const versLePlan = await page.getByRole('button', { name: 'Plan', exact: true }).elementHandle()
  const enGlisse = await page.evaluate((plan) => {
    const page = window as unknown as { appuiDeTrop?: boolean }
    const gare = () => document.querySelector<HTMLElement>('.va-gare')
    const glissait = gare()!.hasAttribute('data-en-route')
    gare()!.click()
    ;(plan as HTMLElement).click()
    let parti = false
    let revu = false
    const guet = new MutationObserver(() => {
      const bouton = gare()
      if (!document.querySelector('canvas')) parti = true
      if (!parti || !bouton) return
      if (bouton.hasAttribute('data-en-route')) revu = true
      else if (revu) {
        guet.disconnect()
        bouton.click()
        page.appuiDeTrop = true
      }
    })
    guet.observe(document.body, { subtree: true, childList: true, attributes: true })
    return glissait
  }, versLePlan)
  expect(enGlisse).toBe(true)
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.getByRole('button', { name: 'En relief' }).click()
  await page.waitForFunction(() => (window as unknown as { appuiDeTrop?: boolean }).appuiDeTrop)
  await page.waitForTimeout(800)
  // Lu une seule fois : une attente laisserait au train reparti le temps de faire son tour et de s'arrêter de nouveau.
  expect(await page.locator('canvas').getAttribute('data-vitesse')).toBe('0')
  expect(Math.abs((await gare(page))!.ecart)).toBeLessThan(30)
})

test('« Gare » allumé par le frein ne se peint ni ne se dit comme « Gare » demandé', async ({ page }) => {
  await enRelief(page, 'LGGGGLGGGG')
  const bouton = page.locator('.va-gare')
  const fond = () => bouton.evaluate((b) => getComputedStyle(b).backgroundColor)
  const etat = page.locator('.scene [role="status"]')
  await bouton.click()
  await expect(etat).toHaveText('Le train va à la gare.')
  await expect(bouton).not.toHaveAttribute('data-frein')
  const demande = await fond()
  await page.getByRole('button', { name: 'Doucement' }).click()
  await expect(bouton).not.toHaveAttribute('data-en-route')
  const eteint = await fond()
  // La glisse est courte : la page relève elle-même la couleur et la phrase à l'instant où le frein allume le bouton.
  await bouton.evaluate((b) => {
    const releve = window as unknown as { frein?: { fond: string; etat: string } }
    new MutationObserver(() => {
      if (b.hasAttribute('data-frein')) releve.frein ??= { fond: getComputedStyle(b).backgroundColor, etat: document.querySelector('.scene [role="status"]')!.textContent! }
    }).observe(b.parentElement!, { subtree: true, attributes: true, childList: true, characterData: true })
  })
  await arreterEnGare(page)
  const frein = () => page.evaluate(() => (window as unknown as { frein?: { fond: string; etat: string } }).frein)
  await expect.poll(frein).toBeDefined()
  expect((await frein())!.etat).toBe('Le train s’arrête à la gare.')
  expect((await frein())!.fond).not.toBe(demande)
  expect((await frein())!.fond).not.toBe(eteint)
})
