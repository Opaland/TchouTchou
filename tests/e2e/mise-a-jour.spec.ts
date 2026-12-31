/**
 * La distribution en PWA, avec un vrai service worker : les autres parcours le bloquent.
 * Chaque test sert sa propre copie de `dist`, pour pouvoir y publier une « nouvelle version ».
 */
import { cpSync, mkdtempSync, readFileSync, appendFileSync, readdirSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { expect, test as base, type Page } from '@playwright/test'
import { franchirLaPorte, ouvrirReglages } from './porte'
import { CODES } from '../../src/vues/codeAdulte'
import { AMBIANCES } from '../../src/jeu/ambiance'


const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.mp3': 'audio/mpeg',
}

const test = base.extend<{ site: { adresse: string; publier: () => void; retirer: (debut: string) => void; retenir: (debut: string) => () => void } }>({
  serviceWorkers: 'allow',
  // eslint-disable-next-line no-empty-pattern -- Playwright exige le déstructurage, même vide.
  site: async ({}, fournir) => {
    const dossier = mkdtempSync(join(tmpdir(), 'tchoutchou-'))
    cpSync('dist', dossier, { recursive: true })
    let retenu: { debut: string; suite: Promise<void> } | null = null
    const serveur: Server = createServer(async (demande, reponse) => {
      const chemin = normalize(new URL(demande.url!, 'http://x').pathname).replace(/^\/+/, '') || 'index.html'
      if (retenu && chemin.startsWith(`assets/${retenu.debut}`)) await retenu.suite
      try {
        const corps = readFileSync(join(dossier, chemin))
        reponse.writeHead(200, { 'content-type': TYPES[extname(chemin)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
        reponse.end(corps)
      } catch {
        reponse.writeHead(404).end()
      }
    })
    await new Promise<void>((pret) => serveur.listen(0, '127.0.0.1', pret))
    const { port } = serveur.address() as { port: number }
    await fournir({
      adresse: `http://localhost:${port}/`,
      // Un octet de plus dans le service worker : c'est ce qu'un navigateur appelle une nouvelle version.
      publier: () => appendFileSync(join(dossier, 'sw.js'), '\n// version suivante\n'),
      // La mise en ligne suivante n'a plus les fichiers de la précédente.
      // Un réseau lent : ces fichiers n'arrivent qu'une fois lâchés.
      retenir: (debut) => {
        let lacher = () => {}
        retenu = { debut, suite: new Promise((f) => (lacher = f)) }
        return () => lacher()
      },
      retirer: (debut) => readdirSync(join(dossier, 'assets')).filter((f) => f.startsWith(debut)).forEach((f) => rmSync(join(dossier, 'assets', f))),
    })
    serveur.closeAllConnections()
    serveur.close()
    rmSync(dossier, { recursive: true, force: true })
  },
})

/** La page est servie par le service worker, comme à la deuxième visite. */
async function installee(page: Page, adresse: string) {
  await page.goto(adresse)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await expect(page.locator('h1').first()).toBeVisible()
}

const retourAuPremierPlan = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
const bandeau = (page: Page) => page.getByRole('region', { name: 'Nouvelle version' })

test('sans réseau, l’application installée s’ouvre quand même', async ({ page, context, site }) => {
  await installee(page, site.adresse)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})

const pretSansReseau = (page: Page) => page.getByText(/^Prêt sans réseau/)

test('« Prêt sans réseau » attend que tout soit gardé, dit vrai, et ne se dit qu’une fois', async ({ page, context, site }) => {
  // Le moteur du jeu, que l'écran d'accueil n'attend pas, tarde à arriver.
  const lacher = site.retenir('Jeu-')
  await page.goto(site.adresse)
  await expect(page.getByRole('button', { name: 'Voir le train rouler', exact: false }).first()).toBeVisible()
  await page.waitForTimeout(1500)
  // Lu une fois, sans attendre : l'avis s'efface de lui-même, une attente finirait toujours par réussir.
  expect(await pretSansReseau(page).count()).toBe(0)
  lacher()
  await expect(pretSansReseau(page)).toBeVisible()
  await expect(bandeau(page)).toHaveCount(0)
  // À l'instant où l'avis se montre, plus rien au bout du fil : l'application se rouvre.
  site.retirer('')
  await context.setOffline(true)
  // Lu : un appui l'écarte, et il ne reviendra pas.
  await pretSansReseau(page).click()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
  await page.waitForTimeout(1500)
  expect(await pretSansReseau(page).count()).toBe(0)
  await ouvrirReglages(page)
  await expect(pretSansReseau(page)).toBeVisible()
})

test('« Prêt sans réseau » s’efface seul', async ({ page, site }) => {
  await page.goto(site.adresse)
  await expect(pretSansReseau(page)).toBeVisible()
  await expect(pretSansReseau(page)).toHaveCount(0)
})

test('« Prêt sans réseau » s’écarte d’un appui, sans rien toucher dessous', async ({ page, site }) => {
  await page.goto(site.adresse)
  await pretSansReseau(page).click()
  await expect(pretSansReseau(page)).toHaveCount(0, { timeout: 2000 })
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})

test('« Prêt sans réseau » interrompu n’est pas perdu : page cachée, il attend ; rouvert avant la fin, il revient', async ({ page, site }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { cachee: boolean }
    w.cachee = sessionStorage.getItem('vue') === null
    Object.defineProperty(document, 'visibilityState', { get: () => (w.cachee ? 'hidden' : 'visible') })
  })
  await page.goto(site.adresse)
  await page.evaluate(async () => void (await navigator.serviceWorker.ready))
  await page.waitForTimeout(2000)
  expect(await pretSansReseau(page).count()).toBe(0)
  await page.evaluate(() => {
    ;(window as unknown as { cachee: boolean }).cachee = false
    sessionStorage.setItem('vue', 'oui')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(pretSansReseau(page)).toBeVisible()
  await page.reload()
  await expect(pretSansReseau(page)).toBeVisible()
  const debut = Date.now()
  await expect(pretSansReseau(page)).toHaveCount(0)
  expect(Date.now() - debut).toBeLessThan(7000)
  await page.reload()
  await expect(page.locator('h1').first()).toBeVisible()
  await page.waitForTimeout(1500)
  expect(await pretSansReseau(page).count()).toBe(0)
})

for (const taille of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 740, height: 360 }])
  test(`« Prêt sans réseau » ne couvre aucun bouton, ni la carte d’installation (${taille.width} px)`, async ({ page, site }) => {
    await page.setViewportSize(taille)
    await page.addInitScript(() =>
      document.addEventListener('DOMContentLoaded', () => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt: async () => {}, userChoice: new Promise(() => {}) }))),
    )
    await page.goto(site.adresse)
    const libre = async (ou: string) => {
      const couverts = await pretSansReseau(page).evaluate((avis) => {
        if (getComputedStyle(avis).visibility === 'hidden') return []
        const a = avis.getBoundingClientRect()
        return [...document.querySelectorAll('main :is(button, a, summary, input), .installer, nav')]
          .filter((e) => {
            const r = e.getBoundingClientRect()
            return r.width > 0 && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top
          })
          .map((e) => e.textContent)
      })
      expect(couverts, ou).toEqual([])
    }
    const menu = page.getByRole('navigation', { name: 'Menu principal' })
    for (const nom of ['Idées', 'Mes rails']) {
      await menu.getByRole('button', { name: nom }).click()
      await expect(pretSansReseau(page)).toBeVisible()
      await libre(nom)
      expect((await pretSansReseau(page).boundingBox())!.y, nom).toBeGreaterThanOrEqual(0)
    }
    // En bas de « Mes circuits », des boutons et la carte partout : sans place libre, l'avis attend.
    await menu.getByRole('button', { name: 'Mes circuits' }).click()
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(1000)
    await libre('Mes circuits, en bas')
    // Il n'est pas perdu pour autant : l'écran suivant le montre.
    await menu.getByRole('button', { name: 'Idées' }).click()
    await expect(pretSansReseau(page)).toBeVisible()
  })

const vider = (page: Page) =>
  page.evaluate(async () => {
    for (const nom of await caches.keys()) await caches.delete(nom)
  })
const gardee = (page: Page) => page.evaluate(async () => (await caches.match('index.html', { ignoreSearch: true })) !== undefined)
const marquer = (page: Page) => page.evaluate(() => void ((window as unknown as { marque: number }).marque = 1))
const marque = (page: Page) => page.evaluate(() => (window as unknown as { marque?: number }).marque)

test('réserve vidée par le navigateur : rouvrir avec du réseau la remplit, sans rechargement imposé ni fausse nouvelle version', async ({ page, context, site }) => {
  await installee(page, site.adresse)
  await vider(page)
  await page.reload()
  await marquer(page)
  await ouvrirReglages(page)
  await expect(page.getByText(/Rouvrez TchouTchou avec du réseau/)).toBeVisible()
  await page.waitForTimeout(1500)
  expect(await marque(page)).toBe(1)
  await expect(bandeau(page)).toHaveCount(0)
  // Le geste conseillé.
  await page.reload()
  await expect.poll(() => gardee(page)).toBe(true)
  await ouvrirReglages(page)
  await expect(pretSansReseau(page)).toBeVisible()
  await expect(bandeau(page)).toHaveCount(0)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})

test('réserve vidée, page que l’ancien ne sert pas : réparée dans la visite, et la version suivante s’annonce encore', async ({ page, site }) => {
  await installee(page, site.adresse)
  await vider(page)
  // Un rechargement forcé passe à côté du service worker.
  const outil = await page.context().newCDPSession(page)
  await Promise.all([page.waitForEvent('load'), outil.send('Page.reload', { ignoreCache: true })])
  await marquer(page)
  await expect.poll(() => gardee(page)).toBe(true)
  await ouvrirReglages(page)
  await expect(pretSansReseau(page)).toBeVisible()
  expect(await marque(page)).toBe(1)
  await expect(bandeau(page)).toHaveCount(0)
  site.publier()
  await retourAuPremierPlan(page)
  await expect(bandeau(page)).toBeVisible()
  expect(await marque(page)).toBe(1)
  await Promise.all([page.waitForEvent('load'), bandeau(page).getByRole('button', { name: 'Mettre à jour' }).click()])
  await expect(page.locator('h1').first()).toBeVisible()
  await expect(bandeau(page)).toHaveCount(0)
})

test('un fichier n’arrive pas : rien n’est annoncé, et Réglages dit de rouvrir avec du réseau', async ({ page, site }) => {
  site.retirer('Jeu-')
  await page.goto(site.adresse)
  await ouvrirReglages(page)
  await expect(page.getByText(/tout n’a pas pu être gardé/)).toBeVisible()
  await expect(pretSansReseau(page)).toHaveCount(0)
})

test('sans réseau, « Chef de gare » se dessine par tous les temps, effets au plus fort', async ({ page, context, site }) => {
  // Six tables au rendu le plus fin, calculées par le processeur : plusieurs minutes sur une machine chargée.
  test.setTimeout(600_000)
  // Une petite fenêtre : sans carte graphique, chaque point peint se paie.
  await page.setViewportSize({ width: 390, height: 700 })
  await installee(page, site.adresse)
  // Le niveau de rendu le plus fin charge tous les effets ; sans carte graphique, le jeu n'en prendrait aucun.
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-qualite', 'maximum'))
  // Plus rien au bout du fil, et le navigateur hors ligne : seul ce que l'appareil a gardé peut répondre.
  site.retirer('')
  await context.setOffline(true)
  const manques: string[] = []
  // Les enregistrements (.mp3) ne sont pas gardés hors ligne, et ne l'étaient pas avant ce rendu : ils sont à part.
  const noter = (adresse: string) => void (adresse.endsWith('.mp3') || manques.push(adresse))
  page.on('requestfailed', (demande) => noter(demande.url()))
  page.on('response', (reponse) => reponse.ok() || noter(reponse.url()))
  page.on('pageerror', (erreur) => manques.push(erreur.message))
  for (const ambiance of AMBIANCES) {
    await page.evaluate((a) => localStorage.setItem('tchoutchou-jeu-ambiance', a), ambiance)
    await page.reload()
    await page.getByRole('button', { name: 'Jouer', exact: true }).click()
    await page.getByRole('button', { name: /^Niveau 1,/ }).click()
    const toile = page.getByRole('img', { name: 'La table de rails en trois dimensions' })
    // Dix images : la table est dessinée, les effets chargés à la demande ont été demandés.
    await expect
      .poll(() => toile.evaluate((c) => (c as unknown as { sonde?: () => { images: number } }).sonde?.().images ?? 0), { timeout: 90_000 })
      .toBeGreaterThan(10)
    expect(manques, ambiance).toEqual([])
  }
})

test('une nouvelle version publiée : un bandeau, rien ne se recharge tant qu’on n’a pas touché', async ({ page, site }) => {
  await installee(page, site.adresse)
  await expect(bandeau(page)).toHaveCount(0)
  await page.evaluate(() => ((window as unknown as { marque: number }).marque = 1))
  const titre = page.getByRole('heading', { level: 1 })
  const avant = (await titre.boundingBox())!.y
  site.publier()
  // L'application reste ouverte : c'est au retour au premier plan qu'elle demande des nouvelles.
  await retourAuPremierPlan(page)
  await expect(bandeau(page)).toBeVisible()
  // Il arrive au-dessus de la page sans la pousser : rien ne bouge sous le doigt (issue 732).
  await expect.poll(async () => Math.abs((await titre.boundingBox())!.y - avant)).toBeLessThanOrEqual(1)
  expect(await page.evaluate(() => (window as unknown as { marque?: number }).marque)).toBe(1)
  await Promise.all([page.waitForEvent('load'), bandeau(page).getByRole('button', { name: 'Mettre à jour' }).click()])
  expect(await page.evaluate(() => (window as unknown as { marque?: number }).marque)).toBeUndefined()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
  await expect(bandeau(page)).toHaveCount(0)
})

test('deux onglets : mettre à jour dans l’un ne recharge pas l’autre', async ({ page, context, site }) => {
  await installee(page, site.adresse)
  const autre = await context.newPage()
  await installee(autre, site.adresse)
  site.publier()
  await retourAuPremierPlan(page)
  await expect(bandeau(page)).toBeVisible()
  await expect(bandeau(autre)).toBeVisible()
  await autre.evaluate(() => ((window as unknown as { marque: number }).marque = 1))
  await Promise.all([page.waitForEvent('load'), bandeau(page).getByRole('button', { name: 'Mettre à jour' }).click()])
  await autre.waitForTimeout(1000)
  expect(await autre.evaluate(() => (window as unknown as { marque?: number }).marque)).toBe(1)
  await Promise.all([autre.waitForEvent('load'), bandeau(autre).getByRole('button', { name: 'Mettre à jour' }).click()])
})

test('première visite laissée ouverte : « Mettre à jour » recharge quand même', async ({ page, site }) => {
  await page.clock.install()
  await page.goto(site.adresse)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  // Au-delà d'une minute, une nouvelle version n'est plus prise pour la nôtre.
  await page.clock.fastForward('02:00')
  site.publier()
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  const bouton = page.getByRole('button', { name: 'Mettre à jour' })
  await expect(bouton).toBeVisible()
  await page.evaluate(() => ((window as unknown as { avant: boolean }).avant = true))
  await bouton.click()
  await page.waitForFunction(() => !(window as unknown as { avant?: boolean }).avant)
})

test('une analyse devenue impossible : on demande la nouvelle version, et les photos ne la bloquent pas', async ({ page, site }) => {
  await page.goto(site.adresse)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await page.getByRole('navigation').getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  await page.getByLabel('Clé Anthropic').pressSequentially('sk-ant-essai-0123456789-abcdefghijklmnop')
  await page.getByRole('button', { name: 'Enregistrer la clé' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Mes rails' }).click()
  site.retirer('analyse-')
  site.publier()
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  await page.getByLabel('Choisir des photos').setInputFiles({ name: 'rails.png', mimeType: 'image/png', buffer: Buffer.from(await page.evaluate(() => Object.assign(document.createElement('canvas'), { width: 40, height: 30 }).toDataURL('image/png').split(',')[1]!), 'base64') })
  await page.getByRole('button', { name: 'Envoyer et compter' }).click()
  const mot = await page.locator('.envoi .mot').textContent()
  await page.getByLabel(/tapez en chiffres/).pressSequentially(String(CODES.find(([l]) => l === mot)![1]))
  await page.getByRole('button', { name: 'Oui, envoyer et payer' }).click()
  await expect(page.getByRole('alert')).toContainText('Mettre à jour')
  await expect(bandeau(page).getByRole('button', { name: 'Mettre à jour' })).toBeEnabled()
})

test.describe('quoi de neuf', () => {
  base('après une mise à jour, les nouveautés se montrent une fois', async ({ page }) => {
    await page.goto('/')
    const carte = page.getByRole('region', { name: 'Quoi de neuf' })
    await expect(page.locator('h1').first()).toBeVisible()
    // Première visite : rien n'est « nouveau ».
    await expect(carte).toHaveCount(0)
    await page.evaluate(() => localStorage.setItem('tchoutchou-version-vue', '0.9.0'))
    await page.reload()
    // Repliée d'abord : elle ne doit pas pousser le premier train hors de l'écran.
    expect((await carte.boundingBox())!.height).toBeLessThan(90)
    await carte.getByText(/Quoi de neuf dans la version/).click()
    await expect(carte.getByRole('listitem')).toHaveCount(3)
    await expect(carte.getByRole('listitem').first()).toHaveCSS('list-style-type', 'disc')
    await carte.getByRole('button', { name: 'J’ai vu' }).click()
    await expect(carte).toHaveCount(0)
    await page.reload()
    await expect(page.locator('h1').first()).toBeVisible()
    await expect(carte).toHaveCount(0)
  })
})
