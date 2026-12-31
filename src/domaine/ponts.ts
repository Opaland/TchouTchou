/**
 * Des ponts en plus, quand « Je veux… » demande plus de rampes que la forme n'en porte. La fabrique de
 * formes pose un pont là où la voie se croise : le géant n'en a que deux, quelle que soit la caisse. Ici,
 * après coup, une ligne droite devient une bosse : la voie monte, passe, redescend. Une rampe a la
 * longueur d'une droite longue, la boucle se referme donc comme avant. Rien n'est jugé ici : `valider`
 * tranche ensuite, appuis de la caisse compris.
 */
import { echantillonner, longueurElement, tracer, type Catalogue, type Circuit, type Element } from './circuit'
import { ouPoserLesTunnels, PRES_DU_PONT } from './decor'
import { contient, type Voulu } from './demande'
import { DESCEND, MONTE } from './formes'
import type { Inventaire } from './pieces'
import { LARGEUR_VOIE, PILIER_TUNNEL, pilierSurVoie, seCroise } from './validation'

/** Écart de longueur entre une rampe et la droite qu'elle remplace, que les joints absorbent. */
const JEU_RAMPE = 4

const compteRampes = (elements: Element[]) => elements.filter((e) => e.piece === 'rampe').length

/** Où commence une bosse de `n` pièces : des droites nues, au sol, sans rampe à côté ni pièce à dessin contre elle. */
function places(elements: Element[], cat: Catalogue, n: number): number[] {
  const total = elements.length
  const rampe = cat.get('rampe')?.longueur ?? 0
  const { poses } = tracer({ id: '', nom: '', elements }, cat)
  const piece = (i: number) => cat.get(elements[(i + total) % total]!.piece)
  const nue = (i: number) => piece(i)?.genre === 'droite' && !piece(i)?.habit && (poses[i]?.z ?? 0) <= 1
  const commeRampe = (i: number) => Math.abs((piece(i)?.longueur ?? 0) - rampe) <= JEU_RAMPE
  const tranquille = (i: number) => piece(i)?.genre !== 'rampe' && !piece(i)?.habit
  const sortie: number[] = []
  for (let i = 0; i + n <= total; i++) {
    if (!commeRampe(i) || !commeRampe(i + n - 1) || !tranquille(i - 1) || !tranquille(i + n)) continue
    if (Array.from({ length: n }, (_, k) => i + k).every(nue)) sortie.push(i)
  }
  return sortie
}

/** Deux ponts plus proches que cela le long de la voie n'ont presque pas de plat entre eux (issue 864). En millimètres. */
const PLAT_VOULU = 800

/** Le plat qu'il resterait entre une bosse posée ici et la rampe la plus proche, le long de la voie, compté jusqu'à `PLAT_VOULU`. */
function platAutour(elements: Element[], cat: Catalogue, i: number, n: number): number {
  const total = elements.length
  const vers = (depart: number, pas: 1 | -1) => {
    let plat = 0
    for (let k = 0; k < total && plat < PLAT_VOULU; k++) {
      const e = elements[(((depart + k * pas) % total) + total) % total]!
      if (e.piece === 'rampe') break
      plat += longueurElement(e, cat)
    }
    return Math.min(plat, PLAT_VOULU)
  }
  return Math.min(vers(i - 1, -1), vers(i + n, 1))
}

/**
 * Les places de tunnel du circuit, tenues à jour bosse après bosse sans tout remesurer : une bosse prend ou approche
 * celles d'à côté. Une estimation, au jeu des rampes près : `contient` tranche à la fin.
 */
function placesDeTunnel(elements: Element[], cat: Catalogue) {
  const c: Circuit = { id: '', nom: '', elements }
  const portent = contient(c, cat, PILIER_TUNNEL, 0)
  let libres = ouPoserLesTunnels(c, cat, elements.length)
  const points = new Map<number, Array<{ x: number; y: number }>>()
  for (const p of echantillonner(c, cat, 12)) {
    const la = points.get(p.element)
    if (la) la.push(p)
    else points.set(p.element, [p])
  }
  const sans = (i: number, n: number) => {
    const hauts = Array.from({ length: n }, (_, k) => points.get(i + k) ?? []).flat()
    return libres.filter((m) => hauts.every((p) => Math.hypot(p.x - m.x, p.y - m.y) > PRES_DU_PONT))
  }
  return { avec: (i: number, n: number) => portent + sans(i, n).length, poser: (i: number, n: number) => void (libres = sans(i, n)) }
}

/** Loin les unes des autres, réparties le long de la voie, ou serrées, sans droite au sommet, pour en loger le plus. */
type Ordre = 'ecartees' | 'reparties' | 'serrees'
/** Comment poser les bosses. `prudent` : chacune est vérifiée avant la suivante. */
interface Facon {
  ordre: Ordre
  prudent: boolean
}

/**
 * Le circuit avec autant de rampes que demandé ; `null` s'il en a déjà assez, si la caisse n'en a pas
 * tant, ou si les droites manquent. Chaque bosse va là où elle laisse leur place aux tunnels demandés, et
 * si possible assez loin des autres ponts pour que la voie reste à plat entre deux.
 */
export function ajouterPonts(elements: Element[], inv: Inventaire, cat: Catalogue, voulu: Voulu): Element[] | null {
  const voulues = voulu['rampe'] ?? 0
  const bosses = Math.ceil((voulues - compteRampes(elements)) / 2)
  if (bosses <= 0 || compteRampes(elements) + 2 * bosses > (inv['rampe'] ?? 0)) return null
  const dejaHaut = tracer({ id: '', nom: '', elements }, cat).poses.filter((p) => p.z > 1).length
  const appuis = (inv['pilier'] ?? 0) + (inv[PILIER_TUNNEL] ?? 0) - dejaHaut
  if (appuis < bosses) return null
  // Une bosse ne fait que prendre des places de tunnel : s'il en manque déjà, rien ne sert de chercher (issue 865).
  const tunnels = voulu[PILIER_TUNNEL] ?? 0
  const bon = (els: Element[]) => {
    const c: Circuit = { id: '', nom: '', elements: els }
    // La voie qui passe sous un pont ne se soulève pas : elle toucherait celle du dessus.
    return !seCroise(c, cat, LARGEUR_VOIE) && !pilierSurVoie(c, cat, LARGEUR_VOIE) && (tunnels === 0 || contient(c, cat, PILIER_TUNNEL, tunnels) >= tunnels)
  }
  if (tunnels > 0 && contient({ id: '', nom: '', elements }, cat, PILIER_TUNNEL, tunnels) < tunnels) return null
  // Écartées, les bosses hachent les lignes droites ; quand il en faut trop pour cela, on les serre.
  for (const ordre of ['ecartees', 'reparties', 'serrees'] as const) {
    // D'un trait, vérifié à la fin : c'est presque toujours bon, et bien plus court que de tout remesurer à chaque bosse.
    const vite = poserLesBosses(elements, cat, bosses, appuis, tunnels, { ordre, prudent: false }, bon)
    if (!vite) continue
    const avec = bon(vite) ? vite : poserLesBosses(elements, cat, bosses, appuis, tunnels, { ordre, prudent: true }, bon)
    if (avec) return avec
  }
  return null
}

function poserLesBosses(elements: Element[], cat: Catalogue, bosses: number, appuis: number, tunnels: number, { ordre, prudent }: Facon, bon: (e: Element[]) => boolean): Element[] | null {
  // Une droite au sommet demande deux appuis ; quand ils sont comptés, les deux rampes se joignent sur un seul.
  let avecSommet = ordre === 'serrees' ? 0 : Math.min(bosses, appuis - bosses)
  let courant = elements
  const abris = tunnels > 0 ? placesDeTunnel(elements, cat) : null
  for (let k = 0; k < bosses; k++) {
    let choisie: Element[] | null = null
    for (const n of avecSommet > 0 ? [3, 2] : [2]) {
      const ici = places(courant, cat, n)
      // Réparties le long de la voie plutôt que serrées sur la première ligne droite.
      const debut = ordre === 'serrees' ? 0 : Math.floor((ici.length * k) / bosses)
      const tour = [...ici.slice(debut), ...ici.slice(0, debut)]
      const rangees = ordre === 'ecartees' ? tour.map((i) => ({ i, plat: platAutour(courant, cat, i, n) })).sort((a, b) => b.plat - a.plat).map(({ i }) => i) : tour
      for (const i of rangees) {
        if (abris && abris.avec(i, n) < tunnels) continue
        const essai = [...courant.slice(0, i), MONTE, ...courant.slice(i + 1, i + n - 1), DESCEND, ...courant.slice(i + n)]
        if (prudent && !bon(essai)) continue
        choisie = essai
        abris?.poser(i, n)
        break
      }
      if (choisie) {
        if (n === 3) avecSommet--
        break
      }
    }
    if (!choisie) return null
    courant = choisie
  }
  return courant
}

/** Les ponts d'un circuit : ceux sous lesquels une voie passe, et les bosses, au-dessus du sol nu. */
export function compterPonts(c: Circuit, cat: Catalogue, largeur: number): { enjambent: number; bosses: number } {
  const n = c.elements.length
  const points = echantillonner(c, cat, largeur / 2)
  const compte = { enjambent: 0, bosses: 0 }
  c.elements.forEach((e, debut) => {
    if (e.piece !== 'rampe' || (e.sens ?? 1) !== 1) return
    const pont = new Set([debut])
    for (let k = 1; k < n; k++) {
      const i = (debut + k) % n
      pont.add(i)
      if (c.elements[i]!.piece === 'rampe') break
    }
    const hauts = points.filter((p) => pont.has(p.element) && p.z > 1)
    const auSol = points.filter((p) => p.z <= 1 && !pont.has(p.element) && !pont.has((p.element + 1) % n) && !pont.has((p.element + n - 1) % n))
    compte[hauts.some((h) => auSol.some((p) => Math.hypot(p.x - h.x, p.y - h.y) < largeur)) ? 'enjambent' : 'bosses']++
  })
  return compte
}

/** « 2 ponts enjambent la voie, 3 sont des bosses : rien ne passe dessous. » Un seul pont se voit sans qu'on le dise. */
export function direPonts({ enjambent, bosses }: { enjambent: number; bosses: number }): string | null {
  if (enjambent + bosses < 2) return null
  if (bosses === 0) return `Les ${enjambent} ponts enjambent la voie.`
  if (enjambent === 0) return `Les ${bosses} ponts sont des bosses : rien ne passe dessous.`
  return `${enjambent > 1 ? `${enjambent} ponts enjambent` : '1 pont enjambe'} la voie, ${bosses > 1 ? `${bosses} sont des bosses` : '1 est une bosse'} : rien ne passe dessous.`
}
