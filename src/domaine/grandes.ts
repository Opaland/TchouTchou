/**
 * Les pièces que la fabrique de formes ne sait pas placer : le grand pont, la
 * très grande droite, les deux Y ensemble et la plaque tournante (elle y va
 * aussi à la place d'une droite courte, `equivalences.ts`). On les fait entrer après
 * coup, en changeant des droites d'un circuit déjà fermé, de deux façons :
 *
 * - au même endroit, quand les morceaux tombent à la bonne longueur (le grand
 *   pont et une très petite droite à la place de deux droites courtes) ;
 * - sinon sur deux côtés qui se font face, l'un allongé d'autant que l'autre :
 *   la boucle se referme comme avant.
 *
 * Les cotes sont celles du catalogue et l'écart reste dans ce que `valider`
 * accepte : rien n'est arrondi en faveur du circuit.
 */
import { tracer, type Catalogue, type Element } from './circuit'
import { blocs, degagement, recettes } from './equivalences'
import type { Inventaire } from './pieces'
import { LARGEUR_VOIE, pilierSurVoie, seCroise, seRejoignent } from './validation'

/** Ce qu'on fait entrer, chaque groupe d'un seul tenant. */
export const GRANDES: string[][] = [['grand-pont'], ['droite-240'], ['aiguillage-y-boutons', 'aiguillage-y'], ['plaque-tournante']]

/** Écart de longueur entre deux côtés opposés que les joints absorbent : la fermeture se revérifie ensuite. */
const JEU_FACE = 7.5
/** Essais de fermeture par circuit : au-delà, cette forme ne s'y prête pas. */
const ESSAIS = 6

/** Des droites qui se suivent : une ou deux pièces, et le cap qu'elles tiennent. */
interface Morceau {
  debut: number
  n: number
  longueur: number
  cap: number
}

const angle = (a: number) => ((a % 360) + 360) % 360

/** Les droites nues posées au sol, hors des abords d'une rampe : les seules qu'on ose changer. */
function morceaux(elements: Element[], cat: Catalogue): Morceau[] {
  const n = elements.length
  const { poses } = tracer({ id: '', nom: '', elements }, cat)
  const grosses = new Set(GRANDES.flat())
  const nue = (i: number) => {
    const p = cat.get(elements[i]!.piece)
    const rampe = (k: number) => elements[(k + n) % n]!.piece === 'rampe'
    return p?.genre === 'droite' && !p.habit && !grosses.has(p.id) && (poses[i]?.z ?? 0) <= 1 && !rampe(i - 1) && !rampe(i + 1)
  }
  const long = (i: number) => cat.get(elements[i]!.piece)?.longueur ?? 0
  const sortie: Morceau[] = []
  for (let i = 0; i < n; i++) {
    if (!nue(i)) continue
    const cap = angle(poses[i]!.cap)
    sortie.push({ debut: i, n: 1, longueur: long(i), cap })
    if (i + 1 < n && nue(i + 1)) sortie.push({ debut: i, n: 2, longueur: long(i) + long(i + 1), cap })
  }
  return sortie
}

/**
 * Le circuit avec ce groupe en plus, pris dans ce qui reste de la caisse ; `null` si aucune droite ne peut lui céder
 * la place sans ouvrir la boucle, la faire se chevaucher ou gêner un pilier.
 */
export function agrandir(elements: Element[], inv: Inventaire, cat: Catalogue, groupe: string[]): Element[] | null {
  const stock: Inventaire = { ...inv }
  for (const e of elements) stock[e.piece] = (stock[e.piece] ?? 0) - 1
  if (groupe.some((id) => (stock[id] ?? 0) < groupe.filter((x) => x === id).length)) return null
  const longueur = (ids: string[]) => ids.reduce((s, id) => s + (cat.get(id)?.longueur ?? 0), 0)
  const ajout = longueur(groupe)
  if (ajout <= 0) return null

  // De quoi compléter : les droites sans dessin qui dépasse, et les grandes elles-mêmes.
  const liste = blocs(cat).filter((b) => b.pieces.every((id) => !cat.get(id)?.habit || id === 'grand-pont'))
  const memo = new Map<number, string[][]>()
  const facons = (cible: number, jeu: number) => {
    const cle = Math.round(cible * 4 + jeu)
    let r = memo.get(cle)
    if (!r) memo.set(cle, (r = recettes(liste, cible, '', jeu)))
    return r
  }
  const rendues = (ms: Morceau[]) => {
    const s = { ...stock }
    for (const m of ms) for (const e of elements.slice(m.debut, m.debut + m.n)) s[e.piece] = (s[e.piece] ?? 0) + 1
    for (const id of groupe) s[id] = (s[id] ?? 0) - 1
    return s
  }
  const suffit = (r: string[], s: Inventaire) => r.every((id) => (s[id] ?? 0) >= r.filter((x) => x === id).length)

  let essais = 0
  const essayer = (changes: Array<{ m: Morceau; pieces: string[] }>): Element[] | null => {
    let sortie = elements
    for (const { m, pieces } of [...changes].sort((a, b) => b.m.debut - a.m.debut)) {
      sortie = [...sortie.slice(0, m.debut), ...pieces.map((piece) => ({ piece })), ...sortie.slice(m.debut + m.n)]
    }
    essais++
    const c = { id: '', nom: '', elements: sortie }
    const { ecart } = tracer(c, cat)
    if (!seRejoignent(ecart.distance) || seCroise(c, cat, LARGEUR_VOIE) || pilierSurVoie(c, cat, LARGEUR_VOIE)) return null
    // Une pièce qui dépasse du rail ne se pose ni contre une autre voie ni sous le pont : celle qu'on ajoute, et
    // celles qui étaient déjà là, que les côtés allongés ont pu rapprocher.
    const libre = degagement(sortie, cat, LARGEUR_VOIE)
    return sortie.every((e, i) => !cat.get(e.piece)?.habit || libre(i)) ? sortie : null
  }

  const tous = morceaux(elements, cat)
  // 1. Au même endroit.
  for (const m of tous) {
    if (essais >= ESSAIS) return null
    const reste = m.longueur - ajout
    const s = rendues([m])
    const complement = Math.abs(reste) <= JEU_FACE ? [] : reste > 0 ? facons(reste, 5).find((r) => suffit(r, s)) : undefined
    if (!complement) continue
    const sortie = essayer([{ m, pieces: [...groupe, ...complement] }])
    if (sortie) return sortie
  }
  // 2. Sur deux côtés qui se font face, en changeant le moins de droites possible.
  const paires = tous
    .flatMap((a) => tous.filter((b) => Math.abs(angle(a.cap - b.cap) - 180) < 0.5 && (a.debut + a.n <= b.debut || b.debut + b.n <= a.debut)).map((b) => [a, b] as const))
    .sort((x, y) => x[0].n + x[1].n - (y[0].n + y[1].n))
  for (const [a, b] of paires) {
    if (essais >= ESSAIS) return null
    const cible = b.longueur + ajout - a.longueur
    if (cible <= 0) continue
    const s = rendues([a, b])
    const enFace = facons(cible, JEU_FACE).find((r) => suffit(r, s))
    if (!enFace) continue
    const sortie = essayer([
      { m: a, pieces: groupe },
      { m: b, pieces: enFace },
    ])
    if (sortie) return sortie
  }
  return null
}
