/**
 * Un profil par enfant (issue 17), pour les fratries : la couleur de sa locomotive, qui est aussi son nom, et les circuits
 * qu'il garde. Ni prénom ni photo : rien ne dit qui est l'enfant, et tout reste sur l'appareil.
 */

/** Aucune n'est une couleur de la légende des hauteurs : sur la voie, le rouge veut dire « tout en haut ». */
export const COULEURS = [
  { id: 'vert', nom: 'Vert', teinte: '#1d7a34' },
  { id: 'violet', nom: 'Violet', teinte: '#7b3fa8' },
  { id: 'rose', nom: 'Rose', teinte: '#d93f87' },
  { id: 'jaune', nom: 'Jaune', teinte: '#f2c200' },
] as const

export type CouleurProfil = (typeof COULEURS)[number]['id']

export const teinteDe = (profil: CouleurProfil | null | undefined): string | undefined => COULEURS.find((c) => c.id === profil)?.teinte

/** Des couleurs connues, une fois chacune, dans l'ordre des profils. */
export function assainirProfils(v: unknown): CouleurProfil[] {
  return Array.isArray(v) ? COULEURS.map((c) => c.id).filter((id) => v.includes(id)) : []
}

/** Ce qu'il faut d'un circuit gardé pour savoir à qui il est. */
interface Garde {
  pour?: CouleurProfil[]
  sauf?: CouleurProfil[]
}

/**
 * Les profils qui ont ce circuit dans leur boîte. Sans marque (tout ce qui a été gardé avant les profils), ou marqué pour
 * des profils retirés seulement : tous, sauf ceux qui l'ont lâché depuis. Un profil retiré garde ainsi sa marque, et
 * retrouve ses circuits s'il revient.
 */
export function proprietaires(f: Garde, profils: readonly CouleurProfil[]): CouleurProfil[] {
  const siens = profils.filter((p) => f.pour?.includes(p))
  return siens.length > 0 ? siens : profils.filter((p) => !f.sauf?.includes(p))
}

/** `profil` nul : « Tout le monde », qui voit tout. */
export const estA = (f: Garde, profil: CouleurProfil | null, profils: readonly CouleurProfil[]) => profil === null || proprietaires(f, profils).includes(profil)

const marquer = <F extends Garde>(favoris: F[], f: F, pour: CouleurProfil[], sauf: CouleurProfil[] = []) =>
  favoris.map((x) => {
    if (x !== f) return x
    const marque = { ...x, pour: assainirProfils(pour), sauf: assainirProfils(sauf) }
    if (marque.sauf.length === 0) delete (marque as Garde).sauf
    return marque
  })

/** Ce circuit entre dans la boîte de ce profil. `neuf` : il vient d'être gardé, il n'est qu'à lui. */
export function attribuer<F extends Garde>(favoris: F[], f: F, profil: CouleurProfil | null, profils: readonly CouleurProfil[], neuf: boolean): F[] {
  if (profil === null || (!neuf && estA(f, profil, profils))) return favoris
  if (neuf) return marquer(favoris, f, [profil])
  // Ceux qui le voyaient sans en être marqués le gardent.
  return marquer(favoris, f, [...(f.pour ?? []), ...proprietaires(f, profils), profil], f.sauf?.filter((p) => p !== profil))
}

/** « Ne plus garder » pour ce profil seul. `null` : personne d'autre ne le tient, il sort de la boîte pour de bon. */
export function lacher<F extends Garde>(favoris: F[], f: F, profil: CouleurProfil | null, profils: readonly CouleurProfil[]): F[] | null {
  if (profil === null) return null
  const autres = proprietaires(f, profils).filter((p) => p !== profil)
  // Les marques des profils retirés restent : ils retrouveront ce circuit s'ils reviennent.
  const partis = (f.pour ?? []).filter((p) => !profils.includes(p))
  if (autres.length > 0) return marquer(favoris, f, [...partis, ...autres], f.sauf)
  return partis.length > 0 ? marquer(favoris, f, partis, [...(f.sauf ?? []), ...profils]) : null
}
