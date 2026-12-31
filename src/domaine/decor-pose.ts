import { avancerPartiel, echantillonner, emprise, tracer, type Catalogue, type Circuit, type Point } from './circuit'
import { branches, droitesAuSol, type Decor } from './decor'
import { LETTRES, MAX_PIECES } from './partage'
import { DEPASSEMENT_ROUTE } from './pieces'

/**
 * Les décors que la famille pose elle-même. Le tunnel et le passage à niveau tiennent à une droite (son rang dans
 * le circuit) : ils la suivent si les rails sont remesurés. La gare, les arbres et les animaux ont leur place au sol.
 */
export const GENRES_POSES = ['gare', 'arbre', 'animal', 'tunnel', 'passage'] as const
export type GenrePose = (typeof GENRES_POSES)[number]

export interface DecorPose {
  genre: GenrePose
  /** Millimètres, dans le repère du circuit. Nuls pour ce qui tient à une droite. */
  x: number
  y: number
  /** La droite qui porte le tunnel ou le passage à niveau. */
  rang?: number
  /** Couleur de la bête, taille de l'arbre. */
  variante: number
  /** Huitièmes de tour donnés à la bête par la famille (1 à 7). Absent : elle se présente comme posée. */
  tour?: number
}

export const MAXIMA: Record<GenrePose, number> = { gare: 1, arbre: 20, animal: 12, tunnel: 4, passage: 4 }
/**
 * Le maximum vaut pour ce qui se voit. Après de nouvelles mesures, un décor peut rester gardé sans place où le
 * dessiner : il ne compte pas, et l'on en garde donc davantage, jusqu'à ce plafond. La gare reste seule.
 */
const gardesMax = (genre: GenrePose) => (genre === 'gare' ? 1 : 2 * MAXIMA[genre])
/** Au-delà, les décors du circuit décoré il y a le plus longtemps sont oubliés. */
export const CIRCUITS_DECORES_MAX = 200

/** La place que chacun prend au sol, en millimètres. Un arbre garde celle de son feuillage, pour ne pas couvrir le rail. */
const RAYONS: Record<GenrePose, number> = { gare: 62, arbre: 48, animal: 40, tunnel: 100, passage: 50 + DEPASSEMENT_ROUTE }
const MARGE = 6
/** Comme pour le paysage automatique : le quai d'une gare le long d'une courbe recule de la flèche de celle-ci. */
const FLECHE = 12
/** Jusqu'où l'on pose autour du circuit. */
export const BORD_POSE = 150

type Ou = { x: number; y: number }

const aPiece = (g: GenrePose): g is 'tunnel' | 'passage' => g === 'tunnel' || g === 'passage'

const estAiguillage = (piece: string, cat: Catalogue) => cat.get(piece)?.habit?.startsWith('aiguillage') === true

/**
 * Un aiguillage passe-t-il sous ce tunnel ou ce passage, par sa voie droite ou par celle qui s'écarte ? Cela
 * arrive quand un échange en met un là où le décor avait été posé.
 */
function surAiguillage(genre: 'tunnel' | 'passage', m: { x: number; y: number; cap: number }, c: Circuit, cat: Catalogue, largeur: number, rails: readonly Point[]): boolean {
  const cap = (m.cap * Math.PI) / 180
  // Le toit du tunnel et la route du passage, de part et d'autre du milieu.
  const long = genre === 'tunnel' ? 55 : 50
  const travers = genre === 'tunnel' ? largeur + 28 : 50 + DEPASSEMENT_ROUTE + largeur / 2
  return rails.some(
    (p) =>
      estAiguillage(c.elements[p.element % c.elements.length]!.piece, cat) &&
      Math.abs((p.x - m.x) * Math.cos(cap) + (p.y - m.y) * Math.sin(cap)) < long &&
      Math.abs(-(p.x - m.x) * Math.sin(cap) + (p.y - m.y) * Math.cos(cap)) < travers,
  )
}

/**
 * Les droites qui peuvent encore porter ce décor : au sol, et sans autre voie dans son emprise. `vu` : le circuit
 * dessiné, quand des rails de `c` y ont été échangés ; on n'offre pas une place partie sous un aiguillage.
 */
export function rangsPossibles(genre: 'tunnel' | 'passage', c: Circuit, cat: Catalogue, largeur: number, deja: readonly DecorPose[], vu: Circuit = c): number[] {
  const voie = [...echantillonner(c, cat, 12), ...branches(c, cat)]
  if (voie.length === 0) return []
  const { poses } = tracer(c, cat)
  const dessinees = vu === c ? voie : [...echantillonner(vu, cat, 12), ...branches(vu, cat)]
  const pris = new Set(deja.flatMap((d) => (d.rang === undefined ? [] : [d.rang])))
  const n = c.elements.length
  return droitesAuSol(c, cat, poses)
    .filter(({ el, i }) => {
      if (pris.has(i)) return false
      const m = avancerPartiel(poses[i]!, el, cat, 0.5)
      const voisins = new Set([i, (i + 1) % n, (i + n - 1) % n])
      const cap = (m.cap * Math.PI) / 180
      // La même règle qu'au dessin : ce qu'on accepte de poser n'est pas délogé aussitôt.
      if (surAiguillage(genre, m, vu, cat, largeur, dessinees)) return false
      return voie.every((p) => {
        if (voisins.has(p.element)) return true
        if (genre === 'tunnel') return Math.hypot(p.x - m.x, p.y - m.y) >= (p.z <= 1 ? 105 : 160)
        // La route part en travers : aucun autre rail ne doit la couper.
        const long = (p.x - m.x) * Math.cos(cap) + (p.y - m.y) * Math.sin(cap)
        const travers = -(p.x - m.x) * Math.sin(cap) + (p.y - m.y) * Math.cos(cap)
        return Math.abs(long) > 50 + largeur / 2 || Math.abs(travers) > 50 + DEPASSEMENT_ROUTE + largeur / 2
      })
    })
    .map(({ i }) => i)
}

/** Les bêtes se tournent vers qui ouvre la vue, de face ou de trois quarts : leur cap avant tout tour. */
export const capBete = (variante: number) => [-90, -45, -135][variante % 3]!

/** Ce décor, à sa place sur le plan et tourné comme il faut ; `null` si sa droite n'existe plus. */
function situerUn(d: DecorPose, c: Circuit, cat: Catalogue): Decor | null {
  if (!aPiece(d.genre)) return null
  const el = c.elements[d.rang ?? -1]
  if (!el || cat.get(el.piece)?.genre !== 'droite') return null
  const m = avancerPartiel(tracer(c, cat).poses[d.rang!]!, el, cat, 0.5)
  // Un fichier retouché à la main peut le dire en haut d'un pont : il n'y est pas dessiné.
  if (m.z > 1) return null
  return { genre: d.genre, x: m.x, y: m.y, cap: m.cap, rayon: RAYONS[d.genre], variante: d.variante }
}

/** Les passages à niveau couvrent une route : rien ne s'y pose. */
function surUneRoute(x: number, y: number, rayon: number, situes: readonly Decor[]): boolean {
  return situes.some((m) => {
    if (m.genre !== 'passage') return false
    const cap = (m.cap * Math.PI) / 180
    const dx = (x - m.x) * Math.cos(cap) + (y - m.y) * Math.sin(cap)
    const dy = -(x - m.x) * Math.sin(cap) + (y - m.y) * Math.cos(cap)
    return Math.hypot(Math.max(0, Math.abs(dx) - 50), Math.max(0, Math.abs(dy) - 50 - DEPASSEMENT_ROUTE)) < rayon
  })
}

interface Sol {
  libre: (x: number, y: number, rayon: number) => boolean
  borner: (ou: Ou) => Ou
  /** Où l'on a le droit de poser : la voie et ce qui l'entoure. */
  zone: { minX: number; maxX: number; minY: number; maxY: number }
}

function sol(c: Circuit, cat: Catalogue, largeur: number, situes: readonly Decor[], voie: Point[]): Sol {
  const e = emprise(c, cat, largeur)
  const borne = (v: number, min: number, max: number) => Math.max(min - BORD_POSE, Math.min(max + BORD_POSE, v))
  return {
    zone: { minX: e.minX - BORD_POSE, maxX: e.maxX + BORD_POSE, minY: e.minY - BORD_POSE, maxY: e.maxY + BORD_POSE },
    borner: (ou) => ({ x: borne(ou.x, e.minX, e.maxX), y: borne(ou.y, e.minY, e.maxY) }),
    libre: (x, y, rayon) =>
      voie.every((p) => Math.hypot(p.x - x, p.y - y) >= rayon + largeur / 2 + MARGE) &&
      !surUneRoute(x, y, rayon, situes) &&
      // Deux choses posées peuvent se frôler, pas se fondre l'une dans l'autre.
      situes.every((d) => d.genre === 'passage' || Math.hypot(d.x - x, d.y - y) >= (d.genre === 'tunnel' ? 70 : d.rayon) + rayon),
  }
}

/** La place libre la plus proche de l'endroit touché : en cercles de plus en plus larges. */
function pres(ou: Ou, rayon: number, s: Sol): Ou | null {
  const depart = s.borner(ou)
  if (s.libre(depart.x, depart.y, rayon)) return depart
  for (let r = 10; r <= 600; r += 10) {
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12
      const p = { x: depart.x + r * Math.cos(a), y: depart.y + r * Math.sin(a) }
      const b = s.borner(p)
      if (b.x === p.x && b.y === p.y && s.libre(p.x, p.y, rayon)) return p
    }
  }
  return null
}

/** Rien autour du doigt : la place libre la plus proche de tout le tapis. On ne dit « Il n'y a plus de place » que quand c'est vrai. */
function partout(ou: Ou, rayon: number, s: Sol): Ou | null {
  const { minX, maxX, minY, maxY } = s.zone
  let mieux: Ou | null = null
  for (let x = minX; x <= maxX; x += 20) {
    for (let y = minY; y <= maxY; y += 20) {
      const p = { x: Math.round(x), y: Math.round(y) }
      if (mieux && Math.hypot(p.x - ou.x, p.y - ou.y) >= Math.hypot(mieux.x - ou.x, mieux.y - ou.y)) continue
      if (s.libre(p.x, p.y, rayon)) mieux = p
    }
  }
  return mieux
}

/** La gare borde la voie, quai vers les rails : la place libre la plus proche de l'endroit touché. */
function gare(ou: Ou, c: Circuit, cat: Catalogue, largeur: number, s: Sol, voie: Point[]): Decor | null {
  const n = c.elements.length
  let mieux: { d: Decor; loin: number } | null = null
  for (const p of voie) {
    const type = cat.get(c.elements[p.element % n]!.piece)
    if (p.z > 1 || type?.habit) continue
    const recul = largeur / 2 + MARGE + RAYONS.gare + (type?.genre === 'courbe' ? FLECHE : 0)
    const cap = (p.cap * Math.PI) / 180
    for (const cote of [1, -1]) {
      const x = p.x - Math.sin(cap) * cote * recul
      const y = p.y + Math.cos(cap) * cote * recul
      const loin = Math.hypot(x - ou.x, y - ou.y)
      if ((mieux && loin >= mieux.loin) || !s.libre(x, y, RAYONS.gare)) continue
      mieux = { d: { genre: 'gare', x, y, cap: p.cap + (cote === 1 ? 180 : 0), rayon: RAYONS.gare, variante: 0 }, loin }
    }
  }
  return mieux?.d ?? null
}

/** Le rail du circuit que couvre le décor, pris un peu avant son milieu : là où commence la route d'un passage. */
function porteur(d: Decor, voie: readonly Point[], n: number): number {
  const cap = (d.cap * Math.PI) / 180
  const x = d.x - 50 * Math.cos(cap)
  const y = d.y - 50 * Math.sin(cap)
  const loin = (p: Point) => Math.hypot(p.x - x, p.y - y) + (p.z > 1 ? 1000 : 0)
  return voie.reduce((a, b) => (loin(b) < loin(a) ? b : a)).element % n
}

/**
 * Les décors posés, prêts à dessiner, dans l'ordre où la famille les a posés (tunnels et passages d'abord : les
 * autres s'en écartent). Après de nouvelles mesures, ce qui tomberait sur la voie s'en écarte.
 *
 * `origine` : le circuit sous lequel les décors sont gardés, quand `c` en est la version aux rails échangés. Les
 * rangs des tunnels et des passages sont les siens : un échange ajoute ou enlève des rails, l'endroit ne bouge pas.
 */
export function situer(deja: readonly DecorPose[], c: Circuit, cat: Catalogue, largeur: number, origine: Circuit = c): Decor[] {
  return situerAvec(deja, c, cat, largeur, origine).map((s) => s.decor)
}

export interface Situe {
  pose: DecorPose
  decor: Decor
  /** Pour un tunnel ou un passage : le rail de `c` qu'il couvre (ce n'est pas `pose.rang` après un échange). */
  rang?: number
}

/** Comme `situer`, avec pour chacun ce qui a été gardé. */
export function situerAvec(deja: readonly DecorPose[], c: Circuit, cat: Catalogue, largeur: number, origine: Circuit = c): Situe[] {
  if (deja.length === 0) return []
  const voie = echantillonner(c, cat, 12)
  if (voie.length === 0) return []
  const places: Situe[] = []
  const rails = [...voie, ...branches(c, cat)]
  const genee = (d: DecorPose) => {
    const la = situerUn(d, origine, cat)
    return la !== null && surAiguillage(d.genre as 'tunnel' | 'passage', la, c, cat, largeur, rails)
  }
  const tenus = deja.filter((d) => aPiece(d.genre))
  // Ceux qu'un aiguillage déloge se placent après les autres, pour ne prendre la droite de personne.
  const deloges = new Set(tenus.filter(genee))
  /** La droite libre du circuit la plus proche de la place gardée, sans rien changer à ce qui est gardé. */
  function ailleurs(d: DecorPose, poses: readonly Situe[]): Decor | null {
    const la = situerUn(d, origine, cat)!
    const genre = d.genre as 'tunnel' | 'passage'
    const depart = tracer(c, cat).poses
    const libre = rangsPossibles(genre, c, cat, largeur, poses.map((p) => ({ ...p.pose, rang: p.rang })))
      .map((i) => avancerPartiel(depart[i]!, c.elements[i]!, cat, 0.5))
      .sort((a, b) => Math.hypot(a.x - la.x, a.y - la.y) - Math.hypot(b.x - la.x, b.y - la.y))[0]
    return libre ? { ...la, x: libre.x, y: libre.y, cap: libre.cap } : null
  }
  for (const d of [...tenus.filter((d) => !deloges.has(d)), ...deloges, ...deja.filter((d) => !aPiece(d.genre))]) {
    let decor: Decor | null = deloges.has(d) ? ailleurs(d, places) : situerUn(d, origine, cat)
    if (!aPiece(d.genre)) {
      const s = sol(c, cat, largeur, places.map((p) => p.decor), rails)
      if (d.genre === 'gare') decor = gare(d, c, cat, largeur, s, voie)
      else {
        const p = pres(d, RAYONS[d.genre], s)
        decor = p && { genre: d.genre, ...p, cap: d.genre === 'animal' ? capBete(d.variante) + 45 * (d.tour ?? 0) : 0, rayon: RAYONS[d.genre], variante: d.variante }
      }
    }
    if (decor) places.push({ pose: d, decor, ...(aPiece(d.genre) ? { rang: porteur(decor, voie, c.elements.length) } : {}) })
  }
  return places
}

/**
 * Pose un décor à l'endroit touché, ou au plus près. La gare se déplace : il n'y en a qu'une, le train s'y arrête.
 * `null` quand il n'y a plus de place, ou qu'il y en a déjà le maximum. `origine` : voir `situer`.
 */
export function poser(deja: readonly DecorPose[], genre: GenrePose, ou: Ou, c: Circuit, cat: Catalogue, largeur: number, origine: Circuit = c): DecorPose[] | null {
  const garde = genre === 'gare' ? deja.filter((d) => d.genre !== 'gare') : deja
  const combien = (l: readonly { genre: string }[]) => l.filter((d) => d.genre === genre).length
  if (combien(garde) >= gardesMax(genre)) return null
  if (combien(garde) >= MAXIMA[genre] && combien(situer(garde, c, cat, largeur, origine)) >= MAXIMA[genre]) return null
  return placer(garde, genre, ou, c, cat, largeur, origine)
}

/** Une place pour ce décor parmi les autres, sans regarder combien il y en a : en déplacer un n'en ajoute pas. */
function placer(garde: readonly DecorPose[], genre: GenrePose, ou: Ou, c: Circuit, cat: Catalogue, largeur: number, origine: Circuit): DecorPose[] | null {
  const variante = garde.length % 12
  if (aPiece(genre)) {
    const { poses } = tracer(origine, cat)
    const loin = (i: number) => {
      const m = avancerPartiel(poses[i]!, origine.elements[i]!, cat, 0.5)
      return Math.hypot(m.x - ou.x, m.y - ou.y)
    }
    const rang = rangsPossibles(genre, origine, cat, largeur, garde, c).sort((a, b) => loin(a) - loin(b))[0]
    return rang === undefined ? null : [...garde, { genre, x: 0, y: 0, rang, variante }]
  }
  const voie = echantillonner(c, cat, 12)
  if (voie.length === 0) return null
  const s = sol(c, cat, largeur, situer(garde, c, cat, largeur, origine), [...voie, ...branches(c, cat)])
  const place = genre === 'gare' ? gare(ou, c, cat, largeur, s, voie) : (pres(ou, RAYONS[genre], s) ?? partout(ou, RAYONS[genre], s))
  return place && [...garde, { genre, x: Math.round(place.x), y: Math.round(place.y), variante }]
}

/** Le décor le plus proche de l'endroit touché, à `portee` millimètres au plus. */
export function viser(deja: readonly DecorPose[], c: Circuit, cat: Catalogue, largeur: number, ou: Ou, portee: number, origine: Circuit = c): Situe | null {
  let mieux: { s: Situe; loin: number } | null = null
  for (const s of situerAvec(deja, c, cat, largeur, origine)) {
    const loin = Math.hypot(s.decor.x - ou.x, s.decor.y - ou.y)
    if (loin <= portee && (!mieux || loin < mieux.loin)) mieux = { s, loin }
  }
  return mieux?.s ?? null
}

/**
 * Enlève ce décor. Un autre de la même sorte, gardé sans place, ne prend pas la sienne : il s'en va aussi, sinon
 * le tapis resterait pareil sous le doigt et la gomme semblerait en panne.
 */
export function enlever(deja: readonly DecorPose[], quoi: DecorPose, c: Circuit, cat: Catalogue, largeur: number, origine: Circuit = c): DecorPose[] {
  const visibles = (liste: readonly DecorPose[]) => new Set(situerAvec(liste, c, cat, largeur, origine).map((s) => s.pose))
  const avant = visibles(deja)
  let reste = deja.filter((d) => d !== quoi)
  for (;;) {
    const vus = visibles(reste)
    const venus = reste.filter((d) => d.genre === quoi.genre && vus.has(d) && !avant.has(d))
    if (venus.length === 0) return reste
    reste = reste.filter((d) => !venus.includes(d))
  }
}

/** La gomme : enlève le décor le plus proche de l'endroit touché. */
export function enleverPres(deja: DecorPose[], c: Circuit, cat: Catalogue, largeur: number, ou: Ou, portee: number, origine: Circuit = c): DecorPose[] {
  const vise = viser(deja, c, cat, largeur, ou, portee, origine)
  return vise ? enlever(deja, vise.pose, c, cat, largeur, origine) : deja
}

const remplacer = (deja: readonly DecorPose[], ancien: DecorPose, neuf: DecorPose) => deja.map((d) => (d === ancien ? neuf : d))

/**
 * Déplace un décor posé vers l'endroit touché, ou au plus près, sans toucher aux autres. Il garde son rang dans la
 * liste, sa couleur et son tour. Un tunnel ou un passage va sur la droite la plus proche. `null` : pas de place.
 */
export function deplacer(deja: readonly DecorPose[], quoi: DecorPose, ou: Ou, c: Circuit, cat: Catalogue, largeur: number, origine: Circuit = c): DecorPose[] | null {
  const autres = deja.filter((d) => d !== quoi)
  const pose = placer(autres, quoi.genre, ou, c, cat, largeur, origine)
  if (!pose) return null
  const neuf = pose.at(-1)!
  return remplacer(deja, quoi, { ...quoi, x: neuf.x, y: neuf.y, ...(neuf.rang === undefined ? {} : { rang: neuf.rang }) })
}

/** Le pas d'une flèche du clavier, en millimètres. */
const PAS = 40

/**
 * Aux flèches du clavier : le décor avance du côté `vers`. Là où la place est prise (la voie, un autre décor), il
 * saute par-dessus. `null` quand il n'y a plus rien de ce côté.
 */
export function pousser(deja: readonly DecorPose[], quoi: DecorPose, vers: Ou, c: Circuit, cat: Catalogue, largeur: number, origine: Circuit = c): DecorPose[] | null {
  const lieu = (liste: readonly DecorPose[], d: DecorPose) => situerAvec(liste, c, cat, largeur, origine).find((s) => s.pose === d)?.decor
  const ici = lieu(deja, quoi)
  if (!ici) return null
  const avance = (ou: Ou) => (ou.x - ici.x) * vers.x + (ou.y - ici.y) * vers.y
  if (aPiece(quoi.genre)) {
    // La droite libre la plus proche de ce côté-là, en comptant double ce qui s'en écarte.
    const { poses } = tracer(origine, cat)
    const prochaines = rangsPossibles(quoi.genre, origine, cat, largeur, deja.filter((d) => d !== quoi), c)
      .map((rang) => ({ rang, m: avancerPartiel(poses[rang]!, origine.elements[rang]!, cat, 0.5) }))
      .filter(({ rang, m }) => rang !== quoi.rang && avance(m) > 5)
      .map(({ rang, m }) => ({ rang, cout: 2 * Math.hypot(m.x - ici.x, m.y - ici.y) - avance(m) }))
      .sort((a, b) => a.cout - b.cout)
    return prochaines[0] ? remplacer(deja, quoi, { ...quoi, rang: prochaines[0].rang }) : null
  }
  for (let k = 1; k <= 15; k++) {
    const liste = deplacer(deja, quoi, { x: ici.x + vers.x * PAS * k, y: ici.y + vers.y * PAS * k }, c, cat, largeur, origine)
    const neuf = liste?.find((d, i) => d !== deja[i])
    const la = neuf && lieu(liste!, neuf)
    // Un recalage de quelques millimètres contre le rail n'est pas avancer.
    if (la && avance(la) >= PAS / 2) return liste
  }
  return null
}

/**
 * Tourne un décor posé : la bête d'un huitième de tour, la gare de l'autre côté de la voie, quai toujours vers les
 * rails. `null` pour le reste (un arbre est pareil de tous les côtés, un tunnel suit son rail), ou faute de place.
 */
export function tourner(deja: readonly DecorPose[], quoi: DecorPose, c: Circuit, cat: Catalogue, largeur: number, origine: Circuit = c): DecorPose[] | null {
  if (quoi.genre === 'animal') {
    const { tour: avant = 0, ...reste } = quoi
    const tour = (avant + 1) % 8
    return remplacer(deja, quoi, tour ? { ...reste, tour } : reste)
  }
  if (quoi.genre !== 'gare') return null
  const situes = situerAvec(deja, c, cat, largeur, origine)
  const ici = situes.find((s) => s.pose === quoi)?.decor
  const voie = echantillonner(c, cat, 12)
  if (!ici || voie.length === 0) return null
  const loin = (p: Point) => Math.hypot(p.x - ici.x, p.y - ici.y)
  const rail = voie.reduce((a, b) => (loin(b) < loin(a) ? b : a))
  const enFace = { x: 2 * rail.x - ici.x, y: 2 * rail.y - ici.y }
  const s = sol(c, cat, largeur, situes.filter((x) => x.pose !== quoi).map((x) => x.decor), [...voie, ...branches(c, cat)])
  const la = gare(enFace, c, cat, largeur, s, voie)
  // Seulement en face : pas à l'autre bout du circuit, ni du même côté un peu plus loin.
  if (!la || Math.cos(((la.cap - ici.cap) * Math.PI) / 180) > -0.5 || Math.hypot(la.x - enFace.x, la.y - enFace.y) > 100) return null
  return remplacer(deja, quoi, { ...quoi, x: Math.round(la.x), y: Math.round(la.y) })
}

const CODE = new RegExp(`^[${Object.keys(LETTRES).join('')}]{1,${MAX_PIECES}}$`)
const nombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e6

function pose(v: unknown): DecorPose | null {
  if (typeof v !== 'object' || v === null) return null
  const { genre, x, y, rang, variante, tour } = v as Record<string, unknown>
  if (!GENRES_POSES.includes(genre as GenrePose) || !nombre(x) || !nombre(y)) return null
  const sain: DecorPose = { genre: genre as GenrePose, x, y, variante: Number.isInteger(variante) && (variante as number) >= 0 ? (variante as number) % 1000 : 0 }
  if (sain.genre === 'animal' && Number.isInteger(tour) && (tour as number) > 0 && (tour as number) < 8) sain.tour = tour as number
  if (!aPiece(sain.genre)) return sain
  return Number.isInteger(rang) && (rang as number) >= 0 && (rang as number) < MAX_PIECES ? { ...sain, rang: rang as number } : null
}

/** Relit les décors gardés sur l'appareil ou dans un fichier : rien n'en sort sans être vérifié. */
export function assainirDecors(v: unknown): Record<string, DecorPose[]> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
  const lus = Object.entries(v).flatMap(([code, liste]) => {
    if (!CODE.test(code) || !Array.isArray(liste)) return []
    const comptes = new Map<GenrePose, number>()
    const pris = new Set<number>()
    const saine = liste.flatMap((x: unknown) => {
      const d = pose(x)
      // Une droite ne porte qu'un décor.
      if (!d || (d.rang !== undefined && pris.has(d.rang))) return []
      if (d.rang !== undefined) pris.add(d.rang)
      const n = (comptes.get(d.genre) ?? 0) + 1
      comptes.set(d.genre, n)
      return n <= gardesMax(d.genre) ? [d] : []
    })
    return saine.length > 0 ? [[code, saine] as const] : []
  })
  return Object.fromEntries(lus.slice(-CIRCUITS_DECORES_MAX))
}

/** Range les décors d'un circuit (sous ses lettres) ; une liste vide l'oublie. Le dernier décoré passe en fin de liste. */
export function rangerDecors(tous: Record<string, DecorPose[]>, code: string, liste: DecorPose[]): Record<string, DecorPose[]> {
  const autres = Object.entries(tous).filter(([c]) => c !== code)
  return Object.fromEntries([...autres, ...(liste.length > 0 ? [[code, liste] as const] : [])].slice(-CIRCUITS_DECORES_MAX))
}
