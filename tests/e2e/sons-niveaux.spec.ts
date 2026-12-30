import { expect, test, type ElementHandle, type Page } from '@playwright/test'
import { franchirLaPorte } from './porte'
import { passages } from '../../src/domaine/gare'
import { BAISSE } from '../../src/domaine/sons'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 240_000 })

interface Sonde {
  fichiers: Record<string, 'attente' | 'pret' | 'echec'>
  moteur: 'synthese' | 'fichier'
  echappements: number
  avertisseur: 'synthese' | 'fichier' | null
  clochettes: number
  sonnettes: number
}
const sondeSon = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sondeSon: () => Sonde | null }).sondeSon())
const prets = async (page: Page) => {
  const s = await sondeSon(page)
  return s ? Object.values(s.fichiers).every((e) => e === 'pret') : false
}

/**
 * La mesure se fait sur le fil du son, et se date à son horloge. Faite sur le fil de la page, elle dépendait de la
 * machine : sur une machine lente, la fenêtre d'un avertisseur s'ouvrait après le coup (tram-train à +1,3 dB pour
 * +2,5 en CI), et le tintement était déjà retombé quand on le remarquait (-28,9 dB pour -24).
 * `filtres` dit ce qu'on écoute. La règle de contenu du site est levée dans ce fichier : elle refuse le module de mesure.
 */
test.use({ bypassCSP: true })

async function brancherLaMesure(page: Page, filtres: { type: BiquadFilterType; frequency: number; Q?: number }[]) {
  await page.addInitScript((filtres) => {
    const mesure = { ctx: null as BaseAudioContext | null, blocs: [] as { t: number; duree: number; somme: number; nombre: number }[] }
    ;(window as unknown as { mesure: typeof mesure }).mesure = mesure
    // Un bloc de 4 096 échantillons à la fois.
    const code = `registerProcessor('mesure', class extends AudioWorkletProcessor {
      somme = 0; nombre = 0; debut = 0
      process(entrees) {
        if (!this.nombre) this.debut = currentTime
        for (const x of entrees[0][0] ?? []) this.somme += x * x
        this.nombre += 128
        if (this.nombre >= 4096) {
          this.port.postMessage({ t: this.debut, duree: this.nombre / sampleRate, somme: this.somme, nombre: this.nombre })
          this.somme = this.nombre = 0
        }
        return true
      }
    })`
    const module = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
    const prises = new WeakMap<BaseAudioContext, AudioNode>()
    const brancher = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      const ctx = this.context
      if (a[0] === ctx.destination) {
        let prise = prises.get(ctx)
        if (!prise) {
          const chaine = filtres.map((f) => new BiquadFilterNode(ctx, f))
          chaine.reduce((avant, apres) => (brancher.call(avant, apres), apres))
          prises.set(ctx, (prise = chaine[0]!))
          mesure.ctx = ctx
          void ctx.audioWorklet.addModule(module).then(() => {
            const noeud = new AudioWorkletNode(ctx, 'mesure')
            noeud.port.onmessage = (e) => mesure.blocs.push(e.data)
            brancher.call(chaine.at(-1)!, noeud)
            // La prise ne rend que du silence : elle doit être branchée pour travailler.
            brancher.call(noeud, ctx.destination)
          })
        }
        brancher.call(this, prise)
      }
      return brancher.apply(this, a)
    } as typeof AudioNode.prototype.connect
  }, filtres)
}
/** Ce qu'un petit haut-parleur de téléphone rend : de 500 Hz à 10 kHz. */
const ecouter = (page: Page) => brancherLaMesure(page, [{ type: 'highpass', frequency: 500 }, { type: 'lowpass', frequency: 10_000 }])

/**
 * Le niveau, en décibels, de ce qui sort pendant `ms` millisecondes de son. `bouton` est appuyé à l'ouverture de la
 * fenêtre, dans la même tâche : l'appui et la mesure ne se quittent pas, même sur une machine lente.
 */
const niveau = (page: Page, ms: number, bouton?: ElementHandle) =>
  page.evaluate(
    async ({ ms, bouton }) => {
      const m = (window as unknown as { mesure: { ctx: AudioContext; blocs: { t: number; somme: number; nombre: number }[] } }).mesure
      const debut = m.ctx.currentTime
      const fin = debut + ms / 1000
      ;(bouton as HTMLElement | undefined)?.click()
      // Son coupé, l'horloge du son est arrêtée : on n'attend pas au-delà.
      const limite = performance.now() + ms + 5000
      while (m.ctx.state !== 'closed' && !m.blocs.some((b) => b.t >= fin) && performance.now() < limite) await new Promise((r) => setTimeout(r, 50))
      let somme = 0
      let nombre = 0
      for (const b of m.blocs) {
        if (b.t < debut || b.t >= fin) continue
        somme += b.somme
        nombre += b.nombre
      }
      return 10 * Math.log10(somme / Math.max(1, nombre) + 1e-12)
    },
    { ms, bouton },
  )

async function regler(page: Page, reglages: Record<string, unknown>) {
  await page.addInitScript((r) => localStorage.setItem('tchoutchou-train-v1', r), JSON.stringify(reglages))
}
/** Un circuit ouvert par son lien, puis mis en relief. */
async function ouvrir(page: Page, lettres: string) {
  await page.goto(`/#circuit=${lettres}&nom=Essai`)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
  await page.locator('.scene').scrollIntoViewIfNeeded()
}
const vite = async (page: Page) => {
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(async () => Number(await page.locator('canvas').getAttribute('data-vitesse')), { timeout: 20_000 }).toBeGreaterThan(260)
}

const TRAINS = [
  ['Locomotive à piles', 'Klaxon'],
  ['Locomotive vapeur', 'Sifflet'],
  ['Locomotive diesel', 'Corne'],
  ['Train à grande vitesse', 'Deux tons'],
  ['Tram-train de l’Ouest lyonnais', 'Cloche'],
  ['Train régional à étage', 'Trompe'],
  ['Locomotive de marchandises', 'Grosse corne'],
  ['Petit autorail bleu', 'Tut-tut'],
] as const

test('les huit trains s’entendent à des niveaux voisins sur un téléphone, et chaque avertisseur passe au-dessus', async ({ page }) => {
  await ecouter(page)
  await regler(page, { son: true, modele: 'electrique', nuit: false, ambiance: false })
  await ouvrir(page, 'GGGGGGGG')
  await vite(page)
  const moteurs: number[] = []
  const lignes: string[] = []
  for (const [train, avertisseur] of TRAINS) {
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await page.getByRole('button', { name: train, exact: true }).click()
    await expect.poll(() => prets(page), { timeout: 30_000 }).toBe(true)
    // C'est bien l'enregistrement de ce train qu'on mesure, pas le bruit calculé qui l'attend.
    if (train === 'Locomotive vapeur') await expect.poll(async () => (await sondeSon(page))!.echappements, { timeout: 30_000 }).toBeGreaterThan(0)
    else await expect.poll(async () => (await sondeSon(page))!.moteur, { message: train, timeout: 30_000 }).toBe('fichier')
    await page.waitForTimeout(1500)
    const moteur = await niveau(page, 4000)
    const appui = await page.getByRole('button', { name: new RegExp(`^${avertisseur}.* du train$`) }).elementHandle()
    const avec = await niveau(page, 900, appui!)
    expect.soft((await sondeSon(page))!.avertisseur, `${train} : avertisseur enregistré`).toBe('fichier')
    moteurs.push(moteur)
    lignes.push(`${train} : ${moteur.toFixed(1)} dB, avertisseur +${(avec - moteur).toFixed(1)}`)
    expect.soft(avec - moteur, `${train} : avertisseur`).toBeGreaterThan(2.5)
    await page.waitForTimeout(3000)
  }
  console.log(lignes.join('\n'))
  expect(Math.max(...moteurs) - Math.min(...moteurs), lignes.join(' ; ')).toBeLessThan(7)
})

test('l’ambiance s’entend train arrêté, bien en dessous du train, et se coupe avec le son', async ({ page }) => {
  await ecouter(page)
  await ouvrir(page, 'GGGGGGGG')
  await vite(page)
  await expect.poll(() => prets(page), { timeout: 30_000 }).toBe(true)
  await page.waitForTimeout(1500)
  const roule = await niveau(page, 4000)
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0', { timeout: 15_000 })
  await page.waitForTimeout(5000)
  const jour = await niveau(page, 5000)
  expect(jour).toBeGreaterThan(-65)
  expect(roule - jour).toBeGreaterThan(7)
  await page.getByRole('button', { name: 'Nuit' }).click()
  await page.waitForTimeout(3000)
  const nuit = await niveau(page, 4000)
  expect(nuit).toBeGreaterThan(-65)
  expect((await sondeSon(page))!.fichiers).toHaveProperty('ambianceGrillons', 'pret')
  await page.getByRole('button', { name: 'Son', exact: true }).click()
  expect(await niveau(page, 1500)).toBeLessThan(-90)
})

test('l’ambiance s’éteint dans les Réglages, et le choix reste sur l’appareil', async ({ page }) => {
  await ecouter(page)
  await page.goto('/')
  await page.getByRole('navigation').getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  const groupe = page.getByRole('group', { name: 'L’ambiance' })
  const case_ = groupe.getByRole('radio', { name: 'Coupé' })
  await expect(case_).not.toBeChecked()
  expect((await case_.locator('xpath=..').boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await case_.check()
  await page.reload()
  await page.getByRole('navigation').getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  await expect(case_).toBeChecked()
  await ouvrir(page, 'GGGGGGGG')
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0', { timeout: 15_000 })
  await page.waitForTimeout(6000)
  expect(await niveau(page, 2000)).toBeLessThan(-80)
  expect(Object.keys((await sondeSon(page))!.fichiers)).not.toContain('ambianceOiseaux')
})

for (const allure of ['Rouler doucement', 'Rouler vite']) {
  test(`${allure} : la clochette tinte une fois à chaque passage, dans les deux vues, et la sonnette du passage à niveau sonne`, async ({ page }) => {
    await ecouter(page)
    // Un rond avec un rail à clochette d'un côté et un passage à niveau de l'autre.
    await ouvrir(page, 'GGGGKGGGGP')
    await page.getByRole('button', { name: allure }).click()
    await expect.poll(() => prets(page), { timeout: 30_000 }).toBe(true)
    // Le compte des tintements et la distance parcourue, lus au même instant.
    const lire = () =>
      page.locator('canvas').evaluate((c) => {
        const t = c as unknown as { sonde: () => { distance: number; tour: number; sonores: { quoi: string; a: number }[] }; sondeSon: () => Sonde }
        return { scene: t.sonde(), son: t.sondeSon() }
      })
    const attendus = (l: Awaited<ReturnType<typeof lire>>, quoi: string) =>
      l.scene.sonores.filter((s) => s.quoi === quoi).reduce((n, s) => n + passages(l.scene.distance, s.a, l.scene.tour) - passages(0, s.a, l.scene.tour), 0)
    await expect.poll(async () => (await lire()).son.clochettes, { timeout: 90_000 }).toBeGreaterThanOrEqual(2)
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    const avant = (await lire()).son.clochettes
    await expect.poll(async () => (await lire()).son.clochettes, { timeout: 90_000 }).toBeGreaterThanOrEqual(avant + 2)
    const fin = await lire()
    expect(fin.son.clochettes).toBe(attendus(fin, 'clochette'))
    expect(fin.son.sonnettes).toBeGreaterThanOrEqual(2)
    expect(Math.abs(fin.son.sonnettes - attendus(fin, 'passage'))).toBeLessThanOrEqual(1)
  })
}

test('son en pause, les passages ne s’entassent pas : ni clochette ni sonnette à rejouer d’un coup au retour', async ({ page }) => {
  await ouvrir(page, 'GGGGKGGGGP')
  await vite(page)
  await expect.poll(() => prets(page), { timeout: 30_000 }).toBe(true)
  const lire = () =>
    page.locator('canvas').evaluate((c) => {
      const t = c as unknown as { sonde: () => { distance: number; tour: number }; sondeSon: () => Sonde }
      return { tours: t.sonde().distance / t.sonde().tour, clochettes: t.sondeSon().clochettes, sonnettes: t.sondeSon().sonnettes }
    })
  // Le son se met en pause (image sortie de l’écran, onglet derrière) alors que le train roule toujours.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.waitForTimeout(500)
  const avant = await lire()
  await expect.poll(async () => (await lire()).tours, { timeout: 120_000 }).toBeGreaterThan(avant.tours + 2)
  const apres = await lire()
  expect({ clochettes: apres.clochettes, sonnettes: apres.sonnettes }).toEqual({ clochettes: avant.clochettes, sonnettes: avant.sonnettes })
})

test('le tintement de la gare s’entend par-dessus le train qui roule', async ({ page }) => {
  // La note du tintement : le mi aigu, 1 319 Hz.
  await brancherLaMesure(page, [{ type: 'bandpass', frequency: 1319, Q: 30 }])
  await regler(page, { son: true, modele: 'electrique', nuit: false, ambiance: false })
  await ouvrir(page, 'GGGGGGGG')
  await vite(page)
  await expect.poll(() => prets(page), { timeout: 30_000 }).toBe(true)
  const niveauAuTintement = await page.locator('canvas').evaluate(async (c) => {
    const compte = () => (c as unknown as { sondeSon: () => { tintements: number } }).sondeSon().tintements
    const m = (window as unknown as { mesure: { ctx: AudioContext; blocs: { t: number; duree: number; somme: number; nombre: number }[] } }).mesure
    const avant = compte()
    // Le dernier instant où l'on n'avait encore rien entendu : le tintement est après, si tard qu'on le remarque.
    let depuis = m.ctx.currentTime
    while (compte() === avant) {
      depuis = m.ctx.currentTime
      await new Promise((r) => setTimeout(r, 20))
    }
    const fin = m.ctx.currentTime + 0.6
    while (!m.blocs.some((b) => b.t >= fin)) await new Promise((r) => setTimeout(r, 50))
    return Math.max(...m.blocs.filter((b) => b.t + b.duree > depuis && b.t < fin).map((b) => 10 * Math.log10(b.somme / b.nombre + 1e-12)))
  })
  console.log(`tintement : ${niveauAuTintement.toFixed(1)} dB`)
  expect(niveauAuTintement).toBeGreaterThan(-24)
})

test('des appuis répétés ne font sonner qu’un avertisseur, et le train baisse le temps qu’il sonne', async ({ page }) => {
  await page.addInitScript(() => {
    const vu = { departs: [] as number[], cibles: [] as number[] }
    ;(window as unknown as { vu: typeof vu }).vu = vu
    const lancer = AudioBufferSourceNode.prototype.start as (this: AudioBufferSourceNode, ...a: number[]) => void
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: number[]) {
      if (!this.loop) vu.departs.push(this.buffer?.duration ?? 0)
      return lancer.apply(this, a)
    }
    const viser = AudioParam.prototype.setTargetAtTime
    AudioParam.prototype.setTargetAtTime = function (this: AudioParam, v: number, t: number, c: number) {
      vu.cibles.push(v)
      return viser.call(this, v, t, c)
    }
  })
  await regler(page, { son: true, modele: 'diesel', nuit: false, ambiance: false })
  await ouvrir(page, 'GGGGGGGG')
  await expect.poll(() => prets(page), { timeout: 30_000 }).toBe(true)
  // Quatre appuis dans la même image : sur une machine lente, des appuis espacés laisseraient la corne finir.
  await page.getByRole('button', { name: 'Corne du train' }).evaluate((b: HTMLButtonElement) => {
    for (let i = 0; i < 4; i++) b.click()
  })
  const vu = await page.evaluate(() => (window as unknown as { vu: { departs: number[]; cibles: number[] } }).vu)
  // La corne de la diesel dure 1,8 s : la seule lecture de plus d'une seconde et demie.
  expect(vu.departs.filter((d) => d > 1.5 && d < 2.2)).toHaveLength(1)
  expect(vu.cibles.filter((v) => v === BAISSE.niveau)).toHaveLength(1)
})
