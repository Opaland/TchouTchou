/**
 * La signature d'un circuit : sa forme, en lettres, quel que soit le rail de départ, le sens de parcours ou le
 * retournement en miroir. À part du solveur : les données gardées la relisent aussi.
 */
import type { Circuit } from './circuit'
import { lettre } from './partage'

// Les lettres absentes de ces tables (les droites ordinaires) restent ce qu'elles sont.
// En miroir, l'aiguillage à gauche devient l'aiguillage à droite.
export const MIROIR: Record<string, string> = { G: 'D', D: 'G', g: 'd', d: 'g', L: 'L', C: 'C', M: 'M', N: 'N', Y: 'y', y: 'Y', X: 'x', x: 'X', W: 'w', w: 'W' }
// Pris à l'envers, les pièces qui vont par deux s'échangent : les boutons restent vers l'avant.
export const RETOUR: Record<string, string> = { G: 'D', D: 'G', g: 'd', d: 'g', L: 'L', C: 'C', M: 'N', N: 'M', F: 'H', H: 'F', e: 'E', E: 'e', X: 'W', W: 'X', x: 'w', w: 'x' }

export const traduire = (s: string, table: Record<string, string>) => [...s].map((x) => table[x] ?? x).join('')

/**
 * Le rang où commence la plus petite rotation d'une suite, en un seul passage : essayer chaque départ coûtait
 * le carré de la longueur (issue 223). Deux départs se comparent ; quand l'un perd, tout ce qu'il a lu est écarté.
 */
export function debutDeRotation(s: ArrayLike<string>): number {
  const n = s.length
  let i = 0
  let j = 1
  let k = 0
  while (i < n && j < n && k < n) {
    const a = s[(i + k) % n]!
    const b = s[(j + k) % n]!
    if (a === b) {
      k++
      continue
    }
    if (a > b) i += k + 1
    else j += k + 1
    if (i === j) j++
    k = 0
  }
  return Math.min(i, j)
}

function plusPetiteRotation(s: string): string {
  const i = debutDeRotation(s)
  return s.slice(i) + s.slice(0, i)
}

function canonique(s: string): string {
  const retour = traduire([...s].reverse().join(''), RETOUR)
  return [s, traduire(s, MIROIR), retour, traduire(retour, MIROIR)].map(plusPetiteRotation).sort()[0] ?? s
}

/** La signature de chaque circuit déjà vu : avec une boîte pleine, chaque appui les demandait toutes de nouveau (issue 225). */
const connues = new WeakMap<Circuit, { elements: Circuit['elements']; cle: string }>()

/**
 * Signature identique pour deux circuits qui ne diffèrent que par le point de
 * départ, le sens de parcours ou un retournement en miroir.
 */
export function signature(c: Circuit): string {
  const deja = connues.get(c)
  if (deja?.elements === c.elements) return deja.cle
  const cle = canonique(c.elements.map(lettre).join(''))
  connues.set(c, { elements: c.elements, cle })
  return cle
}

const MINI: Record<string, string> = { e: 'E', E: 'e' }

/**
 * Une signature gardée sur l'appareil, remise à la règle d'aujourd'hui. Les anciennes lisaient les mini-droites à
 * l'envers sans les échanger : une suite qui commence par « deux boutons » vient de là, on l'échange. Sans
 * mini-droite, la signature ne change pas.
 */
export function resigner(cle: string): string {
  // Un croisement n'a qu'une mini-droite par boucle, et il est venu après : rien à échanger.
  if (/[XxWw]/.test(cle)) return cle
  const n = cle.length
  const debut = [...cle].findIndex((x, i) => x in MINI && !(cle[(i + n - 1) % n]! in MINI))
  if (debut < 0) return cle
  return canonique(cle[debut] === 'E' ? traduire(cle, MINI) : cle)
}
