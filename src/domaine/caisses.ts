import { MATERIEL_VIDE } from './materiel'
import { CAISSES_MAX, numeroLibre, type CaisseRangee, type Donnees } from './sauvegarde'

/**
 * Plusieurs caisses : l'une est ouverte (ses rails sont ceux de l'état), les autres sont rangées à côté.
 * Chacune a ses rails, ses trains et son « Annuler » ; les circuits gardés, la pièce et les réglages servent à toutes.
 */

export type Caisses = Pick<Donnees, 'idCaisse' | 'nomCaisse' | 'inventaire' | 'materiel' | 'autresCaisses'> & Pick<CaisseRangee, 'avant' | 'materielAvant' | 'plusAvant'>

export const CLES_CAISSES = ['idCaisse', 'nomCaisse', 'inventaire', 'materiel', 'avant', 'materielAvant', 'plusAvant', 'autresCaisses'] as const

export const nomVisible = (nom: string) => nom || 'Ma caisse'

const parNumero = (a: { id: number }, b: { id: number }) => a.id - b.id

/** Toutes les caisses, l'ouverte comprise, toujours dans le même ordre : passer de l'une à l'autre ne les déplace pas. */
export function toutes(s: Caisses): CaisseRangee[] {
  const { idCaisse: id, nomCaisse: nom, inventaire, materiel, avant, materielAvant, plusAvant } = s
  return [{ id, nom, inventaire, materiel, avant, materielAvant, plusAvant }, ...s.autresCaisses].sort(parNumero)
}

/** Ouvre la caisse `id` parmi celles-ci et range les autres ; la première si elle n'y est pas. */
export function ouvrirParmi(caisses: CaisseRangee[], id: number): Caisses {
  const o = caisses.find((c) => c.id === id) ?? caisses[0]!
  return {
    idCaisse: o.id, nomCaisse: o.nom, inventaire: o.inventaire, materiel: o.materiel, avant: o.avant, materielAvant: o.materielAvant, plusAvant: o.plusAvant,
    autresCaisses: caisses.filter((c) => c !== o).sort(parNumero),
  }
}

/** Une caisse vide, numérotée après toutes les autres. Le numéro vient de l'heure : deux onglets n'en font pas deux pareils. */
export function caisseNeuve(caisses: CaisseRangee[], nom: string, maintenant: number): CaisseRangee {
  const id = numeroLibre(new Set(caisses.map((c) => c.id)), Math.max(maintenant, ...caisses.map((c) => c.id + 1)))
  return { id, nom, inventaire: {}, materiel: MATERIEL_VIDE, avant: null, materielAvant: null, plusAvant: [] }
}

const cle = (nom: string) => nomVisible(nom.trim()).toLocaleLowerCase('fr')

/** Une autre caisse que `sauf` porte déjà ce nom : dans la liste, on ne les distinguerait plus. */
export const nomPris = (caisses: CaisseRangee[], nom: string, sauf?: number) => caisses.some((c) => c.id !== sauf && cle(c.nom) === cle(nom))

/** « Caisse reçue », puis « Caisse reçue 2 »… */
export function nomLibre(caisses: CaisseRangee[], base: string, premier = 1): string {
  for (let n = premier; ; n++) {
    const nom = n === 1 ? base : `${base} ${n}`
    if (!nomPris(caisses, nom)) return nom
  }
}

/** Les mêmes caisses, au même contenu, quelle que soit celle qui est ouverte. */
export function memesCaisses(a: CaisseRangee[], b: CaisseRangee[]): boolean {
  return a.length === b.length && a.every((c, i) => c.id === b[i]!.id && c.nom === b[i]!.nom && c.inventaire === b[i]!.inventaire && c.materiel === b[i]!.materiel)
}

/** Ajoute à ces caisses celles d'une sauvegarde relue : `unir` réunit deux caisses de même numéro, rien n'est retiré. `sansPlace` : combien n'entrent pas. */
export function completerCaisses(ici: CaisseRangee[], lues: CaisseRangee[], unir: (ici: CaisseRangee, lue: CaisseRangee) => CaisseRangee): { caisses: CaisseRangee[]; sansPlace: number } {
  const r = [...ici]
  let sansPlace = 0
  for (const lue of lues) {
    const i = r.findIndex((c) => c.id === lue.id)
    if (i >= 0) r[i] = unir(r[i]!, lue)
    else if (r.length < CAISSES_MAX) r.push({ ...lue, nom: nomPris(r, lue.nom) ? nomLibre(r, nomVisible(lue.nom)) : lue.nom, avant: null, materielAvant: null, plusAvant: [] })
    else sansPlace++
  }
  return { caisses: r.sort(parNumero), sansPlace }
}

type Brut = Record<string, unknown>
const pareil = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Les caisses telles qu'elles sont écrites sur l'appareil, pas encore relues. */
function decouper(e: Brut): { ouverte: unknown; caisses: Map<unknown, Brut> } {
  const ouverte = e.idCaisse ?? 1
  const une = (c: Brut, id: unknown, nom: unknown): Brut => ({ id, nom, inventaire: c.inventaire, materiel: c.materiel, avant: c.avant, materielAvant: c.materielAvant, plusAvant: c.plusAvant })
  const autres = Array.isArray(e.autresCaisses) ? (e.autresCaisses as Array<Brut | null>).filter((c) => c !== null && typeof c === 'object') : []
  return { ouverte, caisses: new Map([...autres.map((c) => [c!.id, une(c!, c!.id, c!.nom)] as const), [ouverte, une(e, ouverte, e.nomCaisse)] as const]) }
}

function recoller(ouverte: unknown, caisses: Map<unknown, Brut>): Brut {
  const rangees = [...caisses.values()].sort((a, b) => Number(a.id) - Number(b.id))
  const o = caisses.get(ouverte) ?? rangees[0]!
  return {
    idCaisse: o.id, nomCaisse: o.nom, inventaire: o.inventaire, materiel: o.materiel, avant: o.avant, materielAvant: o.materielAvant, plusAvant: o.plusAvant,
    autresCaisses: rangees.filter((c) => c !== o),
  }
}

/**
 * Deux onglets partis des mêmes caisses, `depart` : chaque caisse prend la valeur de l'autre onglet si elle n'a pas
 * bougé ici. Une caisse créée d'un côté reste ; supprimée d'un côté mais changée de l'autre, elle reste aussi.
 */
export function reunirCaisses(depart: Brut, ici: Brut, ailleurs: Brut): Brut {
  const [d, i, a] = [decouper(depart), decouper(ici), decouper(ailleurs)]
  const uni = new Map<unknown, Brut>()
  for (const id of new Set([...i.caisses.keys(), ...a.caisses.keys()])) {
    const [avant, mienne, sienne] = [d.caisses.get(id), i.caisses.get(id), a.caisses.get(id)]
    const gardee = pareil(mienne, avant) ? sienne : (mienne ?? (pareil(sienne, avant) ? undefined : sienne))
    if (gardee) uni.set(id, gardee)
  }
  // Deux caisses, chacune supprimée d'un côté : il en reste toujours une.
  if (uni.size === 0) uni.set(i.ouverte, i.caisses.get(i.ouverte)!)
  return recoller(i.ouverte === d.ouverte ? a.ouverte : i.ouverte, uni)
}

/** Après cette réunion : ce qui vient de `ailleurs` n'est plus un changement d'ici, le reste l'est toujours par rapport à `depart`. */
export function departApres(depart: Brut, uni: Brut, ailleurs: Brut): Brut {
  const [d, u, a] = [decouper(depart), decouper(uni), decouper(ailleurs)]
  const r = new Map<unknown, Brut>()
  for (const id of new Set([...d.caisses.keys(), ...u.caisses.keys(), ...a.caisses.keys()])) {
    const c = pareil(u.caisses.get(id), a.caisses.get(id)) ? a.caisses.get(id) : d.caisses.get(id)
    if (c) r.set(id, c)
  }
  return r.size === 0 ? depart : recoller(u.ouverte === a.ouverte ? a.ouverte : d.ouverte, r)
}
