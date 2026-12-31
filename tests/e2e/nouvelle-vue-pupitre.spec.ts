import { expect, test, type Page } from '@playwright/test'
import type { SondeRelief } from '../../src/babylon/relief'
/** Ce que le son dit de lui-même (voir `src/trois/son.ts`). */
interface SondeSon {
  fichiers: Record<string, string>
  avertisseur: string | null
  carillons: number
  notes: number[]
  montees: number
}

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 180_000 })

/** La petite carte, la partition et le pupitre : les mêmes gestes dans la vue de toujours et dans la nouvelle. */
const OVALE = '/#circuit=LGGGGLGGGG&nom=Ovale'
const HUIT = '/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Le%20huit'
const VUES = ['Vue actuelle', 'Nouvelle vue'] as const
type Nom = (typeof VUES)[number]

const toile = (page: Page) => page.locator('.scene canvas')
const sonde = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => SondeRelief }).sonde())
const sondeSon = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sondeSon: () => SondeSon | null }).sondeSon())
const vitesse = (page: Page) => toile(page).evaluate((c) => {
  const s = (c as unknown as { sonde: () => { vitesse?: number; train?: { vitesse: number } } }).sonde()
  return s.train?.vitesse ?? s.vitesse!
})
const manette = (page: Page) => page.getByRole('slider', { name: 'Manette du train' })
const lente = { timeout: 90_000 }

async function peinte(page: Page) {
  await expect.poll(async () => (await sonde(page))?.prete ?? false, lente).toBe(true)
  const { images } = await sonde(page)
  await expect.poll(async () => (await sonde(page)).images, lente).toBeGreaterThan(images + 2)
}
const comparer = (page: Page, vue: Nom) => page.getByRole('group', { name: 'Comparer les deux vues en relief' }).getByRole('button', { name: vue }).click()
async function ouvrir(page: Page, vue: Nom = 'Nouvelle vue', adresse = OVALE) {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-nouvelle-vue', 'oui'))
  await page.goto(adresse)
  await page.getByRole('button', { name: 'En relief' }).click()
  await comparer(page, vue)
  if (vue === 'Nouvelle vue') await peinte(page)
}

for (const vue of VUES) {
  test(`${vue}, le pupitre : la manette tire, freine, et « Gare » conduit tout seul jusqu’au quai de la petite carte`, async ({ page }) => {
    await ouvrir(page, vue)
    // La vue de toujours n'a son pupitre que dans la locomotive ; la nouvelle n'a pas encore de cabine.
    if (vue === 'Vue actuelle') await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await expect(page.getByRole('group', { name: 'Vitesse du train' })).toBeVisible()
    await page.getByRole('button', { name: 'Poste de conduite' }).click()
    await expect(page.getByRole('group', { name: 'Vitesse du train' })).toHaveCount(0)
    await manette(page).focus()
    await page.keyboard.press('End')
    await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Traction 3')
    await expect.poll(() => vitesse(page), lente).toBeGreaterThan(200)
    await expect.poll(async () => Number(await page.locator('.compteur .chiffre').textContent()), lente).toBeGreaterThan(60)
    await page.keyboard.press('Home')
    await expect.poll(() => vitesse(page), lente).toBe(0)
    await expect(page.locator('.compteur .chiffre')).toHaveText('0')

    await page.getByRole('button', { name: 'Aller à la gare' }).click()
    await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Le train va seul à la gare')
    // Le frein l'a déjà arrêté au quai : « montent » est encore écrit, on attend qu'il soit reparti, puis revenu d'un tour.
    await expect(page.locator('.voyage')).not.toContainText('mont', lente)
    await expect(page.locator('.voyage')).toContainText('mont', lente)
    await expect(manette(page)).toHaveAttribute('aria-valuetext', 'Frein', lente)
    const milieux = await page.locator('.mini-carte').evaluate((s) => ['.train', '.quai'].map((q) => {
      const b = s.querySelector(q)!.getBoundingClientRect()
      return [b.x + b.width / 2, b.y + b.height / 2] as const
    }))
    expect(Math.hypot(milieux[0]![0] - milieux[1]![0], milieux[0]![1] - milieux[1]![1]), 'le rond est sur la gare').toBeLessThan(8)
    // On l'entend arriver, monter les voyageurs, puis siffler.
    await expect.poll(async () => (await sondeSon(page))?.carillons ?? 0, lente).toBeGreaterThan(0)
    expect((await sondeSon(page))!.montees).toBeGreaterThan(0)
    await page.getByRole('button', { name: /du train$/ }).last().click()
    await expect.poll(async () => (await sondeSon(page))?.avertisseur ?? null).not.toBeNull()
    // Trois boutons et pupitre se passent la main.
    await page.getByRole('button', { name: 'Poste de conduite' }).click()
    await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
  })

  test(`${vue}, la partition : le train joue l’air en roulant, et la note se voit dessus`, async ({ page }) => {
    await ouvrir(page, vue)
    await page.getByRole('button', { name: 'Clochettes', exact: true }).click()
    await expect(page.getByRole('group', { name: 'Les clochettes' }).getByRole('status')).toHaveText('Frère Jacques')
    await page.evaluate(() => {
      const w = window as unknown as { sautees: Set<string> }
      w.sautees = new Set()
      new MutationObserver((l) => l.forEach((m) => w.sautees.add((m.target as HTMLElement).getAttribute('aria-label')!))).observe(document.querySelector('.portee')!, { subtree: true, attributeFilter: ['data-joue'] })
    })
    await page.getByRole('button', { name: 'Rouler vite' }).click()
    await expect.poll(async () => ((await sondeSon(page))?.notes ?? []).join(' '), lente).toContain('72 74 76 72 72 74 76 72')
    await expect.poll(() => page.evaluate(() => (window as unknown as { sautees: Set<string> }).sautees.size), lente).toBe(8)
    // Une note posée s'entend, train arrêté ou non, et se garde.
    await page.getByRole('slider', { name: 'Clochette 3', exact: true }).focus()
    await page.keyboard.press('End')
    await expect.poll(async () => (await sondeSon(page))!.notes).toContain(83)
    expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-train-v1')!) as { melodie: number[] }).melodie)).toEqual([0, 1, 6, 0, 0, 1, 2, 0])
  })
}

test('la petite carte suit le train sur la voie, pont compris', async ({ page }) => {
  await ouvrir(page, 'Nouvelle vue', HUIT)
  await expect(page.locator('.mini-carte .pont')).not.toHaveCount(0)
  const place = () => page.locator('.mini-carte .train').evaluate((g) => {
    const m = (g as unknown as SVGGElement).transform.baseVal.getItem(0).matrix
    const voie = document.querySelector<SVGPathElement>('.mini-carte .voie')!
    let ecart = Infinity
    for (let l = 0, n = voie.getTotalLength(); l < n; l += 4) {
      const p = voie.getPointAtLength(l)
      ecart = Math.min(ecart, Math.hypot(p.x - m.e, p.y - m.f))
    }
    return { x: m.e, y: m.f, ecart }
  })
  const a = await place()
  let b = a
  await expect.poll(async () => {
    b = await place()
    return Math.hypot(b.x - a.x, b.y - a.y)
  }, lente).toBeGreaterThan(150)
  expect(b.ecart).toBeLessThan(6)
})

test('« Son » coupe le train et le remet ; coupé dans Réglages, il le dit', async ({ page }) => {
  await ouvrir(page)
  const son = page.getByRole('button', { name: 'Son', exact: true })
  await expect(son).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => Object.keys((await sondeSon(page))?.fichiers ?? {})).toContain('rouesJoint')
  // Un petit doigt tape deux fois : coupé, il le reste.
  await son.dblclick()
  await expect(son).toHaveAttribute('aria-pressed', 'false')
  expect(await sondeSon(page)).toBeNull()
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  expect(await sondeSon(page)).toBeNull()
  // Au clavier, deux appuis voulus passent toujours.
  await son.press('Enter')
  await expect.poll(() => sondeSon(page)).not.toBeNull()

  await page.evaluate(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ son: true, volumes: { train: 'coupe', voix: 'coupe', ambiance: 'coupe' } })))
  await comparer(page, 'Vue actuelle')
  await comparer(page, 'Nouvelle vue')
  await expect(son).toHaveAttribute('aria-pressed', 'false')
  await son.click()
  await expect(page.getByText('Le son est coupé dans Réglages')).toBeVisible()
})

test('l’angle choisi passe d’une vue à l’autre, et retour', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ouvrir(page)
  const quai = () => toile(page).evaluate((c) => {
    const s = (c as unknown as { sonde: () => { reperes: [string, number, number][]; paysage: { reperes?: [string, number, number][] } } }).sonde()
    const [, x, y] = [...(s.paysage.reperes ?? []), ...s.reperes].find((r) => r[0] === 'quai')!
    return [x, y] as const
  })
  await toile(page).evaluate((c) => c.scrollIntoView({ block: 'center' }))
  const depart = await quai()
  const b = (await toile(page).boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2 + 80, b.y + b.height / 2 + 20, { steps: 5 })
  await page.mouse.up()
  // L'élan s'éteint.
  await expect.poll(async () => {
    const a = await quai()
    const { images } = await sonde(page)
    await expect.poll(async () => (await sonde(page)).images, lente).toBeGreaterThan(images + 3)
    return (await quai()).join() === a.join()
  }, lente).toBe(true)
  const tourne = await quai()
  expect(Math.hypot(tourne[0] - depart[0], tourne[1] - depart[1])).toBeGreaterThan(40)
  await comparer(page, 'Vue actuelle')
  await expect(toile(page)).toHaveAttribute('data-vitesse', /\d+/, lente)
  const actuelle = await quai()
  expect(Math.hypot(actuelle[0] - tourne[0], actuelle[1] - tourne[1]), 'le quai au même endroit de l’image').toBeLessThan(12)
  await comparer(page, 'Nouvelle vue')
  await peinte(page)
  const revenue = await quai()
  expect(Math.hypot(revenue[0] - tourne[0], revenue[1] - tourne[1])).toBeLessThan(3)
  // Remise d'aplomb, elle l'est aussi à côté.
  await page.getByRole('button', { name: 'Tout voir' }).click()
  await expect.poll(async () => (await quai()).join()).toBe(depart.join())
})

test('la partition ouverte, le circuit se cadre entre elle et les boutons, et les vitesses ne bougent pas', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await ouvrir(page)
  const levier = async () => {
    const [l, s] = [(await page.locator('.levier').boundingBox())!, (await page.locator('.scene').boundingBox())!]
    return Math.round(s.y + s.height - l.y)
  }
  const avant = await levier()
  await page.getByRole('button', { name: 'Clochettes', exact: true }).click()
  await peinte(page)
  expect(await levier()).toBe(avant)
  const [cadre, panneau, ronds] = await page.locator('.scene').evaluate((s) => [s, s.querySelector('.partition')!, s.querySelector('.rond')!].map((e) => e.getBoundingClientRect().toJSON() as DOMRect))
  for (const [nom, x, y] of (await sonde(page)).reperes) {
    expect(x > 0 && x < cadre!.width, `${nom} ${x}`).toBe(true)
    expect(y, nom).toBeLessThan(panneau!.top - cadre!.top)
    expect(y, nom).toBeGreaterThan(ronds!.bottom - cadre!.top - 12)
  }
})

for (const { nom, taille, texte } of [
  { nom: '320 × 568', taille: { width: 320, height: 568 }, texte: 100 },
  { nom: '390 × 844', taille: { width: 390, height: 844 }, texte: 100 },
  { nom: '390 × 844, texte à 200 %', taille: { width: 390, height: 844 }, texte: 200 },
  { nom: '568 × 320, couché', taille: { width: 568, height: 320 }, texte: 100 },
  { nom: '844 × 390, couché', taille: { width: 844, height: 390 }, texte: 100 },
]) {
  test(`${nom} : au pupitre, rien ne se couvre, « Tout voir » compris, et ce qui conduit fait 60 px`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    await page.setViewportSize(taille)
    if (texte !== 100) await page.addInitScript((t) => document.addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', `<style>html { font-size: ${t}% !important }</style>`)), texte)
    await ouvrir(page)
    // Couché : l'image et les deux boutons qui comparent tiennent ensemble dans l'écran.
    if (taille.width > taille.height) {
      const [haut, bas] = await Promise.all([page.locator('.comparer').boundingBox(), page.locator('.scene').boundingBox()])
      expect(bas!.y + bas!.height - haut!.y).toBeLessThanOrEqual(taille.height)
    }
    await page.getByRole('button', { name: 'Poste de conduite' }).click()
    await toile(page).evaluate((c) => c.scrollIntoView({ block: 'center' }))
    const b = (await toile(page).boundingBox())!
    const [x, y] = [b.x + b.width * 0.65, taille.height * 0.55]
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - 60, y, { steps: 5 })
    await page.mouse.up()
    await expect(page.locator('.tout-voir')).toBeVisible()
    const [cadre, ...boites] = await page.locator('.scene, .scene .en-chantier, .scene .rond, .scene .voyage, .scene .va-gare, .scene .mini-carte, .scene .compteur, .scene .manette, .scene .vers-pupitre, .scene .avertisseur, .scene .tout-voir').evaluateAll((l) => l.map((e) => ({ nom: e.getAttribute('class')!, ...(e.getBoundingClientRect().toJSON() as DOMRect) })))
    expect(boites).toHaveLength(13)
    for (const a of boites) {
      expect(a.left, a.nom).toBeGreaterThanOrEqual(cadre!.left - 1)
      expect(a.right, a.nom).toBeLessThanOrEqual(cadre!.right + 1)
      // Au plus petit téléphone couché, la manette dépasse d'un cheveu, comme dans la vue de toujours : ses crans gardent 60 px.
      expect(a.bottom, a.nom).toBeLessThanOrEqual(cadre!.bottom + 1)
      if (/vers-pupitre|avertisseur|tout-voir|va-gare/.test(a.nom)) expect(Math.min(a.width, a.height), a.nom).toBeGreaterThanOrEqual(59.5)
      for (const c of boites) if (a !== c) expect(a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1, `${a.nom} couvre ${c.nom}`).toBe(false)
    }
    for (const c of [-1, 0, 1, 2, 3]) expect((await page.locator(`.manette [data-cran="${c}"]`).boundingBox())!.height).toBeGreaterThanOrEqual(59.5)
  })
}
