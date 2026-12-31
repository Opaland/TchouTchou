import { avancerPartiel, echantillonner, emprise, longueurElement, tracer, type Catalogue, type Circuit, type Point, type Pose } from './circuit'
import { creerAlea } from './alea'
import { DEMI_RIVIERE, DEPASSEMENT_ROUTE } from './pieces'

/** Ce qu'on pose autour de la voie pour que l'enfant ait une histoire à se raconter. */
export type GenreDecor = 'animal' | 'passage' | 'tunnel' | 'gare' | 'moulin' | 'ferme' | 'etang' | 'maison' | 'arbre' | 'fleurs'

export interface Decor {
  genre: GenreDecor
  x: number
  y: number
  /** Orientation en degrés, comme le cap d'une pose. */
  cap: number
  /** Rayon de la place occupée au sol. */
  rayon: number
  /** Numéro de variante : couleur de maison, taille d'arbre. */
  variante: number
}

/** Jusqu'où le paysage se pose autour du circuit, en millimètres. */
export const BORD_DECOR = 230

/** Combien de chaque chose, au plus, et la place de chacune : le téléphone doit rester fluide. */
const VOULUS: [GenreDecor, number, number][] = [
  ['ferme', 1, 78],
  ['etang', 1, 62],
  ['moulin', 1, 42],
  ['maison', 4, 36],
  ['arbre', 16, 24],
  ['fleurs', 12, 13],
]

/** Les coins qui répondent au doigt, et vers où ils se tournent : de face ou de trois quarts pour qui ouvre la vue. */
const VIVANTS: ReadonlySet<GenreDecor> = new Set(['moulin', 'ferme', 'etang'])
const CAPS_VIVANTS = [180, 135, 225]
/** À l'ouverture on regarde d'en haut, de biais : la profondeur est écrasée d'autant sur l'image. */
const PROFONDEUR_VUE = 0.64
/** Écart voulu à l'image entre deux coins vivants, ou avec la gare, en millimètres. */
const ECART_A_L_IMAGE = 150

/** Distance gardée entre le bord d'un objet et l'axe de la voie, en plus de la demi-largeur du rail. */
const MARGE = 6

/**
 * La voie qui s'écarte d'un aiguillage : elle est dessinée et elle est dans la caisse, mais le train ne la prend
 * pas encore. C'est le début d'une grande courbe, du côté annoncé par la pièce ; rien ne se pose dessus.
 */
export function branches(c: Circuit, cat: Catalogue): Point[] {
  const { poses } = tracer(c, cat)
  return c.elements.flatMap((el, i) => {
    const habit = cat.get(el.piece)?.habit
    if (habit !== 'aiguillage-gauche' && habit !== 'aiguillage-droit') return []
    const courbe = { piece: 'courbe-grande', sens: habit === 'aiguillage-gauche' ? (1 as const) : (-1 as const) }
    const pas = Math.max(1, Math.ceil(longueurElement(courbe, cat) / 12))
    return Array.from({ length: pas + 1 }, (_, k) => ({ ...avancerPartiel(poses[i]!, courbe, cat, k / pas), element: i, t: k / pas }))
  })
}

/** La voie que le train prend, et celle qui s'en écarte : le paysage ne se pose sur aucune des deux. */
function toutesLesVoies(c: Circuit, cat: Catalogue): Point[] {
  return [...echantillonner(c, cat, 12), ...branches(c, cat)]
}

/** Les droites nues posées au sol : un tunnel ou une gare ne vont pas sur un passage à niveau. */
export function droitesAuSol(c: Circuit, cat: Catalogue, poses: Pose[]) {
  // Assez longues pour porter un tunnel sans qu'il déborde : au moins la droite courte (ou 14 cm si elle est plus longue).
  const assez = Math.min(140, cat.get('droite-courte')?.longueur ?? 140)
  return c.elements
    .map((el, i) => ({ el, i, piece: cat.get(el.piece) }))
    .filter(({ piece, i }) => piece?.genre === 'droite' && !piece.habit && (piece.longueur ?? 0) >= assez && (poses[i]?.z ?? 0) <= 1)
}

/** À moins de cela d'une voie en hauteur, un tunnel ne se pose pas. En millimètres. */
export const PRES_DU_PONT = 160

function tunnelsSur(c: Circuit, cat: Catalogue, poses: Pose[], voie: Point[], auPlus: number, sauf?: ReadonlySet<number>): Pose[] {
  const n = c.elements.length
  const pris: Pose[] = []
  // La voie rangée par cases : chaque droite n'est comparée qu'aux points d'à côté, pas à tout un grand circuit (issue 865).
  const cases = new Map<number, Point[]>()
  const numero = (x: number, y: number) => (Math.floor(x / PRES_DU_PONT) + 32768) * 65536 + Math.floor(y / PRES_DU_PONT) + 32768
  for (const p of voie) {
    const k = numero(p.x, p.y)
    const la = cases.get(k)
    if (la) la.push(p)
    else cases.set(k, [p])
  }
  for (const { el, i } of droitesAuSol(c, cat, poses)) {
    if (pris.length >= auPlus) break
    if (sauf?.has(i)) continue
    const m = avancerPartiel(poses[i]!, el, cat, 0.5)
    const voisins = new Set([i, (i + 1) % n, (i + n - 1) % n])
    const degage = (p: Point) => voisins.has(p.element) || Math.hypot(p.x - m.x, p.y - m.y) >= 105
    const loinDuPont = (p: Point) => p.z <= 1 || Math.hypot(p.x - m.x, p.y - m.y) > PRES_DU_PONT
    const autour = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => cases.get(numero(m.x + a * PRES_DU_PONT, m.y + b * PRES_DU_PONT)) ?? []))
    // Un par droite, et « dégagée » les tient à plus d'une longueur de tunnel les uns des autres.
    if (autour.every((points) => points.every((p) => degage(p) && loinDuPont(p)))) pris.push(m)
  }
  return pris
}

/** Où poser les tunnels, `auPlus` d'entre eux : chacun au milieu d'une droite nue, au sol, dégagée et loin du pont. */
export function ouPoserLesTunnels(c: Circuit, cat: Catalogue, auPlus: number, sauf?: ReadonlySet<number>): Pose[] {
  const voie = toutesLesVoies(c, cat)
  return voie.length === 0 ? [] : tunnelsSur(c, cat, tracer(c, cat).poses, voie, auPlus, sauf)
}

export function ouPoserLeTunnel(c: Circuit, cat: Catalogue): Pose | null {
  return ouPoserLesTunnels(c, cat, 1)[0] ?? null
}

/** Les droites déjà prises par un tunnel ou un passage à niveau posé à la main. */
export function droitesPrises(c: Circuit, cat: Catalogue, poses: Pose[], aLaMain: readonly Decor[]): Set<number> {
  return new Set(droitesAuSol(c, cat, poses).filter(({ el, i }) => {
    const m = avancerPartiel(poses[i]!, el, cat, 0.5)
    return aLaMain.some((d) => (d.genre === 'tunnel' || d.genre === 'passage') && Math.hypot(d.x - m.x, d.y - m.y) < 100)
  }).map(({ i }) => i))
}

/** `poses` : ce que la famille a posé elle-même. Il reste où elle l'a mis, et le paysage automatique s'arrange autour. */
export function placerDecor(c: Circuit, cat: Catalogue, largeur: number, tunnels = 1, aLaMain: readonly Decor[] = []): Decor[] {
  const voie = toutesLesVoies(c, cat)
  if (voie.length === 0) return []
  const { poses } = tracer(c, cat)
  const e = emprise(c, cat, largeur)
  const decor: Decor[] = [...aLaMain]
  const couloir = largeur / 2 + MARGE
  const loinDeLaVoie = (x: number, y: number, rayon: number) => voie.every((p) => Math.hypot(p.x - x, p.y - y) >= rayon + couloir)
  /** Les passages à niveau : leur route traverse la voie et déborde de la pièce, le pays la laisse libre. */
  // Un peu d'air au bout de la rue : un sapin planté au ras la cacherait, vu de trois quarts.
  const route = (m: { x: number; y: number; cap: number }, demi: number) => ({ m, long: demi, travers: demi + DEPASSEMENT_ROUTE + 40 })
  const routes = [
    ...c.elements.flatMap((el, i) => {
      const type = cat.get(el.piece)
      const demi = (type?.longueur ?? 0) / 2
      // La plaque et les Y sont plus larges que la voie : rien ne se pose dessus.
      const large = type?.habit === 'plaque' ? demi : type?.habit === 'y-un' || type?.habit === 'y-deux' ? largeur : null
      if (large !== null) return [{ m: avancerPartiel(poses[i]!, el, cat, 0.5), long: demi, travers: large }]
      // L'eau passe sous le petit pont : ni arbre ni maison dedans.
      if (type?.habit === 'pont-arcs' && (poses[i]?.z ?? 0) <= 1) return [{ m: avancerPartiel(poses[i]!, el, cat, 0.5), long: demi, travers: DEMI_RIVIERE }]
      return type?.habit === 'passage' ? [route(avancerPartiel(poses[i]!, el, cat, 0.5), demi)] : []
    }),
    ...aLaMain.filter((d) => d.genre === 'passage').map((d) => route(d, 50)),
  ]
  const horsDesRoutes = (x: number, y: number, rayon: number) =>
    routes.every(({ m, long, travers }) => {
      const cap = (m.cap * Math.PI) / 180
      const dx = (x - m.x) * Math.cos(cap) + (y - m.y) * Math.sin(cap)
      const dy = -(x - m.x) * Math.sin(cap) + (y - m.y) * Math.cos(cap)
      return Math.hypot(Math.max(0, Math.abs(dx) - long), Math.max(0, Math.abs(dy) - travers)) >= rayon
    })
  const loinDesAutres = (x: number, y: number, rayon: number) => decor.every((d) => Math.hypot(d.x - x, d.y - y) >= d.rayon + rayon)

  // Le tunnel de verdure et la gare tiennent à la voie : on leur cherche une droite au sol.
  const droites = droitesAuSol(c, cat, poses)
  // Les tunnels posés à la main sont ceux de la caisse : le paysage n'en ajoute que s'il en reste.
  const restent = tunnels - aLaMain.filter((d) => d.genre === 'tunnel').length
  const dejaSur = droitesPrises(c, cat, poses, aLaMain)
  for (const t of tunnelsSur(c, cat, poses, voie, restent, dejaSur)) decor.push({ genre: 'tunnel', x: t.x, y: t.y, cap: t.cap, rayon: 100, variante: 0 })
  // Sans droite libre (un rond, un huit serré), la gare longe une courbe : le train a toujours où s'arrêter.
  const courbes = c.elements
    .map((el, i) => ({ el, i, piece: cat.get(el.piece) }))
    .filter(({ piece, i }) => piece?.genre === 'courbe' && (poses[i]?.z ?? 0) <= 1)
  // Parmi les places libres, celle dont le quai regarde le spectateur : la vue en relief s'ouvre du côté des y
  // négatifs, donc la gare se met derrière la voie (vers les y positifs), quai et voyageurs vers nous.
  // Le long d'une courbe, la voie tourne autour de la gare : elle recule de la flèche de la courbe, pour que
  // les coins de son quai droit restent hors du rail.
  const FLECHE = 12
  for (const groupe of decor.some((d) => d.genre === 'gare') ? [] : [droites, courbes]) {
    const recul = couloir + 62 + (groupe === courbes ? FLECHE : 0)
    let meilleure: { d: Decor; face: number } | null = null
    for (const { el, i } of groupe) {
      const m = avancerPartiel(poses[i]!, el, cat, 0.5)
      for (const cote of [1, -1]) {
        const cap = (m.cap * Math.PI) / 180
        const x = m.x - Math.sin(cap) * cote * recul
        const y = m.y + Math.cos(cap) * cote * recul
        const face = y - m.y
        // La moins bonne place ne vaut pas le tour de toute la voie.
        if (meilleure && face <= meilleure.face + 1e-6) continue
        if (!loinDeLaVoie(x, y, 62) || !horsDesRoutes(x, y, 62) || !loinDesAutres(x, y, 62)) continue
        // La gare regarde la voie : son quai est du côté des rails.
        meilleure = { d: { genre: 'gare', x, y, cap: m.cap + (cote === 1 ? 180 : 0), rayon: 62, variante: 0 }, face }
      }
    }
    if (meilleure) {
      decor.push(meilleure.d)
      break
    }
  }

  const alea = creerAlea(20261226)
  const bord = BORD_DECOR
  /** Un arbre ou une maison juste devant un coin vivant, ou devant le quai et ses voyageurs, les cacherait à l'ouverture. */
  const cacheUnCoin = (genre: GenreDecor, x: number, y: number, rayon: number) =>
    (genre === 'arbre' || genre === 'maison') && decor.some((d) => (VIVANTS.has(d.genre) || d.genre === 'gare') && Math.abs(d.x - x) < d.rayon * 0.6 + rayon && d.y > y && d.y - y < d.rayon + 130)
  /**
   * Le feuillage d'un arbre, dont la largeur dépend de sa variante comme au dessin, est plus large que la place
   * qu'il prend au sol : au ras de la voie, il passait au-dessus du rail et bouchait la vue de la locomotive.
   */
  const surplombe = (genre: GenreDecor, x: number, y: number, variante: number) => {
    const hauteur = 62 + (variante % 46)
    // Un grand arbre recule davantage : de près, il remplissait la moitié de l'image.
    return genre === 'arbre' && !loinDeLaVoie(x, y, hauteur * (variante % 3 === 0 ? 0.36 : 0.4) + (hauteur >= 80 ? 46 : 16))
  }
  const tirer = (genre: GenreDecor, nombre: number, rayon: number, essais: number) => {
    let faits = 0
    for (let essai = 0; essai < essais && faits < nombre; essai++) {
      const x = e.minX - bord + alea() * (e.largeur + 2 * bord)
      const y = e.minY - bord + alea() * (e.profondeur + 2 * bord)
      const variante = Math.floor(alea() * 1000)
      const cap = Math.floor(alea() * 8) * 45
      if (!loinDeLaVoie(x, y, rayon) || !horsDesRoutes(x, y, rayon) || !loinDesAutres(x, y, rayon) || cacheUnCoin(genre, x, y, rayon) || surplombe(genre, x, y, variante)) continue
      decor.push({ genre, x, y, cap, rayon, variante })
      faits++
    }
  }
  // Pas de droite libre pour la gare : elle se pose où il reste de la place.
  if (!decor.some((d) => d.genre === 'gare')) tirer('gare', 1, 62, 200)
  // Le moulin, la ferme et l'étang répondent au doigt : parmi les places tirées, la plus proche du circuit,
  // pour qu'ils soient dans l'image dès l'ouverture. En largeur d'abord : un téléphone debout coupe les côtés.
  // Et plutôt devant (y petit) : le fond de l'image passe sous les boutons.
  const milieu = { x: e.minX + e.largeur / 2, y: e.minY + e.profondeur / 2 }
  /** Pose un coin vivant à la meilleure place tirée, et dit combien elle est mauvaise (0 : parfaite). */
  const tirerPres = (genre: GenreDecor, rayon: number, essais: number): number => {
    let mieux: { d: Decor; loin: number } | null = null
    for (let essai = 0; essai < essais; essai++) {
      const x = e.minX - bord + alea() * (e.largeur + 2 * bord)
      const y = e.minY - bord + alea() * (e.profondeur + 2 * bord)
      const variante = Math.floor(alea() * 1000)
      const cap = CAPS_VIVANTS[Math.floor(alea() * CAPS_VIVANTS.length)]!
      const dx = Math.abs(x - milieu.x)
      // Vus de l'ouverture, ils ne doivent ni se cacher l'un l'autre, ni se disputer un appui.
      const serre = decor.reduce((n, d) => (VIVANTS.has(d.genre) || d.genre === 'gare' ? Math.max(n, ECART_A_L_IMAGE - Math.hypot(d.x - x, (d.y - y) * PROFONDEUR_VUE)) : n), 0)
      const loin = 1.5 * serre + 10 * Math.max(0, dx - e.largeur / 2) + 10 * Math.max(0, milieu.y - y - e.profondeur / 2, y - milieu.y - e.profondeur / 2 - 60) + 0.3 * dx + 0.4 * Math.max(0, y - milieu.y)
      if ((mieux && loin >= mieux.loin) || !loinDeLaVoie(x, y, rayon) || !horsDesRoutes(x, y, rayon) || !loinDesAutres(x, y, rayon)) continue
      mieux = { d: { genre, x, y, cap, rayon, variante }, loin }
    }
    if (mieux) decor.push(mieux.d)
    return mieux?.loin ?? Infinity
  }
  // Sur un petit circuit, le premier posé prend la place du suivant : on essaie dans tous les ordres et on garde
  // celui dont le coin le plus mal placé l'est le moins.
  const vivants = VOULUS.filter(([genre]) => VIVANTS.has(genre))
  const ordres = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((o) => o.map((i) => vivants[i]!))
  const avant = decor.length
  let meilleurs: { poses: Decor[]; pire: number } | null = null
  for (const ordre of ordres) {
    const pire = Math.max(...ordre.map(([genre, , rayon]) => tirerPres(genre, rayon, 600)))
    const poses = decor.splice(avant)
    if (!meilleurs || poses.length > meilleurs.poses.length || (poses.length === meilleurs.poses.length && pire < meilleurs.pire)) meilleurs = { poses, pire }
  }
  decor.push(...meilleurs!.poses)
  for (const [genre, nombre, rayon] of VOULUS) if (!VIVANTS.has(genre)) tirer(genre, nombre, rayon, 300)
  return decor
}
