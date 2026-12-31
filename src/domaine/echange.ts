import { compter, longueurElement, tracer, type Catalogue, type Circuit, type Element } from './circuit'
import { blocs, degagement, PAIRES, recettes } from './equivalences'
import type { Inventaire } from './pieces'
import { defautsDeMontage, LARGEUR_VOIE } from './validation'

/**
 * « Je ne la trouve pas » : un rail manque, on en met d'autres à sa place, qui font la même
 * chose. Deux petites courbes font exactement une grande ; des droites font la même longueur
 * à 5 mm près, comme ailleurs dans l'application. Rien n'est proposé si la boucle ne se
 * referme plus, ni en haut d'un pont, où un joint de plus demanderait un pilier.
 * Les longueurs viennent des réglages : avec les rails Lillabo, deux longues ne valent pas
 * trois courtes ; avec les cotes Brio, si.
 */
export interface Echange {
  /** Rang du rail qu'on n'a pas. */
  rang: number
  /** Ce qu'on enlève : ce rail, parfois avec son voisin. */
  retirees: Element[]
  /** Ce qu'on pose à la place. */
  posees: Element[]
  /** Le circuit entier, une fois l'échange fait. */
  elements: Element[]
}

/** Les courbes de même rayon qui font, à une ou deux, le même virage que ces courbes-là. */
function virages(cat: Catalogue, retirees: Element[]): Element[][] {
  const types = retirees.map((e) => cat.get(e.piece))
  const rayon = types[0]?.rayon
  const sens = retirees[0]?.sens ?? 1
  if (types.some((p) => p?.genre !== 'courbe' || p.rayon !== rayon) || retirees.some((e) => (e.sens ?? 1) !== sens)) return []
  const angle = types.reduce((s, p) => s + (p?.angle ?? 0), 0)
  const autres = [...cat.values()].filter((p) => p.genre === 'courbe' && p.voie && p.rayon === rayon)
  const une = autres.filter((p) => p.angle === angle).map((p) => [{ piece: p.id, sens }])
  const deux = autres.filter((p) => (p.angle ?? 0) * 2 === angle).map((p) => [{ piece: p.id, sens }, { piece: p.id, sens }])
  return [...une, ...deux]
}

/** Les façons de poser des droites à la place de ces droites-là. */
function longueurs(cat: Catalogue, retirees: Element[]): Element[][] {
  if (retirees.some((e) => cat.get(e.piece)?.genre !== 'droite')) return []
  const cible = retirees.reduce((s, e) => s + longueurElement(e, cat), 0)
  const habillees = (r: string[]) => r.filter((id) => cat.get(id)?.habit !== undefined).length
  return recettes(blocs(cat), cible, '')
    .sort((a, b) => a.length - b.length || habillees(a) - habillees(b))
    .map((r) => r.map((piece) => ({ piece })))
}

/**
 * L'échange à proposer pour le rail de ce rang, ou `null`. Le rail est remplacé seul si l'on
 * peut ; sinon avec le suivant (deux petites courbes en une grande, deux droites en trois).
 * `inv` : la caisse ; vide, rien n'est proposé, on ne sait pas ce qui reste. `introuvables` :
 * les sortes déjà cherchées sans succès, qu'on ne repropose pas. `combiens` : le nombre de rails qu'on accepte d'enlever.
 */
export function proposerEchange(c: Circuit, cat: Catalogue, rang: number, inv: Inventaire, introuvables: ReadonlySet<string>, largeur = LARGEUR_VOIE, combiens: readonly number[] = [1, 2]): Echange | null {
  const piece = c.elements[rang]?.piece
  if (!piece) return null
  const { poses, fin } = tracer(c, cat)
  const auSol = (i: number) => (poses[i]?.z ?? 0) <= 1 && (poses[i + 1]?.z ?? fin.z) <= 1
  const rampe = (i: number) => cat.get(c.elements[(i + c.elements.length) % c.elements.length]?.piece ?? '')?.genre === 'rampe'
  const place = degagement(c.elements, cat, largeur)
  for (const combien of combiens) {
    const retirees = c.elements.slice(rang, rang + combien)
    // Creux et boutons s'emboîtent l'un dans l'autre : en enlever un seul laisserait l'autre sans partenaire.
    if (PAIRES.some((paire) => retirees.filter((e) => paire.includes(e.piece)).length % 2 !== 0)) continue
    if (retirees.length < combien || !retirees.every((_, i) => auSol(rang + i))) continue
    const reste = c.elements.filter((_, i) => i < rang || i >= rang + combien)
    const prises = compter({ ...c, elements: reste })
    for (const posees of [...virages(cat, retirees), ...longueurs(cat, retirees)]) {
      const besoin = compter({ ...c, elements: posees })
      if (Object.entries(besoin).some(([id, n]) => id === piece || introuvables.has(id) || n > (inv[id] ?? 0) - (prises[id] ?? 0))) continue
      // La route d'un passage à niveau ou la branche d'un aiguillage dépasse du rail : il leur faut de la place.
      if (posees.some((e) => cat.get(e.piece)?.habit) && (rampe(rang - 1) || rampe(rang + combien) || !place(rang))) continue
      const elements = [...c.elements.slice(0, rang), ...posees, ...c.elements.slice(rang + combien)]
      if (defautsDeMontage({ ...c, elements }, cat, largeur).length > 0) continue
      return { rang, retirees, posees, elements }
    }
  }
  return null
}

/**
 * « Je ne l’ai pas », sur la liste des pièces : comme `proposerEchange`, et pour la seconde pièce d'une paire
 * (le Y à un bouton), qui ne s'enlève qu'avec la première, l'échange part de celle-ci. `etape` : le nombre de
 * rails déjà posés, qu'on ne reprend pas.
 */
export function echangeSansElle(c: Circuit, cat: Catalogue, rang: number, inv: Inventaire, introuvables: ReadonlySet<string>, etape: number, largeur = LARGEUR_VOIE): Echange | null {
  const ici = proposerEchange(c, cat, rang, inv, introuvables, largeur)
  if (ici) return ici
  const id = c.elements[rang]?.piece
  const avant = c.elements[rang - 1]?.piece
  if (!id || !avant || rang - 1 < etape || !PAIRES.some((p) => p[0] === avant && p[1] === id)) return null
  return proposerEchange(c, cat, rang - 1, inv, new Set([...introuvables, id]), largeur)
}

/**
 * « Je ne la trouve pas », dans le guide : comme `proposerEchange`, et sinon avec le rail d'avant, déjà posé, que l'enfant
 * reprend (`rang` de l'échange vaut alors un de moins). La seconde petite courbe se remplace ainsi avec la première par une
 * grande ; la seconde mini-droite et le Y à un bouton, qui ne vont qu'à deux, avec leur partenaire.
 */
export function echangeAuGuide(c: Circuit, cat: Catalogue, rang: number, inv: Inventaire, introuvables: ReadonlySet<string>, largeur = LARGEUR_VOIE): Echange | null {
  const ici = proposerEchange(c, cat, rang, inv, introuvables, largeur)
  const id = c.elements[rang]?.piece
  if (ici || !id || rang === 0) return ici
  return proposerEchange(c, cat, rang - 1, inv, new Set([...introuvables, id]), largeur, [2])
}

/** Les sortes dont le circuit adapté se passe en partie : on ne les avait pas, on ne les repropose pas. */
export function ecartees(original: Circuit, adapte: Circuit): string[] {
  return Object.keys(remplacees(original, adapte))
}

/** Les rails du circuit remplacés par d'autres, et combien. */
export function remplacees(original: Circuit, adapte: Circuit): Inventaire {
  const apres = compter(adapte)
  return Object.fromEntries(Object.entries(compter(original)).flatMap(([id, n]) => (n > (apres[id] ?? 0) ? [[id, n - (apres[id] ?? 0)]] : [])))
}

/** Où en est un montage : le rang du rail à poser, et ceux qu'on n'a pas trouvés. */
interface OuEnEst {
  etape: number
  absentes: number[]
  appui?: true
  sansAppui?: number[]
}

/**
 * « Remettre les rails d'origine » en cours de montage : les mêmes rails posés, comptés dans le circuit d'origine. Avant le
 * premier rail échangé et après le dernier, rien ne bouge que les rangs ; entre les deux, on repart du premier échangé.
 */
export function sansEchanges(original: readonly Element[], adapte: readonly Element[], ou: OuEnEst): OuEnEst {
  const pareils = (a?: Element, b?: Element) => a !== undefined && b !== undefined && a.piece === b.piece && (a.sens ?? 1) === (b.sens ?? 1)
  const court = Math.min(original.length, adapte.length)
  let debut = 0
  while (debut < court && pareils(original[debut], adapte[debut])) debut++
  let fin = 0
  while (fin < court - debut && pareils(original.at(-1 - fin), adapte.at(-1 - fin))) fin++
  const decale = original.length - adapte.length
  const apres = adapte.length - fin
  const suivre = (rangs: number[]) => rangs.flatMap((r) => (r < debut ? [r] : r >= apres && ou.etape >= apres ? [r + decale] : []))
  const garde = ou.etape < debut || ou.etape >= apres
  return {
    etape: ou.etape < debut ? ou.etape : garde ? ou.etape + decale : debut,
    absentes: suivre(ou.absentes),
    ...(garde && ou.appui ? { appui: true as const } : {}),
    ...(ou.sansAppui ? { sansAppui: suivre(ou.sansAppui) } : {}),
  }
}
