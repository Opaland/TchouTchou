import { cotesValides } from './calibrage'
import { assainir } from './sauvegarde'

/**
 * Une sauvegarde abîmée : relue, elle rendrait moins que ce qu'elle contient. L'écrire de nouveau
 * effacerait pour de bon ce qui manque : il faut d'abord la mettre de côté.
 */

type Objet = Record<string, unknown>
const objet = (v: unknown): Objet | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Objet) : null)
const absent = (v: unknown) => v === undefined || v === null

/** Une liste dont la relecture a laissé des éléments en route, ou qui n'en est plus une. */
const ecourtee = (brut: unknown, sain: number) => !absent(brut) && (!Array.isArray(brut) || brut.length > sain)

const brouillonPerdu = (brut: unknown, sain: { elements: unknown[] } | null | undefined) =>
  !absent(brut) && (!sain || ecourtee(objet(brut)?.elements, sain.elements.length))

const compter = (v: unknown) => Object.values(objet(v) ?? {}).reduce<number>((n, liste) => n + (Array.isArray(liste) ? liste.length : 1), 0)

/** Le guide laissé en route : illisible, ou relu sans une pièce signalée ou sans l'échange de rails. */
function montagePerdu(brut: unknown, sain: { absentes: number[]; adapte?: string } | null) {
  if (absent(brut)) return false
  if (!sain) return true
  return ecourtee(objet(brut)?.absentes, sain.absentes.length) || (!absent(objet(brut)?.adapte) && !sain.adapte)
}

/** Le rangement en route : illisible, ou relu sans une case cochée, une pièce manquante ou l'échange de rails. */
function rangementPerdu(brut: unknown, sain: { faits: string[]; adapte?: string; manque?: object } | null) {
  if (absent(brut)) return false
  if (!sain) return true
  const o = objet(brut)
  return ecourtee(o?.faits, sain.faits.length) || (!absent(o?.adapte) && !sain.adapte) || (!absent(o?.manque) && compter(o?.manque) > compter(sain.manque))
}

const caissePerdue = (brut: unknown, sain: object) => !absent(brut) && (!objet(brut) || Object.entries(objet(brut)!).some(([id, q]) => q !== 0 && !(id in sain)))
const trainsPerdus = (brut: unknown) => !absent(brut) && (!objet(brut) || Object.values(objet(brut)!).some((n) => typeof n !== 'number'))

export function estAbime(texte: string): boolean {
  let brut: Objet | null
  try {
    brut = objet(JSON.parse(texte))
  } catch {
    return true
  }
  const o = objet(brut?.state)
  // Une autre version que la nôtre : l'application l'ignorerait tout entière.
  if (!o || (typeof brut!.version === 'number' && brut!.version !== 0)) return true
  const sain = assainir(o)
  if (caissePerdue(o.inventaire, sain.inventaire) || trainsPerdus(o.materiel)) return true
  if (ecourtee(o.autresCaisses, sain.autresCaisses.length)) return true
  if (sain.autresCaisses.some((c, i) => {
    const brute = objet((o.autresCaisses as unknown[])[i])
    return caissePerdue(brute?.inventaire, c.inventaire) || trainsPerdus(brute?.materiel)
  })) return true
  if (!absent(o.cotes) && !cotesValides(o.cotes)) return true
  if (montagePerdu(o.montage, sain.montage) || rangementPerdu(o.rangement, sain.rangement)) return true
  // « Je veux… » : une ligne à zéro ne demande rien, les autres doivent toutes revenir.
  if (!absent(o.voulu) && (!objet(o.voulu) || Object.entries(objet(o.voulu)!).some(([id, q]) => q !== 0 && !(id in sain.voulu)))) return true
  if (ecourtee(o.favoris, sain.favoris.length)) return true
  // Un drapeau « monté » illisible disparaîtrait avec ses dates.
  if (Array.isArray(o.favoris) && o.favoris.filter((f) => !absent(objet(f)?.monte)).length > sain.favoris.filter((f) => f.monte).length) return true
  if (!absent(o.piece) && (!sain.piece || ecourtee(objet(o.piece)?.meubles, sain.piece.meubles.length))) return true
  if (brouillonPerdu(o.brouillon, sain.brouillon) || brouillonPerdu(o.brouillonAvant, sain.brouillonAvant)) return true
  if (brouillonPerdu(objet(o.horsDefi)?.brouillon, sain.horsDefi?.brouillon) || brouillonPerdu(objet(o.horsDefi)?.brouillonAvant, sain.horsDefi?.brouillonAvant)) return true
  if (ecourtee(o.essais, sain.essais.length) || ecourtee(o.ecartes, sain.ecartes.length)) return true
  if (ecourtee(o.montesRetires, sain.montesRetires.length) || ecourtee(o.defisReussis, sain.defisReussis.length)) return true
  return !absent(o.decors) && (!objet(o.decors) || compter(o.decors) > compter(sain.decors))
}
