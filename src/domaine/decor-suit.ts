/**
 * Les décors posés à la main suivent leur circuit. Un même tracé tourné ou retourné (commencé ailleurs,
 * parcouru dans l'autre sens, en miroir) s'écrit avec d'autres lettres : on les retrouve et on les replace.
 * Un circuit retouché dans l'atelier les emporte ; l'ancien garde les siens.
 */
import { avancer, avancerPartiel, tracer, type Catalogue, type Circuit } from './circuit'
import { capBete, rangerDecors, rangsPossibles, type DecorPose } from './decor-pose'
import { decoder, encoder } from './partage'
import { MIROIR, RETOUR } from './solveur'
import { TOLERANCE_DEFAUT } from './validation'

type Gardes = Record<string, DecorPose[]>

/**
 * Comment passer d'une écriture à l'autre : le rail `i` de la seconde est le rail `i + decalage` de la première,
 * lue en miroir et, ou, à l'envers.
 */
interface Symetrie {
  miroir: boolean
  retour: boolean
  decalage: number
}

const AUCUN: DecorPose[] = []

const traduire = (s: string, table: Record<string, string>) => [...s].map((x) => table[x] ?? x).join('')

/** `ailleurs` : dit si l'on peut commencer à un autre rail, ce qui demande une voie qui revient à son départ. */
function symetrie(de: string, vers: string, ailleurs: () => boolean): Symetrie | null {
  if (de.length !== vers.length) return null
  for (const miroir of [false, true]) {
    for (const retour of [false, true]) {
      let s = miroir ? traduire(de, MIROIR) : de
      if (retour) s = traduire([...s].reverse().join(''), RETOUR)
      const decalage = (s + s).indexOf(vers)
      if (decalage === 0 || (decalage > 0 && decalage < s.length && ailleurs())) return { miroir, retour, decalage }
    }
  }
  return null
}

function revient(code: string, cat: Catalogue): boolean {
  const elements = decoder(code)
  if (!elements) return false
  const { distance, angle } = tracer({ id: '', nom: '', elements }, cat).ecart
  return distance <= TOLERANCE_DEFAUT.distance && angle <= TOLERANCE_DEFAUT.angle
}

const memeTrace = (de: string, vers: string, cat: Catalogue) => symetrie(de, vers, () => revient(de, cat))

/** Les mêmes décors, dans le repère du circuit `vers`. */
function replacer(liste: readonly DecorPose[], vers: Circuit, s: Symetrie, cat: Catalogue): DecorPose[] {
  const n = vers.elements.length
  const rang = (i: number) => ((s.retour ? n - 1 - i : i) - s.decalage + n) % n
  // Le premier rail de l'ancienne écriture, retrouvé dans la nouvelle : son départ donne le repère.
  const premier = rang(0)
  const debut = tracer(vers, cat).poses[premier]!
  const fin = s.retour ? avancer(debut, vers.elements[premier]!, cat) : debut
  const cap = ((fin.cap + (s.retour ? 180 : 0)) * Math.PI) / 180
  return liste.map((d) => {
    if (d.rang !== undefined) return { ...d, rang: rang(d.rang) }
    const y = s.miroir ? -d.y : d.y
    // Une bête qu'on a tournée regarde un bout du circuit : son regard tourne et se retourne avec lui.
    let tour = d.tour
    if (tour) {
      const regard = capBete(d.variante) + 45 * tour
      const la = (s.miroir ? -regard : regard) + (cap * 180) / Math.PI
      tour = ((Math.round((la - capBete(d.variante)) / 45) % 8) + 8) % 8
    }
    const reste = { ...d }
    delete reste.tour
    return { ...reste, ...(tour ? { tour } : {}), x: Math.round(fin.x + d.x * Math.cos(cap) - y * Math.sin(cap)), y: Math.round(fin.y + d.x * Math.sin(cap) + y * Math.cos(cap)) }
  })
}

/**
 * Les décors de ce circuit, et les lettres sous lesquelles ils sont gardés : les siennes, sinon celles du même
 * tracé écrit autrement (le dernier décoré d'abord). Sans rien, une liste vide, toujours la même.
 */
export function decorsDu(tous: Gardes, c: Circuit, cat: Catalogue): { liste: DecorPose[]; cle: string | null } {
  const code = encoder(c)
  const exact = tous[code]
  if (exact) return { liste: exact, cle: code }
  for (const [cle, liste] of Object.entries(tous).reverse()) {
    const s = memeTrace(cle, code, cat)
    if (s) return { liste: replacer(liste, c, s, cat), cle }
  }
  return { liste: AUCUN, cle: null }
}

/**
 * Range les décors de ce circuit. Ceux qui venaient du même tracé écrit autrement changent de lettres au lieu
 * d'être doublés ; une liste vide oublie toutes les écritures, pour que rien ne revienne.
 */
export function ecrireDecors(tous: Gardes, code: string, liste: DecorPose[], cat: Catalogue): Gardes {
  const elements = decoder(code)
  const { cle } = elements ? decorsDu(tous, { id: '', nom: '', elements }, cat) : { cle: null }
  const oublie = (autre: string) => (liste.length === 0 ? memeTrace(autre, code, cat) !== null : autre === cle)
  return rangerDecors(Object.fromEntries(Object.entries(tous).filter(([autre]) => !oublie(autre))), code, liste)
}

/**
 * Les décors d'un circuit retouché. La voie garde son départ : la gare, les arbres et les bêtes restent où ils
 * sont (ils s'écartent des rails au dessin). Un tunnel ou un passage va sur la droite libre la plus proche de
 * l'ancienne ; sans droite pour lui, il ne suit pas.
 */
export function suivreRetouche(liste: readonly DecorPose[], ancien: Circuit, neuf: Circuit, cat: Catalogue, largeur: number): DecorPose[] {
  const milieu = (c: Circuit, i: number) => avancerPartiel(tracer(c, cat).poses[i]!, c.elements[i]!, cat, 0.5)
  return liste.reduce<DecorPose[]>((garde, d) => {
    if (d.genre !== 'tunnel' && d.genre !== 'passage') return [...garde, d]
    if (d.rang === undefined || !ancien.elements[d.rang]) return garde
    const ou = milieu(ancien, d.rang)
    const loin = (i: number) => Math.hypot(milieu(neuf, i).x - ou.x, milieu(neuf, i).y - ou.y)
    const rang = rangsPossibles(d.genre, neuf, cat, largeur, garde).sort((a, b) => loin(a) - loin(b))[0]
    return rang === undefined ? garde : [...garde, { ...d, rang }]
  }, [])
}

/** Les tunnels et passages gardés qui n'ont trouvé aucune droite, nommés ; `null` si tous ont la leur. */
export function direSansPlace(gardes: readonly DecorPose[], places: readonly { genre: string }[]): { quoi: string; plusieurs: boolean; genre: 'tunnel' | 'passage' } | null {
  const manquent = (['tunnel', 'passage'] as const).flatMap((genre) => {
    const n = gardes.filter((d) => d.genre === genre).length - places.filter((d) => d.genre === genre).length
    return n > 0 ? [{ genre, n }] : []
  })
  if (manquent.length === 0) return null
  const quoi = manquent.map(({ genre, n }) => (genre === 'tunnel' ? (n > 1 ? `${n} tunnels` : 'le tunnel') : n > 1 ? `${n} passages à niveau` : 'le passage à niveau')).join(' et ')
  return { quoi, plusieurs: manquent.length > 1 || manquent[0]!.n > 1, genre: manquent[0]!.genre }
}
