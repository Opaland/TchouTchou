import { LOCOMOTIVES } from '../../src/domaine/locomotives'
import { MOTEURS } from '../../src/domaine/sons'
import { arriver, recharger, remplirCaisse, deuxAppuis } from './entree'
import { expect, test, type Locator, type Page } from '@playwright/test'

const LEGENDE = { sol: '#e6c88f', pente: '#f39a2b', haut: '#e2483d', pilier: '#2a5fb0' } as const

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })

/** Attend la première image de la vue 3D et l'amène à l'écran. */
async function attendreLaScene(page: Page) {
  // Sans carte graphique et machine chargée, la première image peut mettre longtemps à venir.
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
  await page.locator('.scene').scrollIntoViewIfNeeded()
}

/** Remplit la caisse, puis ouvre un circuit des idées dans une vue 3D. */
async function ouvrir(page: Page, circuit = 'Le huit', vue = 'En relief') {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: `Ouvrir le circuit ${circuit}` }).click()
  await page.getByRole('button', { name: vue }).click()
  await attendreLaScene(page)
}

/**
 * Après un rechargement : la caisse est gardée d'avant, mais les idées proposent un lot
 * neuf, sans les circuits déjà vus. Le premier circuit venu suffit à retrouver le train.
 */
async function rouvrir(page: Page, vue = 'En relief') {
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: /^Ouvrir le circuit / }).first().click()
  await page.getByRole('button', { name: vue }).click()
  await attendreLaScene(page)
}

/**
 * Le huit du coffret, ouvert par son lien, rail par rail : le train part du pied de la
 * rampe et le pont se présente de côté, piliers bien en vue. Celui des idées peut partir
 * d'un autre rail : il est alors tourné d'un quart de tour, la rampe de devant cache les
 * piliers et la cabine regarde ailleurs.
 */
async function ouvrirLeHuitParSonLien(page: Page, vue = 'En relief') {
  await page.goto('/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Le%20huit')
  await page.getByRole('button', { name: vue }).click()
  await attendreLaScene(page)
}

/** Ce que la scène dit d'elle-même : vitesse, distance, véhicules, repères à l'écran, coût de l'image. */
interface Sonde {
  vitesse: number
  distance: number
  tour: number
  pente: number
  vehicules: { cap: number; roulis: number; roue: number }[]
  fumee: number
  phares: number
  reperes: [string, number, number][]
  dessin: { appels: number; triangles: number }
}
const sonde = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())

/** Arrête le train et attend qu'il soit vraiment à l'arrêt. */
async function arreter(page: Page) {
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0', { timeout: 15_000 })
}

/** Cache les commandes posées sur la scène : une capture ne montre plus que la 3D. */
const cacherCommandes = (page: Page) => page.addStyleTag({ content: '.scene .commandes, .scene .reglages-train { opacity: 0 }' })

/** Attend que l'image ne change plus : deux captures de suite identiques. Rend la dernière. */
async function imageFigee(page: Page): Promise<Buffer> {
  let image = await capture(page)
  await expect
    .poll(
      async () => {
        const suivante = await capture(page)
        const pareil = suivante.equals(image)
        image = suivante
        return pareil
      },
      { timeout: 20_000 },
    )
    .toBe(true)
  return image
}

/** Attend que l'image change par rapport à celle donnée. */
const imageBouge = (page: Page, depuis: Buffer) => expect.poll(async () => (await capture(page)).equals(depuis), { timeout: 20_000 }).toBe(false)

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

/** Compte, dans une capture, les pixels qui passent un filtre nommé ; `zone` en fractions de l'image (gauche, haut, droite, bas). */
async function compter(page: Page, image: Buffer, filtre: 'fumee' | 'turquoise' | 'ardoise' | 'marine' | 'azur', zone: [number, number, number, number] = [0, 0, 1, 1]): Promise<{ oui: number; total: number; colonnes: number[] }> {
  return page.evaluate(
    async ({ donnees, filtre, zone }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${donnees}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const x0 = Math.floor(zone[0] * img.width)
      const y0 = Math.floor(zone[1] * img.height)
      const l = Math.max(1, Math.floor(zone[2] * img.width) - x0)
      const h = Math.max(1, Math.floor(zone[3] * img.height) - y0)
      const px = ctx.getImageData(x0, y0, l, h).data
      const filtres = {
        // La fumée blanche à demi fondue sur le pré : un vert très pâle que rien d'autre ne porte.
        fumee: (r: number, v: number, b: number) => r > 150 && b > 150 && v > 195 && v - r > 12 && v - b > 8,
        // La caisse de la locomotive à piles.
        turquoise: (r: number, v: number, b: number) => v - r > 60 && b - r > 50 && Math.abs(b - v) < 40,
        // Le museau bleu-gris de la diesel : un peu plus de vert que de rouge, un peu plus de bleu que de vert.
        ardoise: (r: number, v: number, b: number) => v - r > 8 && v - r < 32 && b - v > 8 && b - v < 32 && r > 60 && r < 170,
        // La caisse bleu marine du train régional à étage : autant de rouge que de vert, ce qui écarte les piliers et les vitres.
        marine: (r: number, v: number, b: number) => b - r > 40 && Math.abs(r - v) < 15 && r < 110,
        // Le bleu vif du tram-train, plus clair que les piliers et bien plus franc que le ciel.
        azur: (r: number, v: number, b: number) => b - r > 100 && v - r > 55 && b - v > 45 && v > 110,
      }
      const garde = filtres[filtre]
      let oui = 0
      // Par colonne : nombre de pixels gardés d'affilée en partant du bas.
      const colonnes: number[] = []
      for (let x = 0; x < l; x++) {
        let suite = 0
        let enCours = true
        // Le canevas a souvent une hauteur à virgule : la toute dernière ligne de la capture est un mélange, on part de plus haut.
        for (let y = h - 3; y >= 0; y--) {
          const i = (y * l + x) * 4
          if (garde(px[i]!, px[i + 1]!, px[i + 2]!)) {
            oui++
            if (enCours) suite++
          } else enCours = false
        }
        colonnes.push(suite)
      }
      return { oui, total: l * h, colonnes }
    },
    { donnees: image.toString('base64'), filtre, zone },
  )
}

/** Part de la hauteur de l'image prise par le capot, là où il monte le plus haut. */
async function partDuCapot(page: Page, filtre: 'turquoise' | 'ardoise' | 'marine' | 'azur'): Promise<number> {
  const image = await capture(page)
  const boite = (await page.locator('canvas').boundingBox())!
  const { colonnes } = await compter(page, image, filtre)
  return Math.max(...colonnes) / Math.floor(boite.height)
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

/** Note, dans la page, chaque vitesse affichée par la scène à partir de maintenant. */
async function suivreLaVitesse(page: Page) {
  await page.locator('canvas').evaluate((c) => {
    const w = window as unknown as { vitesses: number[]; veilleur?: MutationObserver }
    w.vitesses = []
    w.veilleur?.disconnect()
    w.veilleur = new MutationObserver(() => w.vitesses.push(Number(c.getAttribute('data-vitesse'))))
    w.veilleur.observe(c, { attributes: true, attributeFilter: ['data-vitesse'] })
  })
}
const vitessesVues = (page: Page) => page.evaluate(() => (window as unknown as { vitesses: number[] }).vitesses)

/** Écoute tout ce que la page envoie aux haut-parleurs : contextes audio, oscillateurs, et le niveau à la sortie. */
async function ecouter(page: Page) {
  await page.addInitScript(() => {
    type Ecoute = { contextes: AudioContext[]; fermetures: number; oscillos: OscillatorNode[]; sorties: AnalyserNode[] }
    const ecoute: Ecoute = { contextes: [], fermetures: 0, oscillos: [], sorties: [] }
    ;(window as unknown as { ecoute: Ecoute }).ecoute = ecoute
    const Vrai = window.AudioContext
    const prises = new WeakMap<BaseAudioContext, AnalyserNode>()
    window.AudioContext = class extends Vrai {
      constructor(options?: AudioContextOptions) {
        super(options)
        ecoute.contextes.push(this)
        const prise = this.createAnalyser()
        prise.fftSize = 2048
        prises.set(this, prise)
        ecoute.sorties.push(prise)
      }
      close() {
        ecoute.fermetures++
        return super.close()
      }
      createOscillator() {
        const o = super.createOscillator()
        ecoute.oscillos.push(o)
        return o
      }
    }
    // Tout ce qui part vers les haut-parleurs passe aussi par notre prise de mesure.
    const brancher = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      const prise = prises.get(this.context)
      if (prise && a[0] === this.context.destination) brancher.call(this, prise)
      return brancher.apply(this, a)
    } as typeof AudioNode.prototype.connect
  })
}
type Ecoute = { contextes: AudioContext[]; fermetures: number; oscillos: OscillatorNode[]; sorties: AnalyserNode[] }
const etatsAudio = (page: Page) => page.evaluate(() => (window as unknown as { ecoute: Ecoute }).ecoute.contextes.map((c) => c.state))
const fermeturesAudio = (page: Page) => page.evaluate(() => (window as unknown as { ecoute: Ecoute }).ecoute.fermetures)
/** Note du moteur (premier oscillateur du dernier contexte ouvert), en hertz. */
const noteDuMoteur = (page: Page) =>
  page.evaluate(() => {
    const e = (window as unknown as { ecoute: Ecoute }).ecoute
    const dernier = e.contextes[e.contextes.length - 1]
    return e.oscillos.find((o) => o.context === dernier)?.frequency.value ?? 0
  })
/** Niveau efficace à la sortie du dernier contexte, moyenné sur la durée donnée. */
const niveauSonore = (page: Page, duree = 2500) =>
  page.evaluate(async (duree) => {
    const e = (window as unknown as { ecoute: Ecoute }).ecoute
    const prise = e.sorties[e.sorties.length - 1]
    if (!prise) return 0
    const tampon = new Float32Array(prise.fftSize)
    let somme = 0
    let n = 0
    const fin = performance.now() + duree
    while (performance.now() < fin) {
      prise.getFloatTimeDomainData(tampon)
      for (const x of tampon) somme += x * x
      n += tampon.length
      await new Promise((r) => setTimeout(r, 40))
    }
    return Math.sqrt(somme / n)
  }, duree)

test.describe('mouvements réduits : rien ne bouge que le train', () => {
  test.use({ reducedMotion: 'reduce' })

  test('les trois vitesses changent vraiment l’image, et l’arrêt la fige', async ({ page }) => {
    const erreurs = surveiller(page)
    await ouvrir(page)
    // Avec les mouvements réduits, le train attend à l'arrêt, et rien d'autre ne bouge : l'image se fige.
    await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
    await imageFigee(page)

    await suivreLaVitesse(page)
    await page.getByRole('button', { name: 'Rouler doucement' }).click()
    await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeGreaterThan(100)
    // Pas de saut : avant d'avoir sa vitesse, le train est passé par plusieurs vitesses plus petites.
    const depart = (await vitessesVues(page)).filter((v) => v > 0 && v < 100)
    expect(new Set(depart).size, `vitesses au démarrage : ${depart.join(', ')}`).toBeGreaterThanOrEqual(2)
    await imageBouge(page, await capture(page))
    const lente = await vitesse(page)
    expect(lente).toBeLessThanOrEqual(165)

    await page.getByRole('button', { name: 'Rouler vite' }).click()
    await expect(page.getByRole('button', { name: 'Rouler vite' })).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeGreaterThan(lente + 60)
    await imageBouge(page, await capture(page))

    // Le freinage aussi est progressif.
    const lancee = await vitesse(page)
    await suivreLaVitesse(page)
    await arreter(page)
    const freinage = (await vitessesVues(page)).filter((v) => v > 0 && v < lancee)
    expect(new Set(freinage).size, `vitesses au freinage : ${freinage.join(', ')}`).toBeGreaterThanOrEqual(2)
    await imageFigee(page)
    expect(erreurs).toEqual([])
  })

  test('les rails en relief gardent les teintes de la légende', async ({ page }) => {
    const erreurs = surveiller(page)
    await ouvrirLeHuitParSonLien(page)
    // On éloigne le train du pont, puis on l'arrête : rien ne cache les rails mesurés.
    await page.getByRole('button', { name: 'Rouler vite' }).click()
    await expect.poll(async () => (await sonde(page)).distance, { timeout: 60_000 }).toBeGreaterThan(1200)
    await arreter(page)
    await cacherCommandes(page)
    // Sur un téléphone, le bois nu entre les deux rainures d'un rail ne fait que trois pixels : le repère
    // tombait dessus ou à côté selon le cadrage. On s'approche à la molette, comme l'enfant qui écarte
    // les doigts, jusqu'à voir le pont une fois et demie plus gros.
    const entrePiliers = async () => {
      const [a, b] = (await sonde(page)).reperes.filter(([niveau]) => niveau === 'pilier')
      return Math.hypot(a![1] - b![1], a![2] - b![2])
    }
    const deLoin = await entrePiliers()
    await page.locator('canvas').hover()
    await expect(async () => {
      await page.mouse.wheel(0, -400)
      expect(await entrePiliers()).toBeGreaterThan(deLoin * 1.5)
    }).toPass()
    const image = await imageFigee(page)
    const reperes = (await sonde(page)).reperes.filter(([niveau]) => niveau in LEGENDE) as [keyof typeof LEGENDE, number, number][]
    const boite = (await page.locator('canvas').boundingBox())!
    const visibles = reperes.filter(([, x, y]) => x >= 0 && y >= 0 && x < Math.floor(boite.width) && y < Math.floor(boite.height))
    const couleurs = await pixels(page, image, visibles.map(([, x, y]) => [x, y]))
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
    expect(erreurs).toEqual([])
  })

  test('le pays est peint autour de la voie : gare, maisons, ferme, moulin, étang', async ({ page }) => {
    const erreurs = surveiller(page)
    await ouvrir(page)
    await cacherCommandes(page)
    const image = await imageFigee(page)
    const boite = (await page.locator('canvas').boundingBox())!
    const { reperes } = await sonde(page)
    const genres = new Set(reperes.map(([genre]) => genre))
    // Pas de tunnel dans le pré : celui de la caisse porte le pont du huit, et ne sert pas deux fois.
    expect(genres.has('tunnel')).toBe(false)
    for (const genre of ['gare', 'maison', 'ferme', 'moulin', 'etang', 'arbre', 'fleurs']) expect(genres.has(genre), genre).toBe(true)
    // À l'endroit de chaque bâtiment et de l'étang, l'image montre autre chose que l'herbe du pré.
    const batis = reperes.filter(([genre, x, y]) => ['gare', 'maison', 'ferme', 'moulin', 'etang'].includes(genre) && x >= 0 && y >= 0 && x < Math.floor(boite.width) && y < Math.floor(boite.height))
    expect(batis.length).toBeGreaterThanOrEqual(4)
    const couleurs = await pixels(page, image, batis.map(([, x, y]) => [x, y]))
    const herbe = ([r, v, b]: [number, number, number]) => Math.abs(r - 104) < 25 && Math.abs(v - 179) < 25 && Math.abs(b - 113) < 25
    const peints = batis.filter((_, i) => !herbe(couleurs[i]!))
    expect(peints.length / batis.length, `peints : ${peints.map(([g]) => g).join(', ')} sur ${batis.map(([g]) => g).join(', ')}`).toBeGreaterThanOrEqual(0.8)
    expect(erreurs).toEqual([])
  })

  test('la voie remplit la scène, debout comme couché', async ({ page }) => {
    await ouvrir(page)
    for (const fenetre of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1280, height: 800 }]) {
      await page.setViewportSize(fenetre)
      await page.locator('.scene').scrollIntoViewIfNeeded()
      await expect
        .poll(
          async () => {
            const boite = (await page.locator('canvas').boundingBox())!
            const rails = (await sonde(page)).reperes.filter(([niveau]) => ['sol', 'pente', 'haut'].includes(niveau))
            const xs = rails.map(([, x]) => x)
            const ys = rails.map(([, , y]) => y)
            const dedans = Math.min(...xs) >= 0 && Math.min(...ys) >= 0 && Math.max(...xs) <= boite.width && Math.max(...ys) <= boite.height
            // La voie occupe au moins sept dixièmes de la largeur ou de la hauteur, selon ce qui la borne.
            const rempli = Math.max((Math.max(...xs) - Math.min(...xs)) / boite.width, (Math.max(...ys) - Math.min(...ys)) / boite.height)
            return dedans ? Math.round(rempli * 100) : -1
          },
          { message: `${fenetre.width} × ${fenetre.height}`, timeout: 15_000 },
        )
        .toBeGreaterThanOrEqual(70)
    }
  })

  test('depuis la cabine on voit le capot de sa locomotive, sans qu’il mange l’image', async ({ page }) => {
    const erreurs = surveiller(page)
    // Par son lien, le train part du pied de la rampe : la montée vient vite. Le huit des idées
    // peut partir d'un autre rail, et le train met alors presque un tour à l'atteindre.
    await ouvrirLeHuitParSonLien(page, 'Dans la locomotive')
    await cacherCommandes(page)
    const debout = page.viewportSize()!.height > page.viewportSize()!.width
    const plafond = debout ? 0.22 : 0.34
    // Au bas de l'image : le capot, de la couleur de la locomotive à piles. Il monte du bord, sans manger l'image.
    await imageFigee(page)
    const aPlat = await partDuCapot(page, 'turquoise')
    expect(aPlat).toBeGreaterThan(0.05)
    expect(aPlat).toBeLessThanOrEqual(plafond)

    // On change de locomotive : le capot change de couleur avec elle. Plus de turquoise, du bleu-gris.
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await page.getByRole('button', { name: 'Locomotive diesel' }).click()
    await expect.poll(() => partDuCapot(page, 'turquoise'), { timeout: 20_000 }).toBeLessThan(0.02)
    const diesel = await partDuCapot(page, 'ardoise')
    expect(diesel).toBeGreaterThan(0.05)
    expect(diesel).toBeLessThanOrEqual(plafond)
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await page.getByRole('button', { name: 'Locomotive à piles' }).click()

    // En pleine montée vers le pont, le regard se relève avec la locomotive : le capot ne grandit pas.
    // « Moins d'animations » allume la « Vue douce », qui tient au contraire l'horizon fixe : on l'éteint ici.
    await page.getByRole('button', { name: 'Vue douce' }).click()
    await page.getByRole('button', { name: 'Rouler doucement' }).click()
    await expect.poll(async () => (await sonde(page)).pente, { timeout: 60_000, intervals: [100] }).toBeGreaterThan(0.15)
    await arreter(page)
    await imageFigee(page)
    const enMontee = await partDuCapot(page, 'turquoise')
    expect(enMontee).toBeGreaterThan(0.05)
    expect(enMontee).toBeLessThanOrEqual(plafond)
    // En vue douce, le capot monte avec la rampe ; il laisse encore la voie et le ciel.
    await page.getByRole('button', { name: 'Vue douce' }).click()
    await imageFigee(page)
    expect(await partDuCapot(page, 'turquoise')).toBeLessThanOrEqual(0.45)
    expect(erreurs).toEqual([])
  })

  test('depuis la cabine du train régional à étage, son nez bleu marine se voit au bas de l’image sans la manger', async ({ page }) => {
    const erreurs = surveiller(page)
    await ouvrir(page, 'Le huit', 'Dans la locomotive')
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await page.getByRole('button', { name: 'Train régional à étage' }).click()
    await cacherCommandes(page)
    const debout = page.viewportSize()!.height > page.viewportSize()!.width
    // Sur un écran couché le nez prend plus de place : un regard trop relevé le ferait fondre sans le faire disparaître.
    const plancher = debout ? 0.05 : 0.2
    await expect.poll(() => partDuCapot(page, 'marine'), { timeout: 20_000 }).toBeGreaterThan(plancher)
    await imageFigee(page)
    const nez = await partDuCapot(page, 'marine')
    expect(nez).toBeGreaterThan(plancher)
    expect(nez).toBeLessThanOrEqual(debout ? 0.22 : 0.34)
    // La cabine est basse, l'étage est derrière le conducteur : rien de bleu marine ne bouche le haut de l'image,
    // à quelques fleurs des champs près.
    const haut = await compter(page, await capture(page), 'marine', [0, 0, 1, 0.5])
    expect(haut.oui / haut.total).toBeLessThan(0.005)
    expect(erreurs).toEqual([])
  })

  test('depuis la cabine du tram-train, son nez bleu vif se voit au bas de l’image sans la manger', async ({ page }) => {
    const erreurs = surveiller(page)
    await ouvrir(page, 'Le huit', 'Dans la locomotive')
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await page.getByRole('button', { name: 'Tram-train de l’Ouest lyonnais' }).click()
    await cacherCommandes(page)
    const debout = page.viewportSize()!.height > page.viewportSize()!.width
    // L'œil est au-dessus du nez, pas dans la caisse : on voit le nez, et la voie devant.
    const plancher = debout ? 0.05 : 0.1
    await expect.poll(() => partDuCapot(page, 'azur'), { timeout: 20_000 }).toBeGreaterThan(plancher)
    await imageFigee(page)
    const nez = await partDuCapot(page, 'azur')
    expect(nez).toBeGreaterThan(plancher)
    expect(nez).toBeLessThanOrEqual(debout ? 0.22 : 0.34)
    // Rien de la caisse ne bouche le haut de l'image, à l'ombre d'un nuage près.
    const haut = await compter(page, await capture(page), 'azur', [0, 0, 1, 0.5])
    expect(haut.oui / haut.total).toBeLessThan(0.01)
    expect(erreurs).toEqual([])
  })

  test('la liste des trains ouverte, la locomotive choisie se détache encore sur son bouton rond', async ({ page }) => {
    await ouvrirLeHuitParSonLien(page)
    const bouton = page.getByRole('button', { name: 'Changer de train' })
    for (const nom of ['Tram-train de l’Ouest lyonnais', 'Train régional à étage', 'Locomotive vapeur']) {
      await bouton.click()
      await page.getByRole('button', { name: nom }).click()
      await bouton.click()
      // Contraste entre le fond du bouton et la plus grande pièce du dessin, la caisse.
      const contraste = await bouton.evaluate((b) => {
        const clarte = (c: string) => {
          const d = document.createElement('canvas').getContext('2d')!
          d.fillStyle = c
          d.fillRect(0, 0, 1, 1)
          const [r, v, bl] = [...d.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((n) => (n / 255 <= 0.03928 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4))
          return 0.2126 * r! + 0.7152 * v! + 0.0722 * bl!
        }
        const aire = (r: Element) => Number(r.getAttribute('width') ?? 0) * Number(r.getAttribute('height') ?? 0)
        const formes = [...b.querySelectorAll('svg rect[fill], svg path[fill]:not([fill="none"])')]
        const caisse = formes.find((f) => f.tagName === 'path' && f.getAttribute('stroke')) ?? formes.sort((x, y) => aire(y) - aire(x))[0]!
        const [a, z] = [clarte(getComputedStyle(b).backgroundColor), clarte(caisse.getAttribute('fill')!)].sort((x, y) => y - x)
        return (a! + 0.05) / (z! + 0.05)
      })
      expect(contraste, nom).toBeGreaterThanOrEqual(3)
      await bouton.click()
    }
  })

  test('la nuit tombe d’un bouton, allume fenêtres et phares, et reste après un rechargement', async ({ page }) => {
    const erreurs = surveiller(page)
    await ouvrirLeHuitParSonLien(page)
    await cacherCommandes(page)
    const nuit = page.getByRole('button', { name: 'Nuit', exact: true })
    await expect(nuit).toHaveAttribute('aria-pressed', 'false')
    // Le train est à l'arrêt et rien ne bouge : le jour et la nuit se comparent sur la même image.
    const imageJour = await imageFigee(page)
    const jour = await clarteMoyenne(page, imageJour)
    const boite = (await page.locator('canvas').boundingBox())!
    const fenetres = (await sonde(page)).reperes.filter(([genre, x, y]) => genre === 'fenetre' && x >= 2 && y >= 2 && x < boite.width - 2 && y < boite.height - 2)
    expect(fenetres.length).toBeGreaterThanOrEqual(4)
    // Autour de chaque fenêtre, un petit carré de pixels : de loin, une fenêtre n'en fait que deux ou trois.
    const voisins = [-2, -1, 0, 1, 2].flatMap((dx) => [-2, -1, 0, 1, 2].map((dy) => [dx, dy] as const))
    const points = fenetres.flatMap(([, x, y]) => voisins.map(([dx, dy]) => [x + dx, y + dy] as [number, number]))
    /**
     * Fenêtres allumées : un pixel à la fois vif et jaune. La nuit, tout ce qui n'éclaire pas
     * s'assombrit d'un tiers, murs jaunes compris : seule une fenêtre qui brille reste vive.
     */
    const allumees = async (image: Buffer) => {
      const lus = await pixels(page, image, points)
      return fenetres.filter((_, i) => lus.slice(i * 25, i * 25 + 25).some(([r, , b]) => r > 170 && r - b > 60)).length
    }
    expect((await sonde(page)).phares).toBeLessThan(0.2)

    await nuit.click()
    await expect(nuit).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(async () => clarteMoyenne(page, await capture(page)), { timeout: 20_000 }).toBeLessThan(jour * 0.7)
    const imageNuit = await imageFigee(page)
    expect(await allumees(imageNuit)).toBeGreaterThanOrEqual(1)
    expect((await sonde(page)).phares).toBeGreaterThan(1)

    // Depuis la cabine, le haut de l'image est du ciel : bleu nuit.
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await expect(page.locator('canvas')).toHaveAttribute('data-vue', 'locomotive')
    const largeur = Math.floor((await page.locator('canvas').boundingBox())!.width)
    const ciel = async () => {
      const [[r, v, b]] = (await pixels(page, await capture(page), [[Math.floor(largeur / 2), 3]])) as [[number, number, number]]
      return Math.round((r + v + b) / 3)
    }
    await expect.poll(ciel, { timeout: 20_000 }).toBeLessThan(70)
    await nuit.click()
    await expect.poll(ciel, { timeout: 20_000 }).toBeGreaterThan(190)
    await nuit.click()
    await expect(nuit).toHaveAttribute('aria-pressed', 'true')

    await recharger(page)
    await ouvrirLeHuitParSonLien(page, 'Dans la locomotive')
    await expect(nuit).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(ciel, { timeout: 20_000 }).toBeLessThan(70)
    expect(erreurs).toEqual([])
  })
})

test('en marche l’image bouge, et « Arrêter le train » arrête vraiment le train', async ({ page }) => {
  const erreurs = surveiller(page)
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
  await expect(page.getByRole('button', { name: 'Rouler doucement' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeGreaterThan(50)
  await imageBouge(page, await capture(page))
  await arreter(page)
  expect(erreurs).toEqual([])
})

test('le train est vivant : roues qui tournent, caisse qui penche en courbe, wagons qui suivent, pays qui bouge', async ({ page }) => {
  const erreurs = surveiller(page)
  await ouvrir(page)
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  const pire = (s: Sonde) => Math.max(...s.vehicules.map((v) => Math.abs(v.roulis)))
  // Dans une courbe prise vite, la caisse penche de plusieurs degrés…
  await expect.poll(async () => pire(await sonde(page)), { timeout: 60_000, intervals: [100] }).toBeGreaterThan(2)
  // … et la locomotive a déjà tourné quand son dernier wagon est encore dans l'alignement d'avant.
  const pli = (s: Sonde) => Math.abs(((s.vehicules[0]!.cap - s.vehicules[2]!.cap + 540) % 360) - 180)
  await expect.poll(async () => pli(await sonde(page)), { timeout: 60_000, intervals: [100] }).toBeGreaterThan(10)
  // Les roues tournent de ce que le train avance, chacune selon son rayon : 6,5 mm devant, 5,5 mm derrière.
  const s = await sonde(page)
  expect(s.distance).toBeGreaterThan(200)
  expect(s.vehicules[0]!.roue).toBeCloseTo(s.distance / 6.5, 3)
  expect(s.vehicules[1]!.roue).toBeCloseTo((s.distance - 62) / 5.5, 3)

  // À l'arrêt le train se redresse, et le pays continue de vivre : l'image change encore.
  await arreter(page)
  await expect.poll(async () => pire(await sonde(page)), { timeout: 20_000 }).toBeLessThan(0.01)
  await cacherCommandes(page)
  await imageBouge(page, await capture(page))
  expect(erreurs).toEqual([])
})

test('au coup de klaxon, l’œil du conducteur saute avec sa locomotive : il ne passe pas au travers du toit', async ({ page }) => {
  // Par son lien, le train s'arrête toujours au même endroit : devant le quai, le conducteur se lève pour voir les voyageurs.
  await ouvrirLeHuitParSonLien(page, 'Dans la locomotive')
  await page.getByRole('button', { name: 'Changer de train' }).click()
  await page.getByRole('button', { name: 'Tram-train de l’Ouest lyonnais' }).click()
  await arreter(page)
  // Chaque image peinte pendant le saut : de combien la caisse monte, et l'œil au-dessus d'elle.
  const releve = await page.evaluate(async () => {
    const toile = document.querySelector('canvas') as unknown as { sonde: () => { oeilSurCaisse: number; vehicules: { secousse: number }[] } }
    const lire = () => ({ saut: toile.sonde().vehicules[0]!.secousse, oeil: toile.sonde().oeilSurCaisse })
    const images = [lire()]
    document.querySelector<HTMLButtonElement>('.avertisseur')!.click()
    let saute = false
    await new Promise<void>((fini) => {
      const suivre = () => {
        const i = lire()
        images.push(i)
        saute ||= i.saut > 1
        if (saute && i.saut === 0) fini()
        else requestAnimationFrame(suivre)
      }
      requestAnimationFrame(suivre)
    })
    return images
  })
  expect(Math.max(...releve.map((i) => i.saut)), 'la locomotive saute').toBeGreaterThan(1)
  for (const { oeil } of releve) expect(oeil).toBeCloseTo(releve[0]!.oeil, 2)
})

test('la locomotive à vapeur fume quand elle roule et quand elle siffle', async ({ page }) => {
  const erreurs = surveiller(page)
  await ouvrir(page)
  await page.getByRole('button', { name: 'Changer de train' }).click()
  await page.getByRole('button', { name: 'Locomotive vapeur' }).click()
  await arreter(page)
  await cacherCommandes(page)
  await expect.poll(async () => (await sonde(page)).fumee, { timeout: 15_000 }).toBe(0)
  const sansFumee = (await compter(page, await capture(page), 'fumee')).oui
  // Le sifflet lâche un jet de vapeur, même à l'arrêt.
  await expect(async () => {
    await page.getByRole('button', { name: 'Sifflet du train' }).click()
    expect((await sonde(page)).fumee).toBeGreaterThan(0)
  }).toPass({ timeout: 20_000 })
  // En marche, un panache suit la locomotive : il se voit sur l'image.
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(async () => (await compter(page, await capture(page), 'fumee')).oui, { timeout: 60_000 }).toBeGreaterThan(sansFumee + 30)
  expect((await sonde(page)).fumee).toBeGreaterThan(0)
  expect(erreurs).toEqual([])
})

test('la vue 3D reste légère : peu d’objets à dessiner, peu de triangles', async ({ page }) => {
  await ouvrir(page)
  for (const vue of ['En relief', 'Dans la locomotive']) {
    await page.getByRole('button', { name: vue }).click()
    await expect(page.locator('canvas')).toHaveAttribute('data-vue', vue === 'En relief' ? 'ensemble' : 'locomotive')
    await expect.poll(async () => (await sonde(page)).dessin.appels, { timeout: 15_000 }).toBeGreaterThan(0)
    // Avant la fusion du décor : 386 objets et 52 000 triangles par image en relief, ombres comprises.
    const { dessin } = await sonde(page)
    expect(dessin.appels, `${vue} : objets dessinés par image`).toBeLessThanOrEqual(80)
    expect(dessin.triangles, `${vue} : triangles par image`).toBeLessThanOrEqual(30_000)
  }
})

test('les commandes du train sont assez grosses pour un doigt de quatre ans', async ({ page }) => {
  const erreurs = surveiller(page)
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
  /** Chaque bouton visible de la scène, mesuré ; rend leur nombre. */
  const mesurer = async () => {
    const boutons = page.locator('.scene button').filter({ visible: true })
    const nombre = await boutons.count()
    for (let i = 0; i < nombre; i++) {
      const b = boutons.nth(i)
      const t = await taille(b)
      const nom = (await b.getAttribute('aria-label')) ?? (await b.textContent())
      expect(t.largeur, `largeur de « ${nom} »`).toBeGreaterThanOrEqual(60)
      expect(t.hauteur, `hauteur de « ${nom} »`).toBeGreaterThanOrEqual(60)
      expect(await estPeint(b), `« ${nom} » est atteignable`).toBe(true)
    }
    return nombre
  }
  // Fermé, puis ouvert : les boutons « Pupitre » et « Vue douce » s'effacent pendant qu'on choisit son train.
  await expect(page.getByRole('button', { name: 'Pupitre' })).toBeVisible()
  const fermes = await mesurer()
  await page.getByRole('button', { name: 'Changer de train' }).click()
  await expect(page.getByRole('group', { name: 'Choisir le train' }).getByRole('button')).toHaveCount(8)
  expect(await mesurer()).toBeGreaterThanOrEqual(fermes - 2 + 8)
  expect(erreurs).toEqual([])
})

for (const fenetre of [
  { nom: 'téléphone couché', width: 844, height: 390 },
  { nom: 'ordinateur agrandi à 200 %', width: 640, height: 400 },
]) {
  test(`${fenetre.nom} : les commandes laissent voir la scène`, async ({ page }) => {
    await page.setViewportSize(fenetre)
    await ouvrir(page)
    /** Part de la scène cachée par les boutons et la bulle d'aide posés dessus. */
    const couverte = () =>
      page.evaluate(() => {
        const scene = document.querySelector('.scene')!.getBoundingClientRect()
        let aire = 0
        for (const el of document.querySelectorAll('.scene .rond, .scene .levier, .scene .avertisseur, .scene .choix-loco button, .scene .aide, .scene .commandes .bouton')) {
          const r = el.getBoundingClientRect()
          aire += Math.max(0, Math.min(r.right, scene.right) - Math.max(r.left, scene.left)) * Math.max(0, Math.min(r.bottom, scene.bottom) - Math.max(r.top, scene.top))
        }
        return { part: aire / (scene.width * scene.height), hauteur: scene.height }
      })
    const fermee = await couverte()
    // La scène prend presque toute la hauteur de la fenêtre.
    expect(fermee.hauteur).toBeGreaterThanOrEqual(fenetre.height - 40)
    expect(fermee.part).toBeLessThan(0.2)
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await expect(page.getByRole('group', { name: 'Choisir le train' }).getByRole('button')).toHaveCount(8)
    expect((await couverte()).part).toBeLessThan(0.3)
  })
}

test('le son : le train s’entend dès qu’on le regarde, le réglage est gardé, tout se tait en quittant la vue', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  await ouvrir(page)
  // On est arrivé par des appuis : le train roule et s'entend, sans avoir touché une commande de la scène.
  await expect.poll(() => etatsAudio(page)).toEqual(['running'])
  const son = page.getByRole('button', { name: 'Son', exact: true })
  await expect(son).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => niveauSonore(page, 1500), { timeout: 20_000 }).toBeGreaterThan(0.005)
  // L'avertisseur et les allures ne rouvrent pas un second contexte.
  await page.getByRole('button', { name: 'Klaxon du train' }).click()
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  expect(await etatsAudio(page)).toEqual(['running'])

  // L'onglet passe derrière : silence. Il revient : le son reprend.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(() => etatsAudio(page)).toEqual(['suspended'])
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(() => etatsAudio(page)).toEqual(['running'])

  // Couper le son ferme le contexte ; le réglage survit au rechargement.
  await son.click()
  await expect(son).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => etatsAudio(page)).toEqual(['closed'])
  await recharger(page)
  await rouvrir(page)
  await expect(son).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Klaxon du train' }).click()
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await page.locator('canvas').click({ position: { x: 20, y: 260 } })
  expect(await etatsAudio(page)).toEqual([])

  // Remettre le son, changer de vue : le même contexte continue, rien n'a été fermé.
  await son.click()
  await expect(son).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => etatsAudio(page)).toEqual(['running'])
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vue', 'locomotive')
  expect(await fermeturesAudio(page)).toBe(0)
  expect(await etatsAudio(page)).toEqual(['running'])
  // Quitter la vue ferme le son ; y revenir le relance, sans rien toucher d'autre.
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect.poll(() => etatsAudio(page)).toEqual(['closed'])
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect.poll(() => etatsAudio(page)).toEqual(['closed', 'running'])
  expect(erreurs).toEqual([])
})

test('si le navigateur retient le son à l’ouverture, le premier appui sur la scène le lance', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  // Comme un navigateur qui ne compte pas les appuis de navigation : la page n'a « jamais été touchée ».
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userActivation', { configurable: true, get: () => ({ hasBeenActive: false, isActive: false }) })
  })
  await ouvrir(page)
  await expect(page.getByRole('button', { name: 'Son', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await etatsAudio(page)).toEqual([])
  // Un appui sur l'image elle-même, pas sur une commande du train.
  await page.locator('canvas').click({ position: { x: 20, y: 260 } })
  await expect.poll(() => etatsAudio(page)).toEqual(['running'])
  expect(erreurs).toEqual([])
})

/** Les notes de chaque avertisseur : forme de l'onde et hauteur en hertz, de la plus grave à la plus aiguë. */
const INSPIRES = [
  // Cloche de tram : deux coups, chacun de trois notes pures qui ne s'accordent pas tout à fait.
  { titre: 'Tram-train de l’Ouest lyonnais', court: 'Tram-train', avertisseur: 'Cloche', vehicules: 4, notes: ['sine 1245', 'sine 1245', 'sine 3436', 'sine 3436', 'sine 6723', 'sine 6723'] },
  // Trompe : la grave puis l'aiguë.
  { titre: 'Train régional à étage', court: 'À étage', avertisseur: 'Trompe', vehicules: 3, notes: ['sawtooth 370', 'sawtooth 466'] },
  // Corne : deux notes très graves ensemble.
  { titre: 'Locomotive de marchandises', court: 'Marchandises', avertisseur: 'Grosse corne', vehicules: 3, notes: ['sawtooth 196', 'sawtooth 247'] },
  // Tut-tut : deux coups brefs, à deux notes chacun.
  { titre: 'Petit autorail bleu', court: 'Autorail', avertisseur: 'Tut-tut', vehicules: 1, notes: ['sawtooth 392', 'sawtooth 392', 'sawtooth 494', 'sawtooth 494'] },
]
const ORIGINE = [
  { titre: 'Locomotive à piles', avertisseur: 'Klaxon', notes: ['square 740', 'square 740'] },
  { titre: 'Locomotive vapeur', avertisseur: 'Sifflet', notes: ['sine 523', 'sine 659', 'sine 784'] },
  { titre: 'Locomotive diesel', avertisseur: 'Corne', notes: ['sawtooth 277', 'sawtooth 349'] },
  { titre: 'Train à grande vitesse', avertisseur: 'Deux tons', notes: ['square 698', 'square 880'] },
]

test('le moteur monte avec la vitesse, et se tait à l’arrêt', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  // Sans les enregistrements : c'est le moteur calculé qui porte sa note sur ses oscillateurs.
  await page.route('**/sons/*.mp3', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'ceci n’est pas un son' }))
  await ouvrir(page)
  await expect.poll(() => etatsAudio(page)).toEqual(['running'])
  // Locomotive à piles : la note du moteur suit la vitesse du train.
  await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeGreaterThan(120)
  await expect.poll(() => noteDuMoteur(page)).toBeGreaterThan(110)
  const lente = await noteDuMoteur(page)
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(() => noteDuMoteur(page), { timeout: 20_000 }).toBeGreaterThan(lente + 40)
  // À l'arrêt, plus un bruit.
  await arreter(page)
  await expect.poll(() => niveauSonore(page, 600), { timeout: 20_000 }).toBeLessThan(0.0005)
  expect(erreurs).toEqual([])
})

/** Niveau sonore de chaque train nommé, l'un après l'autre, le train roulant doucement. */
async function niveauxDesTrains(page: Page, titres: string[]): Promise<Record<string, number>> {
  await ecouter(page)
  await ouvrir(page)
  await expect.poll(() => etatsAudio(page)).toEqual(['running'])
  await expect(page.getByRole('button', { name: 'Rouler doucement' })).toHaveAttribute('aria-pressed', 'true')
  const niveaux: Record<string, number> = {}
  for (const titre of titres) {
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await page.getByRole('button', { name: titre, exact: true }).click()
    await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeGreaterThan(100)
    // Ce sont les enregistrements qu'on compare. Tant que celui du train n'est pas arrivé, le bruit calculé le
    // remplace : celui de la diesel, très grave, mesure le double de son enregistrement sur toute la bande.
    const locomotive = LOCOMOTIVES.find((l) => l.designation === titre)!
    const boucle = MOTEURS[locomotive.id]
    await expect
      .poll(() => page.locator('canvas').evaluate((c, { id, boucle }) => {
        const s = (c as unknown as { sondeSon: () => { fichiers: Record<string, string>; moteur: string; echappements: number } }).sondeSon()
        return s.fichiers[id] === 'pret' && (boucle ? s.moteur === 'fichier' : s.echappements > 0)
      }, { id: boucle ?? 'vapeurEchappement', boucle: boucle !== null }), { message: titre, timeout: 30_000 })
      .toBe(true)
    // Le temps que les réglages du moteur glissent vers ceux du nouveau modèle.
    await niveauSonore(page, 600)
    // Une boucle enregistrée dure jusqu'à dix secondes et varie d'un bout à l'autre : on l'écoute en entier.
    niveaux[titre] = await niveauSonore(page, 10_000)
  }
  return niveaux
}

/**
 * Les huit trains s'entendent à des niveaux voisins : chacun à moins de 4,8 décibels de la locomotive à piles,
 * plus fort ou plus discret. Deux trains quelconques sont alors à moins de 10 décibels l'un de l'autre :
 * avant réglage, la diesel couvrait la vapeur de 31 décibels.
 * Huit trains à la suite dépassaient la limite du parcours sur une machine chargée : ils s'écoutent en deux fois,
 * et la locomotive à piles, écoutée les deux fois, sert de repère commun.
 */
for (const serie of [
  { nom: 'les quatre locomotives d’origine', titres: ORIGINE.map((t) => t.titre) },
  { nom: 'les quatre trains inspirés de vrais trains', titres: ['Locomotive à piles', ...INSPIRES.map((t) => t.titre)] },
]) {
  test(`${serie.nom} s’entendent à des niveaux voisins de celui de la locomotive à piles`, async ({ page }) => {
    // Cinq trains, dix secondes d'écoute chacun, plus une minute de plein temps au calme : on laisse le double.
    test.setTimeout(240_000)
    const erreurs = surveiller(page)
    const niveaux = await niveauxDesTrains(page, serie.titres)
    const mesures = Object.entries(niveaux).map(([m, n]) => `${m} ${n.toFixed(4)}`).join(', ')
    const repere = niveaux['Locomotive à piles']!
    for (const [titre, n] of Object.entries(niveaux)) {
      expect(n, mesures).toBeGreaterThan(0.005)
      expect(Math.max(n / repere, repere / n), `${titre} : ${mesures}`).toBeLessThan(Math.sqrt(3))
    }
    expect(Math.max(...Object.values(niveaux)) / Math.min(...Object.values(niveaux)), mesures).toBeLessThan(3)
    expect(erreurs).toEqual([])
  })
}

test('on choisit sa locomotive par un dessin, et elle est gardée', async ({ page }) => {
  const erreurs = surveiller(page)
  await ouvrir(page)
  const choix = page.getByRole('group', { name: 'Choisir le train' })
  await expect(choix).toHaveCount(0)
  await page.getByRole('button', { name: 'Changer de train' }).click()
  await expect(choix.getByRole('button')).toHaveCount(8)
  await expect(choix.getByRole('button', { name: 'Locomotive à piles' })).toHaveAttribute('aria-pressed', 'true')
  await choix.getByRole('button', { name: 'Locomotive diesel' }).click()
  await expect(choix).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Corne du train' })).toBeVisible()
  await page.getByRole('button', { name: 'Changer de train' }).click()
  await choix.getByRole('button', { name: 'Locomotive vapeur' }).click()
  await expect(page.getByRole('button', { name: 'Sifflet du train' })).toBeVisible()
  await page.getByRole('button', { name: 'Sifflet du train' }).click()
  await recharger(page)
  await rouvrir(page)
  await expect(page.getByRole('button', { name: 'Sifflet du train' })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-train-v1')!).modele)).toBe('vapeur')
  // Les réglages du train ne se mêlent pas à la caisse ni aux favoris.
  expect(await page.evaluate(() => 'modele' in JSON.parse(localStorage.getItem('tchoutchou-v1')!).state)).toBe(false)
  expect(erreurs).toEqual([])
})

/** Les notes fabriquées depuis le `depuis`-ième oscillateur : « forme hauteur », triées par hauteur. */
const notesJouees = (page: Page, depuis: number) =>
  page.evaluate(
    (depuis) =>
      (window as unknown as { ecoute: Ecoute }).ecoute.oscillos
        .slice(depuis)
        .map((o) => ({ type: o.type, hz: Math.round(o.frequency.value) }))
        .sort((a, b) => a.hz - b.hz || a.type.localeCompare(b.type))
        .map((n) => `${n.type} ${n.hz}`),
    depuis,
  )
const nombreOscillos = (page: Page) => page.evaluate(() => (window as unknown as { ecoute: Ecoute }).ecoute.oscillos.length)

test('sans les enregistrements, les quatre avertisseurs d’origine gardent leurs notes calculées, et aucun des huit ne sonne comme un autre', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  // Le sifflet de la vapeur et la corne de la diesel sont de vrais enregistrements (parcours des sons).
  // Ici les fichiers arrivent abîmés : c'est le repli calculé de chacun qu'on écoute, note par note.
  await page.route('**/sons/*.mp3', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'ceci n’est pas un son' }))
  await ouvrir(page)
  await expect.poll(() => etatsAudio(page)).toEqual(['running'])
  const fichiers = () => page.locator('canvas').evaluate((c) => Object.values((c as unknown as { sondeSon: () => { fichiers: Record<string, string> } | null }).sondeSon()?.fichiers ?? {}))
  await expect.poll(fichiers, { timeout: 30_000 }).toEqual(['echec', 'echec', 'echec', 'echec', 'echec'])
  // À l'arrêt : un train qui roule fait tinter la gare, et ses notes se mêleraient à celles de l'avertisseur.
  await arreter(page)
  for (const t of ORIGINE) {
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await page.getByRole('button', { name: t.titre, exact: true }).click()
    const avertisseur = page.getByRole('button', { name: t.avertisseur === 'Deux tons' ? 'Deux tons : avertisseur du train' : `${t.avertisseur} du train`, exact: true })
    await expect(avertisseur).toBeVisible()
    const avant = await nombreOscillos(page)
    await avertisseur.click()
    // Une note prévue un peu plus tard ne prend sa hauteur qu'à son tour : on attend qu'elles soient toutes là.
    await expect.poll(() => notesJouees(page, avant), { timeout: 15_000 }).toEqual(t.notes)
  }
  // Les notes des quatre trains inspirés sont vérifiées à l'écoute dans le parcours suivant.
  const signatures = [...ORIGINE, ...INSPIRES].map((t) => t.notes.join(', '))
  expect(new Set(signatures).size).toBe(8)
  expect(erreurs).toEqual([])
})

test('quatre trains inspirés de vrais trains : chacun son dessin, ses caisses et son avertisseur', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  // Les notes lues ici sont celles du repli calculé : les enregistrements arrivent abîmés.
  await page.route('**/sons/*.mp3', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'ceci n’est pas un son' }))
  await ouvrir(page)
  await expect.poll(() => etatsAudio(page)).toEqual(['running'])
  const choix = page.getByRole('group', { name: 'Choisir le train' })
  await page.getByRole('button', { name: 'Changer de train' }).click()
  // Huit dessins, tous différents : on choisit sans lire. Le tram-train vient juste après les quatre du début.
  const dessins = await choix.locator('svg').evaluateAll((svgs) => svgs.map((s) => s.innerHTML))
  expect(dessins).toHaveLength(8)
  expect(new Set(dessins).size).toBe(8)
  for (const d of dessins) expect(d.length).toBeGreaterThan(80)
  await expect(choix.getByRole('button').nth(4)).toHaveAccessibleName('Tram-train de l’Ouest lyonnais')
  await expect(choix.getByRole('button').nth(4)).toHaveText('Tram-train')
  await page.keyboard.press('Escape')

  const oscillos = () => page.evaluate(() => (window as unknown as { ecoute: Ecoute }).ecoute.oscillos.map((o) => o.type))
  // À l'arrêt : un train qui roule fait tinter la gare, et ses notes se mêleraient à celles de l'avertisseur.
  await arreter(page)
  for (const t of INSPIRES) {
    await page.getByRole('button', { name: 'Changer de train' }).click()
    const bouton = choix.getByRole('button', { name: t.titre, exact: true })
    await expect(bouton).toHaveText(t.court)
    await bouton.click()
    await expect(choix).toHaveCount(0)
    // Le train est recomposé : le tram-train a quatre caisses, l'autorail roule seul.
    await expect.poll(async () => (await sonde(page)).vehicules.length, { timeout: 15_000 }).toBe(t.vehicules)
    const avertisseur = page.getByRole('button', { name: t.avertisseur === 'Deux tons' ? 'Deux tons : avertisseur du train' : `${t.avertisseur} du train`, exact: true })
    await expect(avertisseur).toBeVisible()
    const avant = await oscillos()
    await avertisseur.click()
    // L'avertisseur fabrique ses notes : aucune erreur, de nouveaux oscillateurs.
    await expect.poll(async () => (await oscillos()).length).toBeGreaterThan(avant.length)
    if (t.avertisseur === 'Cloche') {
      // Une cloche de tram : deux coups, chacun fait de plusieurs notes pures qui s'éteignent.
      const notes = (await oscillos()).slice(avant.length)
      expect(notes.length).toBeGreaterThanOrEqual(4)
      expect(new Set(notes)).toEqual(new Set(['sine']))
    }
    // Chacun a sa voix : la forme de l'onde, la hauteur et le nombre de ses notes.
    await expect.poll(() => notesJouees(page, avant.length), { timeout: 15_000 }).toEqual(t.notes)
  }
  // Le dernier choisi est gardé, et le bouton rond porte son dessin.
  await recharger(page)
  await rouvrir(page)
  await expect(page.getByRole('button', { name: 'Tut-tut du train' })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-train-v1')!).modele)).toBe('autorail')
  await expect.poll(async () => (await sonde(page)).vehicules.length, { timeout: 15_000 }).toBe(1)
  expect(await page.getByRole('button', { name: 'Changer de train' }).locator('svg').evaluate((s) => s.innerHTML)).toBe(dessins[7])
  expect(erreurs).toEqual([])
})

for (const fenetre of [
  { nom: 'téléphone debout', width: 390, height: 844, rangees: 2, defile: false },
  { nom: 'téléphone debout, haut et étroit', width: 360, height: 800, rangees: 1, defile: true },
  { nom: 'téléphone couché', width: 844, height: 390, rangees: 1, defile: false },
  { nom: 'ordinateur', width: 1280, height: 800, rangees: 1, defile: false },
  { nom: 'fenêtre basse, juste avant la rangée de huit', width: 768, height: 400, rangees: 1, defile: true },
  // Entre le téléphone et l'ordinateur : quatre trains par rangée.
  { nom: 'tablette debout', width: 600, height: 900, rangees: 2, defile: false },
  // Trop petits pour une grille : une seule rangée, qui défile sous le doigt.
  { nom: 'tout petit téléphone debout', width: 320, height: 568, rangees: 1, defile: true },
  { nom: 'petit téléphone debout', width: 360, height: 640, rangees: 1, defile: true },
  { nom: 'tout petit téléphone couché', width: 568, height: 320, rangees: 1, defile: true },
  { nom: 'petit téléphone couché', width: 667, height: 375, rangees: 1, defile: true },
]) {
  test(`${fenetre.nom} : le choix des huit trains tient à l’écran, sans rien recouvrir`, async ({ page }) => {
    const erreurs = surveiller(page)
    await page.setViewportSize({ width: fenetre.width, height: fenetre.height })
    await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
    const ouvreur = page.getByRole('button', { name: 'Changer de train' })
    await ouvreur.click()
    const groupe = page.getByRole('group', { name: 'Choisir le train' })
    const boutons = groupe.getByRole('button')
    await expect(boutons).toHaveCount(8)

    // Choix ouvert, les boutons ronds se touchent encore en leur centre : on peut refermer le choix, couper le son.
    await page.locator('.scene .reglages-train').evaluate((el) => el.scrollIntoView({ block: 'start' }))
    const ronds = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.scene .rond')].map((el) => {
        const r = el.getBoundingClientRect()
        const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return { nom: el.getAttribute('aria-label'), libre: dessus !== null && (el === dessus || el.contains(dessus)) }
      }),
    )
    // Au doigt, téléphone couché, la scène a pris tout l'écran d'elle-même : on y trouve de quoi la réduire.
    const enGrand = (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) && fenetre.width > fenetre.height && fenetre.height <= 480
    await expect(page.locator('.scene')).toHaveAttribute('data-plein', String(enGrand))
    expect(ronds).toEqual(['Son', 'Nuit', 'Mode casque', 'Changer de train', ...(enGrand ? ['Quitter le plein écran', 'Voir tout le circuit'] : ['Plein écran'])].map((nom) => ({ nom, libre: true })))

    // Téléphone couché, la scène est plus haute que ce qui reste au-dessus du menu : la page défile jusqu'au choix.
    await page.locator('.choix-loco').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    for (let i = 0; i < 8; i++) {
      const b = boutons.nth(i)
      const nom = await b.getAttribute('aria-label')
      // Dans une rangée qui défile, on amène le train sous le doigt avant de le toucher.
      if (fenetre.defile) await b.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
      const t = await taille(b)
      expect(t.largeur, `largeur de « ${nom} »`).toBeGreaterThanOrEqual(60)
      expect(t.hauteur, `hauteur de « ${nom} »`).toBeGreaterThanOrEqual(60)
      expect(await estPeint(b), `« ${nom} » est atteignable`).toBe(true)
    }
    await page.locator('.choix-loco').evaluate((el) => {
      el.scrollLeft = 0
    })
    const mesures = await page.evaluate(() => {
      type Boite = { g: number; h: number; d: number; b: number }
      const boite = (el: Element): Boite => {
        const r = el.getBoundingClientRect()
        return { g: r.left, h: r.top, d: r.right, b: r.bottom }
      }
      const cadre = document.querySelector('.scene .choix-loco')!
      const fenetre = boite(cadre)
      const choix = [...document.querySelectorAll('.scene .choix-loco button')]
      const menu = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--menu')) || 0
      return {
        // Ce qu'on voit de chaque bouton : dans une rangée qui défile, le cadre rogne ceux qui attendent plus loin.
        choix: choix.map(boite).map((r) => ({ g: Math.max(r.g, fenetre.g), h: r.h, d: Math.max(Math.max(r.g, fenetre.g), Math.min(r.d, fenetre.d)), b: r.b })),
        entiers: choix.map(boite),
        cadre: fenetre,
        rangees: new Set(choix.map((b) => Math.round(b.getBoundingClientRect().top))).size,
        defile: cadre.scrollWidth > cadre.clientWidth + 1,
        polices: choix.map((b) => parseFloat(getComputedStyle(b.querySelector('span')!).fontSize)),
        // Un nom coupé, ou qui touche le bord de son bouton, ne se lit pas.
        debords: choix.map((b) => {
          const mot = b.querySelector('span')!.getBoundingClientRect()
          const r = b.getBoundingClientRect()
          const bord = parseFloat(getComputedStyle(b).borderLeftWidth)
          return mot.left < r.left + bord || mot.right > r.right - bord || mot.bottom > r.bottom - bord
        }),
        // Le mot lui-même, pas la boîte qui l'entoure : ce qu'il reste de blanc de chaque côté.
        bords: choix.map((b) => {
          const mot = document.createRange()
          mot.selectNodeContents(b.querySelector('span')!)
          const [m, r] = [mot.getBoundingClientRect(), b.getBoundingClientRect()]
          const bord = parseFloat(getComputedStyle(b).borderLeftWidth)
          return Math.min(m.left - r.left, r.right - m.right) - bord
        }),
        ecart: choix[1]!.getBoundingClientRect().left - choix[0]!.getBoundingClientRect().right,
        // Le dessin non plus ne sort pas de son bouton.
        dessinsDehors: choix.map((b) => {
          const d = b.querySelector('svg')!.getBoundingClientRect()
          const r = b.getBoundingClientRect()
          return d.left < r.left || d.right > r.right || d.top < r.top || d.bottom > r.bottom
        }),
        autres: [...document.querySelectorAll('.scene .rond, .scene .levier, .scene .avertisseur')].map(boite),
        scene: boite(document.querySelector('.scene')!),
        basVisible: innerHeight - menu,
      }
    })
    expect(mesures.rangees).toBe(fenetre.rangees)
    expect(mesures.defile).toBe(fenetre.defile)
    expect(mesures.debords).toEqual(Array(8).fill(false))
    expect(mesures.dessinsDehors).toEqual(Array(8).fill(false))
    // Un enfant qui commence à lire déchiffre le nom : jamais plus petit que 12 px, et il garde un peu de bord.
    expect(Math.min(...mesures.polices), `tailles des noms : ${mesures.polices.join(', ')}`).toBeGreaterThanOrEqual(12)
    if (fenetre.width >= 384) expect(Math.min(...mesures.bords), `du nom au bord : ${mesures.bords.map((b) => b.toFixed(1)).join(', ')}`).toBeGreaterThanOrEqual(3)
    // Un petit doigt qui vise un train ne touche pas son voisin.
    if (!fenetre.defile) expect(mesures.ecart).toBeGreaterThanOrEqual(8)
    type Boite = { g: number; h: number; d: number; b: number }
    const seChevauchent = (a: Boite, b: Boite) => a.g < b.d - 0.5 && b.g < a.d - 0.5 && a.h < b.b - 0.5 && b.h < a.b - 0.5
    const visibles = mesures.choix.filter((r) => r.d - r.g > 0.5)
    visibles.forEach((a, i) => {
      // Dans la scène, au-dessus du menu, et sur aucune autre commande ni aucun autre train.
      expect(a.g, `train ${i}`).toBeGreaterThanOrEqual(mesures.scene.g)
      expect(a.d, `train ${i}`).toBeLessThanOrEqual(mesures.scene.d + 0.5)
      expect(a.h, `train ${i}`).toBeGreaterThanOrEqual(mesures.scene.h)
      expect(a.b, `train ${i}`).toBeLessThanOrEqual(Math.min(mesures.scene.b, mesures.basVisible) + 0.5)
      for (const autre of mesures.autres) expect(seChevauchent(a, autre), `train ${i} sur une commande`).toBe(false)
      visibles.slice(i + 1).forEach((b, j) => expect(seChevauchent(a, b), `trains ${i} et ${i + 1 + j}`).toBe(false))
    })
    // Le cadre du choix lui-même ne passe sous aucune commande (une rangée qui défile peut porter une barre).
    for (const autre of mesures.autres) expect(seChevauchent(mesures.cadre, autre), 'le choix sur une commande').toBe(false)
    // Ce qu'on voit des huit trains ne prend pas plus du tiers de la scène : on voit encore la voie.
    const aire = visibles.reduce((s, r) => s + (r.d - r.g) * (r.b - r.h), 0)
    expect(aire / ((mesures.scene.d - mesures.scene.g) * (mesures.scene.b - mesures.scene.h))).toBeLessThan(1 / 3)

    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/trains-${fenetre.width}x${fenetre.height}.png` })

    // Debout, le choix et les commandes laissent voir plus de la moitié de la scène.
    if (fenetre.height > 700) {
      const commandes = (await page.locator('.scene .commandes').boundingBox())!.height
      expect(commandes / (mesures.scene.b - mesures.scene.h)).toBeLessThan(0.5)
    }

    if (fenetre.defile) {
      // Le premier train est entier, et un train coupé par le bord dit qu'il y en a d'autres à faire glisser.
      expect(mesures.entiers[0]!.g).toBeGreaterThanOrEqual(mesures.cadre.g - 0.5)
      const coupes = mesures.entiers.filter((r) => r.g < mesures.cadre.d - 20 && r.d > mesures.cadre.d + 20)
      expect(coupes, 'un train dépasse du bord droit').toHaveLength(1)
      // Au clavier, Tab passe d'un train au suivant : celui qui a le focus est toujours entier dans la rangée.
      await boutons.nth(0).focus()
      for (let i = 0; i < 8; i++) {
        if (i > 0) await page.keyboard.press('Tab')
        await expect(boutons.nth(i)).toBeFocused()
        await expect
          .poll(
            () =>
              boutons.nth(i).evaluate((el) => {
                const r = el.getBoundingClientRect()
                const c = el.parentElement!.getBoundingClientRect()
                return r.left >= c.left - 0.5 && r.right <= c.right + 0.5
              }),
            { message: `le train ${i}, atteint au clavier, est entier` },
          )
          .toBe(true)
      }
      // On choisit le dernier, tout au bout de la rangée : à la réouverture, c'est lui qu'on a sous les yeux.
      await boutons.nth(7).evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
      await boutons.nth(7).click()
      await expect(groupe).toHaveCount(0)
      await ouvreur.click()
      const choisi = groupe.getByRole('button', { name: 'Petit autorail bleu' })
      await expect(choisi).toHaveAttribute('aria-pressed', 'true')
      await expect
        .poll(() =>
          choisi.evaluate((el) => {
            const r = el.getBoundingClientRect()
            const c = el.parentElement!.getBoundingClientRect()
            return r.left >= c.left - 0.5 && r.right <= c.right + 0.5
          }),
        )
        .toBe(true)
    } else {
      // Sans défilement, les huit trains sont là d'un coup d'œil.
      mesures.entiers.forEach((r, i) => expect(r.d, `train ${i}`).toBeLessThanOrEqual(mesures.cadre.d + 0.5))
    }
    expect(erreurs).toEqual([])
  })
}

test('au clavier : après le choix d’une locomotive on reste sur son bouton, et Échap referme le choix', async ({ page }) => {
  const erreurs = surveiller(page)
  // Comme sur iPhone : pas de vrai plein écran, la scène s'étale en plein cadre.
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('plein écran refusé'))
  })
  await ouvrir(page)
  const bouton = page.getByRole('button', { name: 'Changer de train' })
  const choix = page.getByRole('group', { name: 'Choisir le train' })
  await bouton.focus()
  await page.keyboard.press('Enter')
  await expect(choix.getByRole('button')).toHaveCount(8)
  await choix.getByRole('button', { name: 'Locomotive vapeur' }).focus()
  await page.keyboard.press('Enter')
  await expect(choix).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Sifflet du train' })).toBeVisible()
  // Le bouton choisi a disparu avec le panneau : le clavier est revenu au bouton qui l'avait ouvert.
  await expect(bouton).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(choix.getByRole('button')).toHaveCount(8)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Escape')
  await expect(choix).toHaveCount(0)
  await expect(bouton).toHaveAttribute('aria-expanded', 'false')
  await expect(bouton).toBeFocused()

  // En plein cadre, Échap referme d'abord le choix ; un second Échap quitte le plein cadre.
  await page.getByRole('button', { name: 'Plein écran', exact: true }).click()
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'true')
  await bouton.focus()
  await page.keyboard.press('Enter')
  await expect(choix.getByRole('button')).toHaveCount(8)
  await page.keyboard.press('Escape')
  await expect(choix).toHaveCount(0)
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'true')
  await page.keyboard.press('Escape')
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'false')
  expect(erreurs).toEqual([])
})

test('en mode casque il ne reste qu’un bouton, au milieu, pour en sortir', async ({ page }) => {
  const erreurs = surveiller(page)
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await page.getByRole('button', { name: 'Mode casque' }).click()
  await expect(page.locator('.scene')).toHaveAttribute('data-casque', 'true')
  // Dans un casque en carton on ne touche pas l'écran : rien d'autre n'est peint sur les deux images.
  const boutons = page.locator('.scene button')
  await expect(boutons).toHaveCount(1)
  await expect(boutons).toHaveText('Quitter le mode casque')
  await expect(page.locator('.scene .aide')).toHaveCount(0)
  const fenetre = page.viewportSize()!
  await expect
    .poll(async () => {
      const b = (await boutons.boundingBox())!
      return Math.abs(b.x + b.width / 2 - fenetre.width / 2)
    })
    .toBeLessThan(2)
  expect(await estPeint(boutons)).toBe(true)
  // Le train continue à l'allure choisie.
  await expect.poll(() => vitesse(page), { timeout: 15_000 }).toBeGreaterThan(200)
  await deuxAppuis(boutons)
  await expect(page.locator('.scene')).toHaveAttribute('data-casque', 'false')
  await expect(page.getByRole('button', { name: 'Rouler vite' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Mode casque' })).toBeVisible()
  expect(erreurs).toEqual([])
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
    expect(await boutonsAtteignables(page)).toEqual(['Son', 'Nuit', 'Clochettes', 'Changer de train', 'Quitter le plein écran', 'Monter à bord', 'Aller à la gare', 'Arrêter le train', 'Rouler doucement', 'Rouler vite', 'Klaxon du train'])
    await page.getByRole('button', { name: 'Rouler vite' }).click()
    await expect(page.getByRole('button', { name: 'Rouler vite' })).toHaveAttribute('aria-pressed', 'true')
    if (sortie === 'bouton') await deuxAppuis(page.getByRole('button', { name: 'Quitter le plein écran' }))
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

test('le plein écran laisse l’écran dans son sens ; seul le mode casque demande le paysage', async ({ page }) => {
  // Le navigateur de test ne tourne pas : on note ce qui lui est demandé.
  await page.addInitScript(() => {
    const sens: string[] = []
    Object.assign(window, { sens })
    Object.defineProperty(ScreenOrientation.prototype, 'lock', { value: async (o: string) => void sens.push(o) })
  })
  const demandes = () => page.evaluate(() => (window as unknown as { sens: string[] }).sens)
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
  await page.getByRole('button', { name: 'Plein écran', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true)
  // Train en route, le plein écran se quitte en deux appuis.
  await deuxAppuis(page.getByRole('button', { name: 'Quitter le plein écran' }))
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'false')
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(false)
  expect(await demandes()).toEqual([])
  await page.getByRole('button', { name: 'Mode casque' }).click()
  await expect.poll(demandes).toEqual(['landscape'])
})

test('là où le vrai plein écran est refusé, le plein cadre suit la rotation de l’appareil', async ({ page }) => {
  // Comme sur iPhone : le navigateur refuse le plein écran, la scène s'étale par CSS. Ce refus ne doit lever aucune erreur.
  const erreurs = surveiller(page)
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('plein écran refusé'))
  })
  await ouvrir(page, 'Le petit tour', 'Dans la locomotive')
  await page.getByRole('button', { name: 'Plein écran', exact: true }).click()
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'true')
  const depart = page.viewportSize()!
  for (const fenetre of [{ width: depart.height, height: depart.width }, depart]) {
    await page.setViewportSize(fenetre)
    // Téléphone couché, « Mode casque » reste : c'est la position où on le glisse dans le casque.
    const couche = fenetre.width > fenetre.height && (await page.evaluate(() => matchMedia('(pointer: coarse)').matches))
    await expect.poll(() => taille(page.locator('canvas'))).toEqual({ largeur: fenetre.width, hauteur: fenetre.height })
    await expect
      .poll(() => page.locator('canvas').evaluate((c: HTMLCanvasElement) => Math.abs(c.width / c.height - c.clientWidth / c.clientHeight)))
      .toBeLessThan(0.01)
    expect(await boutonsAtteignables(page)).toEqual(['Son', 'Nuit', ...(couche ? ['Mode casque'] : []), 'Changer de train', 'Quitter le plein écran', 'Voir tout le circuit', 'Aller à la gare', 'Arrêter le train', 'Rouler doucement', 'Rouler vite', 'Pupitre : poste de conduite', 'Vue douce', 'Klaxon du train'])
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'false')
  expect(erreurs).toEqual([])
})

test('sortir du plein écran par le geste retour quitte aussi le mode casque', async ({ page }) => {
  const erreurs = surveiller(page)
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
  expect(erreurs).toEqual([])
})

test('ouvrir et refermer la vue en relief douze fois rend chaque fois la carte graphique', async ({ page }) => {
  // Vingt-cinq scènes construites à la suite, sans carte graphique : long sur une machine chargée.
  test.setTimeout(300_000)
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
    await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
  }
  // Seul le contexte de la vue affichée est encore en vie ; tous les autres ont été rendus.
  const vivants = () => page.evaluate(() => (window as unknown as { webgl: WebGLRenderingContext[] }).webgl.filter((c) => !c.isContextLost()).length)
  expect(await page.evaluate(() => (window as unknown as { webgl: WebGLRenderingContext[] }).webgl.length)).toBeGreaterThanOrEqual(13)
  await expect.poll(vivants).toBe(1)
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect.poll(vivants).toBe(0)
  expect(erreurs).toEqual([])
})

test('une scène qui échoue à se construire rend la carte graphique, et l’écran le dit', async ({ page }) => {
  await page.addInitScript(() => {
    const contextes: WebGLRenderingContext[] = []
    const origine = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      const ctx = (origine as (...a: unknown[]) => unknown).apply(this, args)
      if (ctx && String(args[0]).startsWith('webgl') && !contextes.includes(ctx as WebGLRenderingContext)) contextes.push(ctx as WebGLRenderingContext)
      return ctx
    } as typeof origine
    // La scène suit la taille de sa toile : le navigateur le lui refuse, une fois la carte graphique prise.
    const Vrai = window.ResizeObserver
    window.ResizeObserver = class extends Vrai {
      observe(cible: Element, options?: ResizeObserverOptions) {
        if (cible instanceof HTMLCanvasElement) throw new Error('refusé')
        super.observe(cible, options)
      }
    }
    Object.assign(window, { contextesPerdus: () => contextes.map((c) => c.isContextLost()) })
  })
  await page.goto('/#circuit=LGGGGLGGGG&nom=Essai')
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.getByText('ne sait pas afficher la 3D')).toBeVisible({ timeout: 30_000 })
  const perdus = () => page.evaluate(() => (window as unknown as { contextesPerdus: () => boolean[] }).contextesPerdus())
  // Celui de l'essai, et celui de la scène.
  await expect.poll(async () => (await perdus()).length).toBeGreaterThanOrEqual(2)
  await expect.poll(async () => (await perdus()).every(Boolean)).toBe(true)
})
