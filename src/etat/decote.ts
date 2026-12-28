import { useRefus } from './refus'

/**
 * Les sauvegardes abîmées mises de côté : avant d'écrire par-dessus un texte qui rendrait moins que
 * ce qu'il contient, on le copie à côté, sous le nom de sa place suivi de « -abime ».
 */

export const nomDeCopie = (nom: string, n: number) => `${nom}-abime${n > 1 ? `-${n}` : ''}`

const lire = (nom: string): string | null => {
  try {
    return window.localStorage.getItem(nom)
  } catch {
    return null
  }
}

/** Les copies mises de côté pour une place, de la plus ancienne à la plus récente. */
export function copiesAbimees(nom: string): string[] {
  const copies: string[] = []
  for (let c = lire(nomDeCopie(nom, 1)); c !== null; c = lire(nomDeCopie(nom, copies.length + 1))) copies.push(c)
  return copies
}

/** La clé d'analyse n'entre dans aucune copie. */
export const sansCle = (texte: string) => texte.replace(/sk-ant-[A-Za-z0-9_-]+/g, '(clé retirée)')

/** Copie un texte à côté, une seule fois. Faux : la copie n'a pas pu se faire, il ne faut rien écrire. */
export function mettreDeCote(nom: string, texte: string): boolean {
  const copie = sansCle(texte)
  const copies = copiesAbimees(nom)
  if (copies.includes(copie)) return true
  try {
    window.localStorage.setItem(nomDeCopie(nom, copies.length + 1), copie)
    return true
  } catch {
    useRefus.setState({ refuse: true })
    return false
  }
}

type Objet = Record<string, unknown>
export const objet = (v: unknown): Objet | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Objet) : null)

/**
 * À appeler avant d'écrire à la place `nom` : si ce qui s'y trouve ne se lit pas, ou pas en entier
 * (`abime`), il est d'abord mis de côté. Faux : il ne faut rien écrire.
 */
export function preserverAvant(nom: string, abime: (lu: unknown) => boolean): boolean {
  const texte = lire(nom)
  if (texte === null) return true
  let perdu: boolean
  try {
    perdu = abime(JSON.parse(texte))
  } catch {
    perdu = true
  }
  return !perdu || mettreDeCote(nom, texte)
}
