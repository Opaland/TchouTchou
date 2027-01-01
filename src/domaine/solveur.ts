import { creerAlea } from './alea'
import { PIECES_A_PART, piecesEmployees, totalUtile } from './couverture'
import { compter, emprise, enBiais, nombreDeRails, piliersRequis, tracer, type Catalogue, type Circuit, type Element, type Emprise } from './circuit'
import { croisement, enCircuit, NOM_CROISEMENT } from './croisement'
import { contient, pas, respecte, type Voulu } from './demande'
import { agrandir, GRANDES } from './grandes'
import { degagement, habilleur, virtuelle } from './equivalences'
import { contexte, engendrer, fouiller } from './formes'
import { cleDesGeants, geants, PROFILS, type Geant, type Profil } from './grand'
import { lettre, LETTRES, MAX_PIECES } from './partage'
import { debutDeRotation, MIROIR, RETOUR, signature, traduire } from './signature'
import { boucles, placerAutour } from './autour'
import { convient, marge } from './taille'
import { placer, type Piece } from './piece'
import { ajouterPonts } from './ponts'
import { AIGUILLAGES, garagePossible, voieDeGarage } from './garage'
import { totalVoie, type Inventaire } from './pieces'
import { MEMOIRE_MAX, RECENTES_MAX } from './sauvegarde'
import { restantes, valider, TOLERANCE_DEFAUT, type Espace, type Tolerance } from './validation'

export interface OptionsSolveur {
  graine: number
  /** Nombre de tirages au hasard : borne le temps de calcul. Jamais plus de 1 200, ni de 200 pour plus de 120 rails, quoi qu'on demande. */
  essais: number
  /** Nombre de propositions souhaitées. */
  nombre: number
  largeur: number
  tol?: Tolerance
  espace?: Espace
  /** Le plan de la pièce : seuls les circuits qui y tiennent, meubles évités, sont proposés. */
  piece?: Piece
  /** Signatures des circuits déjà montrés : ni eux ni leurs presque jumeaux ne reviennent. */
  dejaVus?: string[]
  /** Signatures des circuits écartés par la famille : jamais proposés, même quand il n'y a plus rien d'autre. */
  ecartes?: string[]
  /** Signatures des circuits déjà montés, quand on n'en veut que des jamais montés : pas proposés non plus. */
  montes?: string[]
  /** Familles des derniers lots : plus elles ont été montrées, plus elles attendent leur tour. */
  recentes?: string[]
  /** « Je veux… » : au moins tant de pièces de chaque sorte, déjà bornées à la caisse. */
  voulu?: Voulu
  /** Renonce vite à une demande : un seul tirage au lieu de huit, et peu de géants. Pour une très grosse caisse, où l'échec prend sinon quinze secondes. */
  bref?: boolean
  /** « Le plus grand possible » : les idées emploient le plus de rails qu'on sache, la plus fournie en tête. */
  grand?: boolean
  /**
   * Les géants déjà dessinés, à partager entre plusieurs recherches sur le même catalogue : ce que chacune demande
   * ne change pas leur dessin, qui coûte cher. Sans elle, chaque recherche redessine les siens.
   */
  dessines?: Map<string, GeantsDessines>
  /** « Environ 30 rails » : chaque idée en a autant, à la marge de `taille.ts` près. Ne va pas avec `grand`. */
  taille?: number
  /** Chaque idée garde un aiguillage, et la place et les rails d'une voie de garage (`garage.ts`). */
  garage?: boolean
}

/** Les géants d'une silhouette, dessinés seulement aussi loin qu'on les a lus. */
export interface GeantsDessines {
  suite: Generator<Geant>
  vus: Geant[]
}

export interface Proposition {
  circuit: Circuit
  etiquette: string
  /** Famille de forme : deux circuits d'une même famille se ressemblent. */
  famille: string
  /** Rails de voie posés, rampes comprises. */
  rails: number
  /** Rails et piliers. */
  pieces: number
  emprise: Emprise
  avecPont: boolean
  difficulte: 1 | 2 | 3
  restantes: Inventaire
  /** Vrai quand tout a été vu et que ce circuit revient. */
  dejaVue?: boolean
}

const PAS: Record<string, number> = { G: 2, g: 1, D: -2, d: -1 }

/**
 * Les virages du circuit, dans l'ordre, sans les longueurs : `a8` tourne de 180° à gauche, `s` va tout droit.
 * À plat, une rampe compte pour une droite.
 */
function virages(c: Circuit, plat: boolean): string[] {
  const jetons: Array<{ genre: string; pas: number }> = []
  for (const e of c.elements) {
    const x = lettre(e)
    const pas = PAS[x] ?? 0
    const genre = pas > 0 ? 'a' : pas < 0 ? 'b' : plat ? 's' : x === 'M' ? 'm' : x === 'N' ? 'n' : 's'
    const dernier = jetons[jetons.length - 1]
    if (dernier && dernier.genre === genre && genre !== 'm' && genre !== 'n') dernier.pas += Math.abs(pas)
    else jetons.push({ genre, pas: Math.abs(pas) })
  }
  const premier = jetons[0]
  const dernier = jetons[jetons.length - 1]
  if (jetons.length > 1 && premier && dernier && premier.genre === dernier.genre && premier.genre !== 'm' && premier.genre !== 'n') {
    premier.pas += dernier.pas
    jetons.pop()
  }
  return jetons.map((j) => (j.genre === 'a' || j.genre === 'b' ? `${j.genre}${j.pas}` : j.genre))
}

const INVERSE: Record<string, string> = { a: 'b', b: 'a', m: 'n', n: 'm', s: 's' }

/**
 * Le squelette d'une forme : la suite de ses virages, sans les longueurs. Deux
 * circuits de même squelette et de même taille sont le même dessin. Vu `aPlat`,
 * les rampes sont des droites : un circuit et sa copie avec une bosse ont le même.
 */
export function squelette(c: Circuit, aPlat = false): string {
  const v = virages(c, aPlat)
  const miroir = v.map((x) => (x[0] === 'a' ? `b${x.slice(1)}` : x[0] === 'b' ? `a${x.slice(1)}` : x))
  const retour = [...v].reverse().map((x) => `${INVERSE[x[0] ?? 's']}${x.slice(1)}`)
  const retourMiroir = retour.map((x) => (x[0] === 'a' ? `b${x.slice(1)}` : x[0] === 'b' ? `a${x.slice(1)}` : x))
  let meilleur = ''
  for (const variante of [v, miroir, retour, retourMiroir]) {
    const i = debutDeRotation(variante)
    const s = [...variante.slice(i), ...variante.slice(0, i)].join(' ')
    if (meilleur === '' || s < meilleur) meilleur = s
  }
  return meilleur
}

/** Sans place indiquée, aucun circuit ne dépasse ce côté : au-delà, il ne tient dans aucune pièce. */
const COTE_MAX = 6000
/** Le géant, demandé exprès, a droit à un mètre de plus quand il y porte plus de rails : à 6 m, une caisse de 500 en laissait près d'un sur cinq. */
const COTE_GEANT = 7000

/** Écart d'encombrement en dessous duquel deux circuits de même squelette sont jumeaux. */
export const ECART_JUMEAUX = 200

/** Les circuits tirés au hasard se ressemblent tous : jamais deux de la même sorte dans un lot. */
const PATATES = new Set(['galet', 'serpent', 'pont'])

export { MEMOIRE_MAX, RECENTES_MAX }
export { MIROIR, RETOUR, signature } from './signature'

export interface Memoire {
  dejaVus: string[]
  recentes: string[]
}

/**
 * Ce qu'il faut retenir après avoir montré un lot. Un circuit revu passe en fin
 * de liste : quand tout a été vu, ce sont les plus anciens qui reviennent d'abord.
 */
export function retenir(memoire: Memoire, lot: Proposition[]): Memoire {
  const cles = lot.map((p) => p.circuit.id)
  const montrees = new Set(cles)
  return {
    dejaVus: [...memoire.dejaVus.filter((cle) => !montrees.has(cle)), ...cles].slice(-MEMOIRE_MAX),
    recentes: [...memoire.recentes, ...lot.map((p) => p.famille)].slice(-RECENTES_MAX),
  }
}

interface Forme {
  circuit: Circuit
  /** Squelette à plat : c'est lui qui dit si deux circuits sont jumeaux. */
  squelette: string
  /** Encombrement, mesuré seulement quand on en a besoin. */
  emprise?: Emprise
}

function aUnPont(c: Circuit): boolean {
  return c.elements.some((e) => e.piece === 'rampe')
}

function changementsDeSens(c: Circuit): number {
  const sens = c.elements.filter((e) => e.piece.startsWith('courbe')).map((e) => e.sens ?? 1)
  let n = 0
  for (let i = 0; i < sens.length; i++) if (sens[i] !== sens[(i + 1) % sens.length]) n++
  return n
}

export function difficulte(c: Circuit): 1 | 2 | 3 {
  const n = c.elements.length
  if (aUnPont(c) || n > 28) return 3
  if (n > 16 || changementsDeSens(c) > 0) return 2
  return 1
}

const NOMS: Record<string, string> = {
  cercle: 'Le petit tour',
  stade: 'Le stade',
  rectangle: 'Le rectangle',
  l: 'Le L',
  u: 'Le U',
  t: 'Le T',
  croix: 'La croix',
  h: 'Le H',
  escalier: 'L’escalier',
  zigzag: 'Le zigzag',
  millepattes: 'Le mille-pattes',
  colimacon: 'Le colimaçon',
  surprise: 'La surprise',
  diamant: 'Le diamant',
  trefle: 'Le trèfle',
  fleur: 'La fleur',
  etoile: 'L’étoile',
  haricot: 'Le haricot',
  huit: 'Le huit',
  papillon: 'Le papillon',
  doublehuit: 'Le double huit',
  triplehuit: 'Le triple huit',
  chenille: 'La chenille',
  boucle: 'La boucle',
  escargot: 'L’escargot',
  pont: 'La colline',
  serpent: 'Le serpent',
  galet: 'Le galet',
  geant: 'Le géant',
  croisement: NOM_CROISEMENT,
}

interface Fiche extends Forme {
  circuit: Circuit
  famille: string
  rails: number
  avecPont: boolean
  niveau: 1 | 2 | 3
  /** Verdict de `valider`, demandé seulement au moment de retenir le circuit. */
  valide?: boolean
  dejaVue?: boolean
}

/** Une forme tirée au hasard, ou dessinée autrement, peut retomber sur une forme connue. */
function reconnaitre(famille: string, sq: string, circuit: Circuit): string {
  if (sq === 'a16') return 'cercle'
  if (sq === 'a8 s a8 s') return 'stade'
  if (sq === 'a4 s a4 s a4 s a4 s') return 'rectangle'
  if (famille === 'hasard') return changementsDeSens(circuit) > 0 ? 'serpent' : 'galet'
  return famille
}

function nommer(f: Fiche, e: Emprise): string {
  if (f.famille === 'rectangle') {
    if (Math.abs(e.largeur - e.profondeur) < 80) return 'Le carré'
    return f.rails >= 30 ? 'Le grand rectangle' : 'Le rectangle'
  }
  if (f.famille === 'huit' && Math.max(e.largeur, e.profondeur) >= 1200) return 'Le grand huit'
  if (f.famille === 'stade' && f.rails >= 30) return 'Le grand stade'
  if (f.famille === 'geant' && f.avecPont) return 'Le géant à ponts'
  return NOMS[f.famille] ?? 'La surprise'
}

/** Familles trop proches pour figurer deux fois dans un même lot. */
const GROUPES: Record<string, string> = { papillon: 'huit', doublehuit: 'huit', triplehuit: 'huit', chenille: 'huit', colimacon: 'escargot', galet: 'stade' }
const groupe = (famille: string) => GROUPES[famille] ?? famille
const FAMILLES = Object.keys(NOMS)

/**
 * Fait commencer le circuit par sa plus longue ligne droite : le plan est
 * alors dessiné d'aplomb, et son encombrement est celui qu'on mesure au sol.
 */
export function redresser(elements: Element[]): Element[] {
  const n = elements.length
  const droit = (i: number) => !elements[i % n]!.piece.startsWith('courbe')
  let debut = -1
  let record = 0
  for (let i = 0; i < n; i++) {
    if (!droit(i) || droit(i + n - 1)) continue
    let longueur = 0
    while (longueur < n && droit(i + longueur)) longueur++
    if (longueur > record) {
      record = longueur
      debut = i
    }
  }
  return debut <= 0 ? elements : [...elements.slice(debut), ...elements.slice(0, debut)]
}

/**
 * Le même circuit, commencé par le même rail d'un lot à l'autre. `redresser` prend la première des plus longues lignes
 * droites : quand deux se valent, elle dépend du tirage, et la même forme se lisait 60 × 66 cm puis 66 × 60 cm (issue 218).
 * Entre elles, on prend celle qui donne le plan le plus ramassé, puis on tranche par la suite des rails, lue dans les deux
 * sens et en miroir. Le sens de parcours reste le sien.
 */
export function poserPareil(elements: Element[], cat: Catalogue, largeur: number): Element[] {
  // Un croisement par deux Y se monte en commençant par eux : son départ est déjà choisi.
  if (elements.some((e) => e.piece.startsWith('aiguillage-y'))) return elements
  const n = elements.length
  const code = elements.map(lettre).join('')
  const droit = [...elements].map((e) => !e.piece.startsWith('courbe'))
  // Les lignes droites, [début, longueur] ; un circuit tout en courbes peut commencer partout.
  const lignes: Array<[number, number]> = []
  for (let i = 0; i < n; i++) {
    if (!droit[i] || droit[(i + n - 1) % n]) continue
    let l = 0
    while (l < n && droit[(i + l) % n]) l++
    lignes.push([i, l])
  }
  const plusLongue = Math.max(0, ...lignes.map(([, l]) => l))
  const departs = lignes.length > 0 ? lignes.filter(([, l]) => l === plusLongue) : elements.map((_, i): [number, number] => [i, 1])
  if (departs.length < 2) return elements
  const depuis = (texte: string, i: number) => texte.slice(i) + texte.slice(0, i)
  const envers = traduire([...code].reverse().join(''), RETOUR)
  const cle = ([i, l]: [number, number]) => {
    const suites = [depuis(code, i), depuis(envers, (2 * n - i - l) % n)]
    return [...suites, ...suites.map((x) => traduire(x, MIROIR))].sort()[0]!
  }
  // Le même angle droit donne le même cadre : quatre mesures au plus, même pour un géant.
  const { poses } = tracer({ id: '', nom: '', elements }, cat)
  const surfaces = new Map<number, number>()
  const surface = ([i]: [number, number]) => {
    const angle = Math.round((((poses[i]!.cap % 90) + 90) % 90) * 10) % 900
    let s = surfaces.get(angle)
    if (s === undefined) {
      const e = emprise({ id: '', nom: '', elements: [...elements.slice(i), ...elements.slice(0, i)] }, cat, largeur)
      surfaces.set(angle, (s = Math.round((e.largeur * e.profondeur) / 1000)))
    }
    return s
  }
  const petite = Math.min(...departs.map(surface))
  // À un centième près : l'arrondi du calcul ne doit pas trancher.
  const retenus = departs.filter((x) => surface(x) <= petite * 1.01)
  let choisi = retenus[0]!
  let record = cle(choisi)
  for (const depart of retenus.slice(1)) {
    const k = cle(depart)
    if (k < record) [choisi, record] = [depart, k]
  }
  return choisi[0] === 0 ? elements : [...elements.slice(choisi[0]), ...elements.slice(0, choisi[0])]
}

/** Retrouve un circuit à partir de sa signature. */
export function decoder(cle: string, nom = ''): Circuit {
  return { id: cle, nom, elements: [...cle].flatMap((x) => (LETTRES[x] ? [{ ...LETTRES[x] }] : [])) }
}

/** Les squelettes des circuits déjà montrés, gardés d'un appel au suivant : ils ne changent pas. */
const squelettesVus = new Map<string, string>()
const CACHE_MAX = 4 * MEMOIRE_MAX
/** Pour les tests : combien de squelettes sont gardés. */
export const tailleDuCache = () => squelettesVus.size
let calculs = 0
/** Pour les tests : combien de squelettes ont été calculés, faute d'être déjà gardés. */
export const calculsDeSquelette = () => calculs
function formeVue(cle: string): Forme {
  let sq = squelettesVus.get(cle)
  const circuit = decoder(cle)
  if (sq === undefined) {
    sq = squelette(circuit, true)
    calculs++
    if (squelettesVus.size >= CACHE_MAX) squelettesVus.clear()
    squelettesVus.set(cle, sq)
  }
  return { circuit, squelette: sq }
}

/** Vrai si cette signature est celle d'un croisement en Y. */
const estUnCroisement = (cle: string) => /[XxWw]/.test(cle)

/**
 * Le croisement en Y que cette caisse permet, `null` si elle n'y suffit pas. La fabrique de formes ne sait pas le
 * dessiner : ses deux boucles se cherchent à part. Sans les deux Y, on ne cherche rien.
 */
function ficheDuCroisement(inv: Inventaire, cat: Catalogue): Fiche | null {
  const c = (inv['aiguillage-y'] ?? 0) > 0 && (inv['aiguillage-y-boutons'] ?? 0) > 0 ? croisement(cat, inv) : null
  if (!c || Object.entries(c.besoin).some(([id, n]) => n > (inv[id] ?? 0))) return null
  const circuit = enCircuit(c)
  return { circuit, squelette: squelette(circuit, true), famille: 'croisement', rails: nombreDeRails(circuit.elements), avecPont: false, niveau: 3 }
}

/** Un tirage de la recherche. `fouille` : beaucoup de formes à angles droits qui tiennent dans la place, au lieu d'un peu de tout. */
interface Tirage extends OptionsSolveur {
  fouille?: boolean
}
/** Combien de fois une fouille redessine chaque forme : un à deux dixièmes de seconde. */
const TOURS_DE_FOUILLE = 40

/** Les circuits que la fabrique tire de la caisse, habillés de ses pièces, sans les juger. */
function* candidats(inv: Inventaire, cat: Catalogue, opt: Tirage): Generator<{ circuit: Circuit; famille: string }> {
  const alea = creerAlea(opt.graine)
  const voie = totalVoie(inv, cat)
  // La fabrique dessine en droites longues et courtes ; les autres pièces de la caisse les remplacent ensuite.
  const ctx = contexte(virtuelle(inv, cat), cat)
  const habiller = habilleur(inv, cat, opt.voulu)
  const tirages = Math.min(opt.essais, voie > 120 ? 200 : 1200)
  const grandes = lesGrandes(inv, cat, opt.voulu)
  const { largeur, profondeur } = opt.piece ?? opt.espace ?? { largeur: COTE_MAX, profondeur: COTE_MAX }
  const formes = opt.fouille
    ? fouiller(ctx, alea, TOURS_DE_FOUILLE, { largeur, profondeur, voie: opt.largeur })
    : engendrer(ctx, alea, tirages, Math.min(voie, MAX_PIECES), opt.espace ? { ...opt.espace, voie: opt.largeur } : undefined)
  for (const candidat of formes) {
    const redresse = redresser(candidat.elements)
    const habille = habiller(redresse, degagement(redresse, cat, opt.largeur))
    if (!habille || habille.length > MAX_PIECES) continue
    const circuit: Circuit = { id: '', nom: '', elements: habille }
    const besoin = compter(circuit)
    if (Object.entries(besoin).some(([id, q]) => q > (inv[id] ?? 0))) continue
    yield { circuit, famille: candidat.famille }
    // Le même, avec les grandes pièces en plus : les deux concourent.
    const agrandi = grandes(habille)
    if (agrandi) yield { circuit: { id: '', nom: '', elements: agrandi }, famille: candidat.famille }
  }
  if (opt.fouille || opt.taille === undefined || opt.taille < TAILLE_DES_GEANTS) return
  // Les formes ordinaires n'emploient pas les trois quarts d'une grande caisse : au-delà, on taille des géants
  // dans une caisse réduite au nombre demandé, marge comprise.
  const source = virtuelle(inv, cat)
  const part = Math.min(1, (opt.taille + marge(opt.taille)) / Math.max(1, voie))
  const reduite = Object.fromEntries(Object.entries(source).map(([id, q]) => [id, /^(courbe|droite)-/.test(id) ? Math.floor(q * part) : q]))
  const cadre = opt.piece ?? opt.espace ?? { largeur: COTE_GEANT, profondeur: COTE_GEANT, aise: COTE_MAX }
  for (const profil of PROFILS) {
    let reste = GEANTS_PAR_PROFIL
    for (const geant of geants(reduite, cat, creerAlea(opt.graine), cadre, opt.largeur, profil)) {
      if (reste-- <= 0) break
      const redresse = redresser(geant.elements)
      const elements = habiller(redresse, degagement(redresse, cat, opt.largeur))
      if (!elements || elements.length > MAX_PIECES) continue
      const circuit: Circuit = { id: '', nom: '', elements }
      if (Object.entries(compter(circuit)).every(([id, q]) => q <= (inv[id] ?? 0))) yield { circuit, famille: 'geant' }
    }
  }
}

/** À partir de ce nombre de rails demandés, les géants concourent avec les formes ordinaires. */
const TAILLE_DES_GEANTS = 60
/** Combien de géants de chaque silhouette concourent : les premiers sont les plus fournis. */
const GEANTS_PAR_PROFIL = 12

/** Combien de circuits on agrandit par recherche, et combien d'essais manqués on tolère : le calcul reste court. */
const AGRANDIS_MAX = 40
const ESSAIS_AGRANDIS = 250

/** Fait entrer dans un circuit les pièces de la caisse qui ne passent qu'après coup ; `null` s'il n'en prend aucune. */
function lesGrandes(inv: Inventaire, cat: Catalogue, voulu: Voulu = {}): (elements: Element[]) => Element[] | null {
  const groupes = GRANDES.filter((g) => g.every((id) => (inv[id] ?? 0) > 0))
  let reussis = 0
  let manques = 0
  return (elements) => {
    if (groupes.length === 0 || reussis >= AGRANDIS_MAX || manques >= ESSAIS_AGRANDIS) return null
    let courant = elements
    for (const g of groupes) {
      courant = agrandir(courant, inv, cat, g) ?? courant
      // Demandée plusieurs fois par « Je veux… » : on recommence tant qu'elle entre encore.
      const demandes = Math.max(...g.map((id) => voulu[id] ?? 0))
      while (courant.filter((e) => e.piece === g[0]).length < demandes) {
        const encore = agrandir(courant, inv, cat, g)
        if (!encore) break
        courant = encore
      }
    }
    if (courant === elements || courant.length > MAX_PIECES) {
      manques++
      return null
    }
    reussis++
    return courant
  }
}

/**
 * Une demande tient parfois à un tirage : quand le premier n'en trouve aucun, on en essaie
 * quelques autres avant de dire « rien ». Toujours les mêmes, et pas davantage.
 * Une taille demandée a droit en plus à une fouille : dans une pièce presque pleine, un tirage sur trois
 * seulement trouve un circuit, et les huit peuvent tous manquer.
 */
const TIRAGES_DE_SECOURS = 7
function tirages(opt: OptionsSolveur): Tirage[] {
  if (Object.keys(opt.voulu ?? {}).length === 0 && opt.taille === undefined) return [opt]
  const secours: Tirage[] = Array.from({ length: 1 + (opt.bref ? 0 : TIRAGES_DE_SECOURS) }, (_, k) => ({ ...opt, graine: opt.graine + k * 1009 }))
  return opt.taille === undefined ? secours : [...secours, { ...opt, fouille: true }]
}

/** Le lot, avec en tête le circuit promis avant l'ajout des pièces : il y est toujours, une seule fois, sans allonger le lot. */
export function avecPromis(lot: Proposition[], promis: Proposition | null): Proposition[] {
  if (!promis) return lot
  const autres = lot.filter((p) => p.circuit.id !== promis.circuit.id)
  return [promis, ...autres.slice(0, Math.max(0, lot.length - 1))]
}

/**
 * « Avec une voie de garage » : la recherche ordinaire, avec un aiguillage demandé et les rails de la voie mis de
 * côté ; puis ne restent que les circuits où elle tient. Au plus une recherche par côté d'aiguillage.
 */
function proposerAvecGarage(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Proposition[] {
  if (!garagePossible(inv)) return []
  const droite = (inv['droite-courte'] ?? 0) >= (inv['droite-longue'] ?? 0) ? 'droite-courte' : 'droite-longue'
  const reserve = [droite, 'rampe', (inv['pilier'] ?? 0) > 0 ? 'pilier' : 'tunnel']
  const libre = { ...inv }
  for (const id of reserve) libre[id] = (libre[id] ?? 0) - 1
  const lot: Proposition[] = []
  for (const aiguillage of AIGUILLAGES) {
    if (lot.length >= opt.nombre || (inv[aiguillage] ?? 0) < 1) continue
    const voulu = { ...opt.voulu, [aiguillage]: Math.max(1, opt.voulu?.[aiguillage] ?? 0) }
    for (const p of proposer(libre, cat, { ...opt, garage: false, voulu })) {
      const restent = restantes(p.circuit, cat, inv, Math.max(1, voulu['tunnel'] ?? 0))
      if (lot.length >= opt.nombre || lot.some((q) => q.circuit.id === p.circuit.id) || !voieDeGarage(p.circuit, cat, restent, opt.largeur, opt.piece)) continue
      lot.push({ ...p, restantes: restent })
    }
  }
  return lot
}

export function proposer(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Proposition[] {
  if (opt.garage) return proposerAvecGarage(inv, cat, opt)
  return opt.grand ? proposerGrand(inv, cat, opt) : proposerUnLot(inv, cat, opt)
}

function proposerUnLot(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Proposition[] {
  const { taille } = opt
  let meilleur: Proposition[] = []
  for (const tirage of tirages(opt)) {
    const lot = proposerUnTirage(inv, cat, tirage)
    if (lot.length === 0) continue
    if (taille === undefined) return lot
    // Un autre tirage en a peut-être un plus juste : celui qu'« expliquer » vient d'annoncer, par exemple. Un
    // très grand circuit se contente d'un vingtième près : chaque tirage y coûte une demi-seconde.
    const ecart = (l: Proposition[]) => Math.abs((l[0]?.rails ?? Infinity) - taille)
    if (ecart(lot) < ecart(meilleur)) meilleur = lot
    if (ecart(meilleur) <= (taille > 120 ? taille / 20 : 0)) break
  }
  return meilleur
}

const petitEtGrand = (e: Emprise) => [Math.min(e.largeur, e.profondeur), Math.max(e.largeur, e.profondeur)] as const

/** La pièce dessinée ne borne pas ce cadre : un circuit peut y tenir en biais. C'est `placer` qui tranche. */
function tientDansLeCadre(e: Emprise, famille: string, opt: OptionsSolveur): boolean {
  const [petit, grand] = petitEtGrand(e)
  if (!opt.espace) return grand <= (famille === 'geant' ? COTE_GEANT : COTE_MAX)
  return petit <= Math.min(opt.espace.largeur, opt.espace.profondeur) && grand <= Math.max(opt.espace.largeur, opt.espace.profondeur)
}

function proposerUnTirage(inv: Inventaire, cat: Catalogue, opt: Tirage): Proposition[] {
  const tol = opt.tol ?? TOLERANCE_DEFAUT
  const options = { tol, largeur: opt.largeur, espace: opt.espace }
  const voie = totalVoie(inv, cat)
  const mesurer = (f: Forme): Emprise => (f.emprise ??= emprise(f.circuit, cat, opt.largeur))
  const cotes = (f: Forme) => petitEtGrand(mesurer(f))
  const jumeaux = (a: Forme, b: Forme) => {
    if (a.squelette !== b.squelette) return false
    const [a0, a1] = cotes(a)
    const [b0, b1] = cotes(b)
    return Math.abs(a0 - b0) + Math.abs(a1 - b1) < ECART_JUMEAUX
  }
  const tient = (f: Fiche) => tientDansLeCadre(mesurer(f), f.famille, opt)

  const fiches = new Map<string, Fiche>()
  const voulu = opt.voulu ?? {}
  const aLaTaille = (c: Circuit) => opt.taille === undefined || convient(c.elements.length, opt.taille)
  const ecartes = new Set([...(opt.ecartes ?? []), ...(opt.montes ?? [])])
  for (const candidat of candidats(inv, cat, opt)) {
    const { circuit } = candidat
    if (!aLaTaille(circuit) || !respecte(circuit, cat, voulu)) continue
    const cle = signature(circuit)
    if (fiches.has(cle) || ecartes.has(cle)) continue
    const sq = squelette(circuit)
    fiches.set(cle, {
      squelette: aUnPont(circuit) ? squelette(circuit, true) : sq,
      circuit: { ...circuit, id: cle },
      famille: reconnaitre(candidat.famille, sq, circuit),
      rails: circuit.elements.length,
      avecPont: aUnPont(circuit),
      niveau: difficulte(circuit),
    })
  }

  const toutes = [...fiches.values()]
  let creneau = 0
  const vues = new Set(opt.dejaVus ?? [])
  // Rangés par squelette : on ne compare un candidat qu'aux circuits montrés qui ont le sien.
  const formesVues = new Map<string, Forme[]>()
  for (const cle of vues) {
    const f = formeVue(cle)
    const memes = formesVues.get(f.squelette)
    if (memes) memes.push(f)
    else formesVues.set(f.squelette, [f])
  }
  // Rang d'ancienneté d'un circuit déjà montré : le plus ancien revient le premier.
  const anciennete = new Map((opt.dejaVus ?? []).map((cle, i) => [cle, i]))
  // Les familles des derniers lots passent après les autres, la plus récemment montrée en dernier.
  const recentes = new Map((opt.recentes ?? []).map((famille, i) => [famille, i + 1]))
  const recente = (f: Fiche) => recentes.get(f.famille) ?? 0
  const lot: Fiche[] = []
  // Le placement dans la pièce coûte plus cher que le reste : on ne le tente que sur un circuit déjà valide,
  // et seulement au moment de le retenir.
  const valide = (f: Fiche) => (f.valide ??= valider(f.circuit, cat, inv, options).ok && (!opt.piece || placer(f.circuit, cat, opt.piece, opt.largeur) !== null))

  interface Choix {
    /** Les familles passent à tour de rôle ; sinon seul le score compte. */
    parFamille?: boolean
    /** Accepter une famille déjà présente dans le lot. */
    memeFamille?: boolean
    /** Avec `memeFamille`, nombre de circuits d'une même famille à ne pas dépasser. */
    parFamilleAuPlus?: number
    /** Puiser dans les circuits déjà montrés. */
    revoir?: boolean
    /** Accepter un presque jumeau d'un circuit déjà retenu ou déjà montré. */
    sosies?: boolean
    /** Accepter un second galet, un second serpent, une seconde colline. */
    patates?: boolean
  }

  /** Retient le meilleur circuit libre qui passe le filtre. */
  const prendre = (filtre: (f: Fiche) => boolean, score: (f: Fiche) => number, choix: Choix = {}): boolean => {
    if (lot.length >= opt.nombre) return false
    const { parFamille = true, memeFamille = false, revoir = false, sosies = false, patates = false, parFamilleAuPlus = opt.nombre } = choix
    creneau++
    const dansLeLot = (f: Fiche) => lot.some((x) => groupe(x.famille) === groupe(f.famille))
    const libres = toutes.filter(
      (f) =>
        // Par signature : un circuit revu entre dans le lot sous forme de copie.
        !lot.some((x) => x.circuit.id === f.circuit.id) &&
        filtre(f) &&
        f.valide !== false &&
        vues.has(f.circuit.id) === revoir &&
        (memeFamille ? lot.filter((x) => groupe(x.famille) === groupe(f.famille)).length < parFamilleAuPlus : !dansLeLot(f)) &&
        (patates || !PATATES.has(f.famille) || !lot.some((x) => x.famille === f.famille)) &&
        (sosies || !lot.some((x) => jumeaux(x, f))) &&
        (sosies || revoir || !(formesVues.get(f.squelette) ?? []).some((x) => jumeaux(x, f))) &&
        tient(f),
    )
    // Les familles passent à tour de rôle : d'une graine à la suivante, ce n'est pas la même qui ouvre.
    const presentes = FAMILLES.filter((nom) => libres.some((f) => f.famille === nom))
    const decalage = (3 * opt.graine + creneau) % Math.max(1, presentes.length)
    const rang = (f: Fiche) => (presentes.indexOf(f.famille) - decalage + presentes.length) % presentes.length
    if (revoir) {
      // D'abord une forme absente du lot, puis la plus anciennement montrée.
      const age = (f: Fiche) => anciennete.get(f.circuit.id) ?? 0
      libres.sort((x, y) => Number(dansLeLot(x)) - Number(dansLeLot(y)) || age(x) - age(y))
    } else {
      libres.sort((x, y) => (parFamille ? recente(x) - recente(y) || rang(x) - rang(y) : 0) || score(y) - score(x))
    }
    for (const f of libres) {
      if (!valide(f)) continue
      lot.push(revoir ? { ...f, dejaVue: true } : f)
      return true
    }
    return false
  }
  const completer = (choix: Choix) => {
    while (prendre(() => true, (f) => -Math.abs(part(f) - 0.2), choix)) {
      // Jusqu'à ce que le lot soit plein ou qu'il n'y ait plus rien à prendre.
    }
  }

  const part = (f: Fiche) => f.rails / Math.max(1, voie)
  // 1. Un petit circuit facile : le rond d'abord, tant qu'il n'a pas été montré.
  if (!prendre((f) => f.niveau === 1 && f.famille === 'cercle', (f) => -f.rails)) {
    if (!prendre((f) => f.niveau === 1, (f) => -f.rails)) prendre((f) => !f.avecPont, (f) => -f.rails, { parFamille: false })
  }
  // 2. Un grand : les trois quarts de la caisse quand une forme y arrive, sinon plus de la moitié ;
  // à défaut, le plus grand qui tienne.
  if (!prendre((f) => part(f) >= 0.75, (f) => f.rails) && !prendre((f) => part(f) > 0.5, (f) => f.rails)) {
    prendre(() => true, (f) => f.rails, { parFamille: false })
  }
  // 3. Un moyen, autour du quart de la caisse.
  prendre((f) => part(f) >= 0.18 && part(f) <= 0.36, (f) => -Math.abs(part(f) - 0.26))
  // 4. Un pont : le huit d'abord, puis un pont qui enjambe vraiment une voie, sinon un pont tout court.
  // Le huit de la boîte Ikea, « Le papillon », vaut un huit quand la caisse n'en permet pas d'autre.
  if (!prendre((f) => f.famille === 'huit' && cotes(f)[1] < 1200, (f) => -f.rails) && !prendre((f) => f.famille === 'papillon', (f) => -f.rails)) {
    if (!prendre((f) => f.avecPont && f.famille !== 'pont', (f) => -Math.abs(part(f) - 0.15))) prendre((f) => f.avecPont, (f) => -f.rails)
  }
  // 5 et 6. Deux autres formes, de tailles différentes.
  prendre((f) => part(f) >= 0.08 && part(f) <= 0.36, (f) => f.rails)
  prendre((f) => part(f) < 0.18, (f) => f.rails)
  // Puis on complète : des formes jamais montrées, des familles déjà dans le lot s'il le faut.
  completer({})
  completer({ memeFamille: true, parFamilleAuPlus: 2 })
  // Le croisement en Y : jamais montré, il a sa carte dans ce lot. Déjà montré, il ne revient que s'il reste de la place.
  const croisementBanni = [...ecartes].some(estUnCroisement)
  const croisementVu = [...vues].some(estUnCroisement)
  const enY = croisementBanni || (croisementVu && lot.length >= opt.nombre) ? null : ficheDuCroisement(inv, cat)
  const permis = enY !== null && aLaTaille(enY.circuit) && respecte(enY.circuit, cat, voulu) && tient(enY)
  if (permis && croisementVu) toutes.push(enY)
  // Tout a été vu : on reprend depuis le début plutôt que de laisser des cases vides.
  if (vues.size > 0) completer({ memeFamille: true, parFamilleAuPlus: 2, revoir: true })
  completer({ memeFamille: true })
  if (vues.size > 0) completer({ memeFamille: true, revoir: true })
  // Une toute petite caisse n'a que des circuits qui se ressemblent : on les montre quand même.
  completer({ memeFamille: true, sosies: true })
  if (vues.size > 0) completer({ memeFamille: true, sosies: true, revoir: true })
  // En dernier recours seulement, plusieurs circuits tirés au hasard de la même sorte.
  completer({ memeFamille: true, sosies: true, patates: true })
  if (vues.size > 0) completer({ memeFamille: true, sosies: true, revoir: true, patates: true })

  if (permis && !croisementVu && valide(enY)) {
    if (lot.length < opt.nombre) lot.push(enY)
    // Il prend la dernière place ; pas la seule, ni l'une de deux : elles répondent à une autre question.
    else if (lot.length > 2) lot[lot.length - 1] = enY
  }

  couvrir(lot, toutes.filter(tient), {
    inv,
    cat,
    nombre: opt.nombre,
    valide,
    dejaVue: (f) => vues.has(f.circuit.id),
    sosie: (f, autres) => autres.some((x) => jumeaux(x, f)) || (formesVues.get(f.squelette) ?? []).some((x) => x.circuit.id !== f.circuit.id && jumeaux(x, f)),
  })

  entourer(lot, inv, cat, opt, (f) => aLaTaille(f.circuit) && !vues.has(f.circuit.id) && !ecartes.has(f.circuit.id) && valide(f))

  // Le plus grand ouvre le lot : c'est lui qui donne envie, le petit facile le suit.
  const grand = lot.reduce((m, f, i) => (f.rails > (lot[m]?.rails ?? 0) ? i : m), 0)
  const { taille } = opt
  // Une taille demandée : le plus près du nombre d'abord, c'est lui la réponse.
  const ordre = taille !== undefined ? [...lot].sort((a, b) => Math.abs(a.rails - taille) - Math.abs(b.rails - taille)) : lot.length > 0 ? [lot[grand]!, ...lot.filter((_, i) => i !== grand)] : lot

  return presenter(ordre, inv, cat, opt)
}

/**
 * Que chaque pièce à part de la caisse serve dans le lot : un circuit qui en emploie une qui manque prend la place
 * du dernier dont les pièces à part servent toutes ailleurs. Jamais un circuit écarté ou déjà monté ; un déjà vu
 * seulement quand aucun nouveau n'emploie la pièce.
 */
function couvrir(
  lot: Fiche[],
  candidates: Fiche[],
  regles: { inv: Inventaire; cat: Catalogue; nombre: number; valide: (f: Fiche) => boolean; dejaVue: (f: Fiche) => boolean; sosie: (f: Fiche, autres: Fiche[]) => boolean },
): void {
  const { inv, cat, nombre, valide, dejaVue, sosie } = regles
  const possedees = PIECES_A_PART.filter((id) => (inv[id] ?? 0) > 0)
  if (possedees.length === 0 || lot.length === 0) return
  const memo = new Map<Fiche, Set<string>>()
  const emploie = (f: Fiche) => {
    let ids = memo.get(f)
    if (!ids) memo.set(f, (ids = piecesEmployees(f.circuit, cat, inv)))
    return ids
  }
  const rangees = [...candidates].sort((a, b) => Number(dejaVue(a)) - Number(dejaVue(b)))
  for (const id of possedees) {
    if (lot.some((f) => emploie(f).has(id))) continue
    const libre = (f: Fiche) => !lot.some((x) => x.circuit.id === f.circuit.id) && emploie(f).has(id) && valide(f)
    // Jamais le jumeau d'un dessin montré : mieux vaut laisser la pièce que proposer deux fois le même.
    const trouve = rangees.find((f) => libre(f) && !sosie(f, lot))
    if (!trouve) continue
    const fiche = dejaVue(trouve) ? { ...trouve, dejaVue: true } : trouve
    if (lot.length < nombre) {
      lot.push(fiche)
      continue
    }
    for (let i = lot.length - 1; i >= 0; i--) {
      if (lot[i]!.circuit.elements.some(enBiais)) continue
      const reste = [...lot.filter((_, k) => k !== i), fiche]
      if (possedees.every((x) => !emploie(lot[i]!).has(x) || reste.some((f) => emploie(f).has(x)))) {
        lot[i] = fiche
        break
      }
    }
  }
}

/**
 * Un meuble dont on peut faire le tour : l'une des idées le fait (issue 190). Tirées au hasard, elles se posaient
 * presque toujours à côté. Elle prend la place de la dernière qui n'est pas seule à employer une pièce à part,
 * jamais celle du croisement.
 */
function entourer(lot: Fiche[], inv: Inventaire, cat: Catalogue, opt: OptionsSolveur, bonne: (f: Fiche) => boolean): void {
  const { piece } = opt
  if (!piece || piece.meubles.length === 0 || Object.keys(opt.voulu ?? {}).length > 0) return
  if (lot.some((f) => placerAutour(f.circuit, cat, piece, opt.largeur))) return
  for (const circuit of boucles(inv, cat, piece, opt.largeur)) {
    const cle = signature(circuit)
    const sq = squelette(circuit)
    const fiche: Fiche = { squelette: sq, circuit: { ...circuit, id: cle }, famille: reconnaitre('rectangle', sq, circuit), rails: circuit.elements.length, avecPont: false, niveau: difficulte(circuit) }
    if (!bonne(fiche)) continue
    if (lot.length < opt.nombre) {
      lot.push(fiche)
      return
    }
    const aPart = lot.map((f) => piecesEmployees(f.circuit, cat, inv))
    for (let i = lot.length - 1; i > 0; i--) {
      if (lot[i]!.circuit.elements.some(enBiais)) continue
      if (PIECES_A_PART.some((id) => aPart[i]!.has(id) && !aPart.some((ids, k) => k !== i && ids.has(id)))) continue
      lot[i] = fiche
      return
    }
    return
  }
}

/** Ce qu'on peut dire d'une idée pour la distinguer d'une autre du même nom. */
export interface Trait {
  base: string
  rails: number
  largeur: number
  profondeur: number
  avecPont: boolean
  courbes: 'grandes' | 'petites' | 'deux' | null
  /** Le nom déjà donné, pour ceux qui sont retenus. */
  nom?: string
}

const COURBES = { grandes: 'à grandes courbes', petites: 'à petites courbes', deux: 'aux deux courbes' } as const

function sorteDeCourbes(elements: readonly Element[]): Trait['courbes'] {
  const grandes = elements.some((e) => e.piece === 'courbe-grande')
  const petites = elements.some((e) => e.piece === 'courbe-petite')
  return grandes && petites ? 'deux' : grandes ? 'grandes' : petites ? 'petites' : null
}

/**
 * Deux circuits du même nom dans un lot : le second dit ce qui le distingue des premiers (issue 1058), ses rails, sinon
 * son grand côté, ses deux côtés, son pont, ses courbes. Un numéro ne voulait rien dire : « Le serpent n° 2 » était un
 * autre circuit au lot suivant (issue 400) ; il ne reste que si plus aucun nom n'est libre.
 */
export function distinguer(t: Trait, pris: readonly Trait[]): string {
  const { base } = t
  const nomDe = (x: Trait) => x.nom ?? x.base
  const libre = (nom: string) => !pris.some((p) => nomDe(p) === nom)
  const rivaux = pris.filter((p) => p.base === base)
  if (rivaux.length === 0 && libre(base)) return base
  const cm = (mm: number) => Math.round(mm / 10)
  const traits: Array<[(x: Trait) => unknown, string | null]> = [
    [(x) => x.rails, `${base} de ${t.rails} rails`],
    [(x) => cm(Math.max(x.largeur, x.profondeur)), `${base} de ${cm(Math.max(t.largeur, t.profondeur))} cm`],
    [(x) => `${cm(x.largeur)} ${cm(x.profondeur)}`, `${base} de ${cm(t.largeur)} cm sur ${cm(t.profondeur)}`],
    [(x) => x.avecPont, base.includes('pont') ? null : `${base} ${t.avecPont ? 'à' : 'sans'} pont`],
    [(x) => x.courbes, t.courbes && `${base} ${COURBES[t.courbes]}`],
  ]
  const dit = traits.find(([de, nom]) => nom && libre(nom) && rivaux.every((p) => de(p) !== de(t)))
  // Aucun trait ne suffit contre tous : le premier nom libre.
  const nom = dit?.[1] ?? traits.find(([, n]) => n && libre(n))?.[1]
  if (nom) return nom
  let n = 2
  while (!libre(`${base} n° ${n}`)) n++
  return `${base} n° ${n}`
}

/** Les fiches retenues, nommées et mesurées, telles que l'écran les reçoit. */
function presenter(fiches: Fiche[], inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Proposition[] {
  const pris: Trait[] = []
  return fiches.map((f) => {
    const pareil: Circuit = { ...f.circuit, elements: poserPareil(f.circuit.elements, cat, opt.largeur) }
    // Tout en courbes, il tourne d'un angle quelconque : dans une pièce juste, on garde le départ qui y tient.
    const tient = pareil.elements === f.circuit.elements || (tientDansLeCadre(emprise(pareil, cat, opt.largeur), f.famille, opt) && (!opt.piece || placer(pareil, cat, opt.piece, opt.largeur) !== null))
    const circuit = tient ? pareil : f.circuit
    const e = emprise(circuit, cat, opt.largeur)
    const trait: Trait = { base: nommer(f, e), rails: f.rails, largeur: e.largeur, profondeur: e.profondeur, avecPont: f.avecPont, courbes: sorteDeCourbes(circuit.elements) }
    const etiquette = distinguer(trait, pris)
    pris.push({ ...trait, nom: etiquette })
    return {
      circuit: { ...circuit, nom: etiquette },
      etiquette,
      famille: f.famille,
      rails: f.rails,
      pieces: f.rails + piliersRequis(circuit, cat),
      emprise: e,
      avecPont: f.avecPont,
      difficulte: f.niveau,
      restantes: restantes(circuit, cat, inv, Math.max(1, opt.voulu?.['tunnel'] ?? 0)),
      ...(f.dejaVue ? { dejaVue: true } : {}),
    }
  })
}

/** Combien d'idées quand on demande le plus grand : au-delà, ce sont les mêmes dessins. */
const LOT_GRAND = 3
/** Combien de géants une recherche brève essaie : quand la demande a sa place, l'un des premiers la porte. */
const GEANTS_BREFS = 12
/** La part de la caisse qu'un « grand circuit » doit employer ; en dessous, les formes ordinaires concourent aussi. */
const PART_GRANDE = 0.75
/** Une silhouette nouvelle ne coûte pas plus de cette part des rails du géant le plus fourni. */
const PART_DU_RECORD = 0.85

/**
 * Vrai si même le plus grand de ces circuits laisse de côté plus du quart de ce qu'un circuit peut porter :
 * la caisse, ou les `MAX_PIECES` pièces au-delà desquelles aucun ne va.
 */
export function laisseDeCote(rails: number[], voie: number): boolean {
  return Math.max(0, ...rails) < PART_GRANDE * Math.min(voie, MAX_PIECES)
}

/**
 * Les géants qui tiennent et se montent, au plus `LOT_GRAND`, de dessins différents. Un géant déjà
 * montré ne revient que si aucun nouveau n'existe ; écarté ou déjà monté, il ne revient pas.
 */
function lesGeants(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Fiche[] {
  const options = { tol: opt.tol ?? TOLERANCE_DEFAUT, largeur: opt.largeur, espace: opt.espace }
  const bannis = new Set([...(opt.ecartes ?? []), ...(opt.montes ?? [])])
  const vus = new Set(opt.dejaVus ?? [])
  const voulu = opt.voulu ?? {}
  const cadre = opt.piece ?? opt.espace ?? { largeur: COTE_GEANT, profondeur: COTE_GEANT, aise: COTE_MAX }
  const virtuel = virtuelle(inv, cat)
  const habiller = habilleur(inv, cat, voulu)
  const grandes = lesGrandes(inv, cat, voulu)
  const lot: Fiche[] = []
  const revus: Fiche[] = []
  const dessins = new Set<string>()
  const formes = new Set<string>()
  // La pièce et ses meubles coûtent cher à essayer : on ne s'obstine pas.
  let placements = 0
  let tentes = 0
  /** Retient ce géant s'il se monte et si son dessin n'est pas déjà dans le lot. */
  const essayer = (geant: Geant, profil: Profil): boolean => {
    const dessin = `${geant.dents} ${geant.pont} ${profil}`
    if (dessins.has(dessin)) return false
    if (opt.bref && ++tentes > GEANTS_BREFS) {
      placements = 0
      return false
    }
    const redresse = redresser(geant.elements)
    const habille = habiller(redresse, degagement(redresse, cat, opt.largeur))
    if (!habille) return false
    const complet = grandes(habille) ?? habille
    // Plus de rampes demandées que ses deux ponts n'en portent : des bosses en plus, sur ses lignes droites.
    const elements = ajouterPonts(complet, inv, cat, voulu) ?? complet
    if (elements.length > MAX_PIECES) return false
    const circuit: Circuit = { id: '', nom: '', elements }
    if (!respecte(circuit, cat, voulu) || !valider(circuit, cat, inv, options).ok) return false
    const cle = signature(circuit)
    if (bannis.has(cle) || lot.some((f) => f.circuit.id === cle)) return false
    if (opt.piece) {
      placements--
      if (!placer(circuit, cat, opt.piece, opt.largeur)) return false
    }
    const fiche: Fiche = {
      squelette: squelette(circuit, true),
      circuit: { ...circuit, id: cle },
      famille: 'geant',
      rails: elements.length,
      avecPont: aUnPont(circuit),
      niveau: 3,
      ...(vus.has(cle) ? { dejaVue: true } : {}),
    }
    if (fiche.dejaVue) {
      revus.push(fiche)
      return false
    }
    lot.push(fiche)
    dessins.add(dessin)
    formes.add(`${geant.dents} ${geant.pont}`)
    return true
  }
  // Chaque silhouette n'est dessinée qu'une fois, et seulement aussi loin qu'on la lit.
  const dessines = opt.dessines ?? new Map<string, GeantsDessines>()
  // La caisse complétée de ses pièces composées d'abord ; si la boucle ne ferme plus, ses seules droites.
  for (const source of virtuel === inv ? [inv] : [virtuel, inv]) {
    const caisse = cleDesGeants(source)
    function* paquets(profil: Profil): Generator<Geant> {
      const cle = JSON.stringify([profil, caisse, opt.graine, cadre, opt.largeur])
      let p = dessines.get(cle)
      if (!p) dessines.set(cle, (p = { suite: geants(source, cat, creerAlea(opt.graine), cadre, opt.largeur, profil), vus: [] }))
      for (let i = 0; ; i++) {
        if (i === p.vus.length) {
          const { value, done } = p.suite.next()
          if (done) return
          p.vus.push(value)
        }
        yield p.vus[i]!
      }
    }
    const record = paquets('egales').next().value?.elements.length ?? 0
    // D'abord une silhouette par carte, à peu de rails du plus fourni ; la suite de « D'autres idées » commence
    // par une autre. Puis on complète avec ce qui reste, quelle qu'en soit la silhouette.
    const tour = PROFILS.map((_, i) => PROFILS[(3 * opt.graine + 1 + i) % PROFILS.length]!)
    for (const profil of tour) {
      if (lot.length >= LOT_GRAND) break
      placements = 8
      // Autant que possible un autre nombre de dents, ou l'autre choix de pont, que les cartes déjà retenues.
      const avant = lot.length
      for (const neuf of [true, false]) {
        for (const geant of paquets(profil)) {
          if (geant.elements.length < PART_DU_RECORD * record || placements <= 0) break
          if (neuf && formes.has(`${geant.dents} ${geant.pont}`)) continue
          if (essayer(geant, profil)) break
        }
        if (lot.length > avant) break
      }
    }
    placements = 24
    for (const profil of tour) {
      if (lot.length >= LOT_GRAND || placements <= 0) break
      for (const geant of paquets(profil)) {
        if (lot.length >= LOT_GRAND || placements <= 0) break
        essayer(geant, profil)
      }
    }
    if (lot.length > 0) break
  }
  // Le plus fourni en tête.
  lot.sort((a, b) => b.rails - a.rails)
  if (lot.length > 0) return lot
  // Tous vus : les plus anciennement montrés reviennent d'abord, pas toujours les mêmes plus grands (issue 665).
  const age = new Map((opt.dejaVus ?? []).map((cle, i) => [cle, i]))
  const anciens = revus.filter((f, i) => revus.findIndex((x) => x.circuit.id === f.circuit.id) === i)
  return anciens.sort((a, b) => age.get(a.circuit.id)! - age.get(b.circuit.id)!).slice(0, LOT_GRAND).sort((a, b) => b.rails - a.rails)
}

/** « Le plus grand possible » : les géants, et les formes ordinaires quand aucun n'emploie assez de la caisse. */
function proposerGrand(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Proposition[] {
  const grands = presenter(lesGeants(inv, cat, opt).slice(0, opt.nombre), inv, cat, opt)
  if (!laisseDeCote(grands.map((p) => p.rails), totalUtile(inv, cat))) return grands
  const autres = proposerUnLot(inv, cat, { ...opt, nombre: Math.max(opt.nombre, 6) })
  return [...grands, ...autres].sort((a, b) => b.rails - a.rails).slice(0, Math.min(opt.nombre, LOT_GRAND))
}

/** Pourquoi `proposer` n'a rien rendu. */
/** `taille` : celle de la pièce ; `nombre` : celle du circuit, « environ 30 rails ». */
export type Cause = 'caisse' | 'taille' | 'meubles' | 'demande' | 'nombre' | 'ecartes' | 'montes'

/**
 * Est-ce un choix de la famille qui vide l'écran ? Les montés d'abord : si les laisser revenir suffit,
 * c'est eux qu'on nomme. Sinon les écartés. Sinon, ni l'un ni l'autre n'y est pour rien.
 */
function videParChoix(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): 'montes' | 'ecartes' | null {
  const donne = (o: Partial<OptionsSolveur>) => proposer(inv, cat, { ...opt, ...o, nombre: 1 }).length > 0
  if ((opt.montes ?? []).length > 0 && donne({ montes: undefined })) return 'montes'
  if ((opt.ecartes ?? []).length > 0 && donne({ montes: undefined, ecartes: undefined })) return 'ecartes'
  return null
}

/**
 * Quand rien ne tient, dit ce qu'il faut changer : la caisse (aucun circuit ne
 * se ferme, même sans limite), la taille de la pièce, ou les meubles.
 */
export function diagnostiquer(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Cause {
  const choix = videParChoix(inv, cat, opt)
  if (choix) return choix
  const essai = { ...opt, ecartes: undefined, montes: undefined, nombre: 1 }
  if (proposer(inv, cat, { ...essai, piece: undefined, espace: undefined }).length === 0) return 'caisse'
  if (!opt.piece || opt.piece.meubles.length === 0) return 'taille'
  return proposer(inv, cat, { ...essai, piece: { ...opt.piece, meubles: [] } }).length > 0 ? 'meubles' : 'taille'
}

/**
 * Aucun circuit ne respecte la demande : ce qu'on sait faire de plus proche, parmi les mêmes tirages.
 * Vide quand pas une seule des pièces demandées ne trouve sa place.
 */
function leProche(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Voulu {
  const voulu = Object.entries(opt.voulu ?? {})
  let meilleur: Voulu = {}
  let record = 0
  for (const tirage of tirages(opt)) {
    for (const { circuit } of candidats(inv, cat, tirage)) {
      const obtenu = voulu.map(([id, n]) => [id, Math.min(n, contient(circuit, cat, id, n))] as const)
      const note = obtenu.reduce((s, [id, q]) => s + q / opt.voulu![id]!, 0)
      if (note <= record || !valider(circuit, cat, inv, { tol: opt.tol ?? TOLERANCE_DEFAUT, largeur: opt.largeur, espace: opt.espace }).ok) continue
      if (opt.piece && placer(circuit, cat, opt.piece, opt.largeur) === null) continue
      record = note
      meilleur = Object.fromEntries(obtenu.filter(([, q]) => q > 0))
    }
  }
  if (!opt.grand) return meilleur
  // « Le plus grand » demandé aussi : un géant reçoit des ponts en plus, les formes ordinaires n'en portent qu'un ou
  // deux. On baisse la demande par degrés jusqu'à ce que l'un d'eux la porte (issue 861).
  for (let part = PARTS_DE_DEMANDE - 1; part > 0; part--) {
    const moindre = Object.fromEntries(voulu.map(([id, n]) => [id, Math.floor((n * part) / PARTS_DE_DEMANDE / pas(id)) * pas(id)] as const).filter(([, q]) => q > 0))
    const note = voulu.reduce((s, [id, n]) => s + (moindre[id] ?? 0) / n, 0)
    if (note <= record) break
    if (lesGeants(inv, cat, { ...opt, voulu: moindre, bref: true }).length > 0) return moindre
  }
  return meilleur
}

/** En combien de degrés on baisse la demande pour un géant. */
const PARTS_DE_DEMANDE = 8

/**
 * Aucun circuit n'a le nombre de rails demandé : le nombre le plus proche qu'on ait trouvé, parmi les mêmes tirages et
 * avec la même demande. Le demander donne donc bien un circuit. `undefined` : pas un seul.
 */
function leNombreProche(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur, taille: number): number | undefined {
  const bannis = new Set([...(opt.ecartes ?? []), ...(opt.montes ?? [])])
  let meilleur: number | undefined
  for (const tirage of tirages(opt)) {
    for (const { circuit, famille } of candidats(inv, cat, tirage)) {
      const rails = circuit.elements.length
      if (meilleur !== undefined && Math.abs(rails - taille) >= Math.abs(meilleur - taille)) continue
      if (!respecte(circuit, cat, opt.voulu ?? {}) || bannis.has(signature(circuit)) || !tientDansLeCadre(emprise(circuit, cat, opt.largeur), famille, opt)) continue
      if (!valider(circuit, cat, inv, { tol: opt.tol ?? TOLERANCE_DEFAUT, largeur: opt.largeur, espace: opt.espace }).ok) continue
      if (opt.piece && placer(circuit, cat, opt.piece, opt.largeur) === null) continue
      meilleur = rails
    }
  }
  return meilleur
}

/** `grand` : la demande entière tient, mais seulement avec « Le plus grand circuit possible », qui n'était pas demandé. */
export interface Explication {
  cause: Cause
  proche: Voulu
  rails?: number
  grand?: true
}

/**
 * Pourquoi rien n'est proposé quand une demande est posée. La caisse et la pièce passent
 * d'abord : si elles ne permettent rien sans la demande, ce n'est pas elle qu'il faut changer.
 */
export function expliquer(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Explication {
  const choix = videParChoix(inv, cat, opt)
  if (choix) return { cause: choix, proche: {} }
  if (opt.taille !== undefined) {
    const sansTaille = { ...opt, taille: undefined }
    if (proposer(inv, cat, { ...sansTaille, nombre: 1 }).length > 0) return { cause: 'nombre', proche: {}, rails: leNombreProche(inv, cat, opt, opt.taille) }
    return expliquer(inv, cat, sansTaille)
  }
  const libre = { ...opt, ecartes: undefined, montes: undefined, voulu: undefined, dejaVus: undefined, recentes: undefined }
  if (!opt.voulu || Object.keys(opt.voulu).length === 0 || proposer(inv, cat, { ...libre, nombre: 1 }).length === 0) {
    return { cause: diagnostiquer(inv, cat, libre), proche: {} }
  }
  const sansMemoire = { ...opt, dejaVus: undefined, recentes: undefined }
  const avecGrand = !opt.grand && lesGeants(inv, cat, { ...sansMemoire, bref: true }).length > 0
  return { cause: 'demande', proche: leProche(inv, cat, sansMemoire), ...(avecGrand ? { grand: true as const } : {}) }
}

export { compter }
