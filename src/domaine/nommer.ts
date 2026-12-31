import type { Circuit } from './circuit'
import { trouver } from './montes'
import { nomPropre } from './partage'
import { NOM_MAX, type Favori } from './sauvegarde'

/** Le nom d'un circuit gardé se change ; ses rails, ses dates, ses décors et sa place ne bougent pas. */

/** Combien de caractères le champ accepte : quarante, comme à l'atelier, ou la longueur d'un nom déjà plus long, venu d'un lien. */
export const longueurDuNom = (nom: string) => Math.max(NOM_MAX, Array.from(nom).length)

/** Renomme ce circuit gardé. La liste revient telle quelle s'il n'est pas gardé, si rien n'est écrit, ou si le nom est le même. */
export function renommer(favoris: Favori[], circuit: Circuit, saisi: string): Favori[] {
  const garde = trouver(favoris, circuit)
  if (!garde) return favoris
  const nom = nomPropre(saisi, longueurDuNom(garde.circuit.nom))
  if (nom === '' || nom === garde.circuit.nom) return favoris
  return favoris.map((f) => (f === garde ? { ...f, circuit: { ...f.circuit, nom } } : f))
}

const cle = (nom: string) => nom.toLocaleLowerCase('fr')

/** Un autre circuit gardé porte déjà ce nom. C'est permis (plusieurs idées s'appellent « Le carré »), mais cela se dit. */
export function nomPartage(favoris: Favori[], circuit: Circuit): boolean {
  const garde = trouver(favoris, circuit)
  return garde !== undefined && favoris.some((f) => f !== garde && cle(f.circuit.nom) === cle(garde.circuit.nom))
}

/** Le circuit sous le nom qu'on lui a donné, s'il est gardé : ouvert depuis les idées, il porterait celui du solveur. */
export function avecSonNom(favoris: Favori[], circuit: Circuit): Circuit {
  const nom = trouver(favoris, circuit)?.circuit.nom ?? circuit.nom
  return nom === circuit.nom ? circuit : { ...circuit, nom }
}
