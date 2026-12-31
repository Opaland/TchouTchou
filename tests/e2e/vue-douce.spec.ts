import { expect, test, type Page } from '@playwright/test'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 150_000 })

interface Sonde {
  vitesse: number
  pente: number
  vehicules: { roulis: number; secousse: number }[]
  cabine: { douce: boolean; champ: number; horizon: number }
}
const sonde = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())
const bouton = (page: Page) => page.getByRole('button', { name: 'Vue douce' })
const SANS_BOUTONS = '.scene > :not(.toile) { visibility: hidden !important }'

/** Un huit à pont : deux rampes et des courbes des deux côtés. */
async function monter(page: Page) {
  await page.goto('/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Essai')
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect.poll(async () => (await sonde(page)).vitesse, { timeout: 30_000 }).toBeGreaterThanOrEqual(0)
}
/** Relève, image après image, ce que l'œil subit pendant que le train parcourt une montée puis une descente. */
const releverLePont = (page: Page) =>
  page.locator('canvas').evaluate(async (c) => {
    const lire = () => (c as unknown as { sonde: () => Sonde }).sonde()
    const vu = { vitesse: 0, roulis: 0, secousse: 0, haut: 1, bas: 0 }
    let [montee, descente] = [false, false]
    for (const fin = performance.now() + 100_000; !(montee && descente) && performance.now() < fin; ) {
      await new Promise(requestAnimationFrame)
      const s = lire()
      montee ||= s.pente > 0.15
      descente ||= s.pente < -0.15
      vu.vitesse = Math.max(vu.vitesse, s.vitesse)
      vu.haut = Math.min(vu.haut, s.cabine.horizon)
      vu.bas = Math.max(vu.bas, s.cabine.horizon)
      for (const v of s.vehicules) {
        vu.roulis = Math.max(vu.roulis, Math.abs(v.roulis))
        vu.secousse = Math.max(vu.secousse, v.secousse)
      }
    }
    return { ...vu, pont: montee && descente }
  })

test('vue douce : l’horizon ne bouge plus, le train ne penche ni ne tressaute, et « Vite » va moins vite', async ({ page }) => {
  await monter(page)
  await expect(bouton(page)).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(async () => (await sonde(page)).vitesse, { timeout: 60_000 }).toBeGreaterThan(230)
  const ordinaire = await releverLePont(page)
  expect(ordinaire.pont).toBe(true)
  // Sans elle, tout bouge : c'est ce qu'elle doit arrêter.
  expect(ordinaire.bas - ordinaire.haut).toBeGreaterThan(0.05)
  expect(ordinaire.secousse).toBeGreaterThan(0)

  await bouton(page).click()
  await expect(bouton(page)).toHaveAttribute('aria-pressed', 'true')
  // Il ralentit et se redresse, sans à-coup.
  await expect.poll(async () => { const s = await sonde(page); return s.vitesse <= 190 && s.vehicules.every((v) => Math.abs(v.roulis) < 0.05) }, { timeout: 60_000 }).toBe(true)
  await page.getByRole('button', { name: 'Klaxon' }).click()
  const douce = await releverLePont(page)
  expect(douce.pont).toBe(true)
  expect(douce.vitesse).toBeLessThanOrEqual(190)
  expect(douce.roulis).toBeLessThan(0.05)
  expect(douce.secousse).toBe(0)
  expect(douce.bas - douce.haut).toBeLessThan(0.001)
})

test('vue douce : l’image s’élargit, avant et après, et le choix est retrouvé en revenant', async ({ page }, info) => {
  await monter(page)
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect.poll(async () => (await sonde(page)).vitesse, { timeout: 60_000 }).toBe(0)
  const photo = async (nom: string) => {
    const png = await page.locator('canvas').screenshot({ scale: 'css', style: SANS_BOUTONS })
    await info.attach(nom, { body: png, contentType: 'image/png' })
    return png
  }
  expect((await sonde(page)).cabine).toMatchObject({ douce: false, champ: 68 })
  const avant = await photo('avant')
  // Au clavier.
  await bouton(page).focus()
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await sonde(page)).cabine).toMatchObject({ douce: true, champ: 80 })
  const apres = await photo('après')
  const change = await page.evaluate(async (images) => {
    const [a, b] = await Promise.all(images.map(async (png) => {
      const i = new Image()
      i.src = `data:image/png;base64,${png}`
      await i.decode()
      const f = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height })
      const t = f.getContext('2d')!
      t.drawImage(i, 0, 0)
      return t.getImageData(0, 0, i.width, i.height).data
    }))
    let n = 0
    for (let i = 0; i < a!.length; i += 4) if (Math.abs(a![i]! - b![i]!) + Math.abs(a![i + 1]! - b![i + 1]!) + Math.abs(a![i + 2]! - b![i + 2]!) > 60) n++
    return n / (a!.length / 4)
  }, [avant.toString('base64'), apres.toString('base64')])
  expect(change, 'la part de l’image qui change').toBeGreaterThan(0.1)

  // En relief, elle ne change rien ; de retour dans la locomotive, elle est toujours là.
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(bouton(page)).toHaveCount(0)
  await expect.poll(async () => (await sonde(page)).cabine).toMatchObject({ douce: false, champ: 50 })
  await page.reload()
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(bouton(page)).toHaveAttribute('aria-pressed', 'true')
})

test('« moins d’animations » sur l’appareil l’allume, le mode casque la garde, et on peut l’éteindre', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await monter(page)
  await expect(bouton(page)).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Mode casque' }).click()
  await expect(page.locator('.scene')).toHaveAttribute('data-casque', 'true')
  expect((await sonde(page)).cabine).toMatchObject({ douce: true, champ: 80 })
  await page.keyboard.press('Escape')
  await bouton(page).click()
  await expect(bouton(page)).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(async () => (await sonde(page)).cabine).toMatchObject({ douce: false, champ: 68 })
  await page.reload()
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(bouton(page)).toHaveAttribute('aria-pressed', 'false')
})

for (const [l, h] of [[320, 568], [375, 667], [390, 700], [412, 839], [667, 375], [844, 390], [1280, 800]] as const) {
  for (const pupitre of [false, true]) {
    test(`${l} × ${h}${pupitre ? ', au pupitre' : ''} : le bouton « Vue douce » est grand comme un doigt d’enfant et ne recouvre rien`, async ({ page }) => {
      await page.setViewportSize({ width: l, height: h })
      await page.addInitScript((p) => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ pupitre: p })), pupitre)
      await monter(page)
      await expect(page.locator('.scene .mini-carte')).toBeVisible()
      if (pupitre) await expect(page.locator('.scene .compteur')).toBeVisible()
      await bouton(page).scrollIntoViewIfNeeded()
      const { ici, cadre, voisins, autres } = await page.locator('.scene').evaluate((s) => {
        const boite = (e: Element) => ({ nom: e.getAttribute('aria-label') ?? e.className, ...(e.getBoundingClientRect().toJSON() as DOMRect) })
        return { ici: boite(s.querySelector('.vers-vue-douce')!), cadre: boite(s), voisins: [...s.querySelectorAll('.pile button')].map(boite), autres: [...s.querySelectorAll('.rond, .levier, .voyage, .va-gare, .mini-carte, .compteur, .manette')].filter((e) => e.getClientRects().length > 0).map(boite) }
      })
      expect(ici.width).toBeGreaterThanOrEqual(60)
      expect(ici.height).toBeGreaterThanOrEqual(60)
      expect(ici.left).toBeGreaterThanOrEqual(cadre.left)
      expect(ici.right).toBeLessThanOrEqual(cadre.right)
      // Assez loin du klaxon pour qu'un petit doigt ne touche pas l'un pour l'autre.
      const klaxon = voisins.at(-1)!
      expect(Math.max(klaxon.left - ici.right, ici.left - klaxon.right, klaxon.top - ici.bottom, ici.top - klaxon.bottom)).toBeGreaterThanOrEqual(12)
      // Ni lui, ni « Pupitre » et le klaxon qu'il a poussés.
      for (const v of voisins) for (const a of autres) expect(Math.min(a.right, v.right) - Math.max(a.left, v.left) > 1 && Math.min(a.bottom, v.bottom) - Math.max(a.top, v.top) > 1, `« ${v.nom} » recouvre « ${a.nom} »`).toBe(false)
    })
  }
}
