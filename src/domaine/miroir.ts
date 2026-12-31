/**
 * Le même circuit, retourné comme dans un miroir : ce qui tournait à gauche tourne à droite.
 *
 * Les rails d'Ikea se posent sur leurs deux faces : une courbe, une droite, une rampe servent dans les deux sens. Les
 * boutons et les creux restent en face les uns des autres, puisque le chemin se parcourt dans le même ordre. Deux
 * pièces ne se retournent pas : l'aiguillage à gauche devient un aiguillage à droite, et l'inverse. C'est la seule
 * chose que le miroir change à la liste des pièces.
 */
import { poserDansLaPiece } from './autour'
import type { Catalogue, Circuit, Element } from './circuit'
import type { Avancement } from './montage'
import { decoder, encoder } from './partage'
import type { Inventaire } from './pieces'
import type { Piece, PoseCircuit } from './piece'
import type { Rangement } from './rangement'
import { debutDeRotation, MIROIR, RETOUR } from './signature'
import { manquantes } from './validation'

const traduire = (s: string, table: Record<string, string>) => [...s].map((x) => table[x] ?? x).join('')
const rotation = (s: string) => {
  const i = debutDeRotation(s)
  return s.slice(i) + s.slice(0, i)
}

export function enMiroir(elements: readonly Element[]): Element[] {
  return elements.map((e) => {
    const code = encoder({ id: '', nom: '', elements: [e] })
    return decoder(MIROIR[code] ?? code)?.[0] ?? { ...e }
  })
}

const retournes = new WeakMap<Circuit, Circuit>()

/** Le même circuit retourné, sous le même nom ; toujours le même objet pour le même circuit. */
export function retourner(c: Circuit): Circuit {
  const deja = retournes.get(c)
  if (deja) return deja
  const neuf = { ...c, elements: enMiroir(c.elements) }
  retournes.set(c, neuf)
  return neuf
}

/** Deux circuits de même forme, tournés du même côté : seuls le rail de départ et le sens de parcours peuvent changer. */
export function memeCote(a: Circuit, b: Circuit): boolean {
  const code = encoder(a)
  const autre = rotation(encoder(b))
  return autre === rotation(code) || autre === rotation(traduire([...code].reverse().join(''), RETOUR))
}

/** Vrai si le miroir redonne le même circuit, à un tour sur lui-même près : un rond, un ovale. Le retourner ne changerait rien. */
export const pareilEnMiroir = (c: Circuit): boolean => memeCote(c, retourner(c))

const lettresEnMiroir = (code: string) => traduire(code, MIROIR)
/** Les rangs des pièces ne changent pas : on en est au même rail, avec les mêmes introuvables. */
export const montageEnMiroir = (a: Avancement): Avancement => ({ ...a, circuit: lettresEnMiroir(a.circuit), ...(a.adapte ? { adapte: lettresEnMiroir(a.adapte) } : {}) })

/** Les deux seules sortes que le miroir échange. */
const AUTRE_COTE: Record<string, string> = { 'aiguillage-gauche': 'aiguillage-droit', 'aiguillage-droit': 'aiguillage-gauche' }
const sorteEnMiroir = (id: string) => AUTRE_COTE[id] ?? id
export const rangementEnMiroir = (r: Rangement): Rangement => ({
  ...r,
  circuit: lettresEnMiroir(r.circuit),
  ...(r.adapte ? { adapte: lettresEnMiroir(r.adapte) } : {}),
  ...(r.manque ? { manque: Object.fromEntries(Object.entries(r.manque).map(([id, n]) => [sorteEnMiroir(id), n])) } : {}),
  faits: r.faits.map(sorteEnMiroir),
})

/** Les pièces que la caisse n'a pas et que seul le miroir demande : au plus, des aiguillages de l'autre côté. */
export function manqueEnMiroir(c: Circuit, cat: Catalogue, inv: Inventaire): Inventaire {
  const avant = manquantes(c, cat, inv)
  return Object.fromEntries(Object.entries(manquantes(retourner(c), cat, inv)).flatMap(([id, n]) => (n > (avant[id] ?? 0) ? [[id, n - (avant[id] ?? 0)]] : [])))
}

/**
 * Où poser le circuit retourné, pour celui qui ne tient pas tel quel. Sans meuble, il n'y a rien à essayer : retourné,
 * il prend exactement la même place entre les murs.
 */
export function poserEnMiroir(c: Circuit, cat: Catalogue, piece: Piece, largeur: number): PoseCircuit | null {
  if (piece.meubles.length === 0 || pareilEnMiroir(c)) return null
  return poserDansLaPiece(retourner(c), cat, piece, largeur)
}
