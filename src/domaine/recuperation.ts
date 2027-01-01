import { completerCaisses, ouvrirParmi, toutes, type Caisses } from './caisses'
import type { Circuit } from './circuit'
import { CIRCUITS_DECORES_MAX } from './decor-pose'
import { ECARTES_MAX, estEcarte } from './ecartes'
import { COTES_DEFAUT, type Cotes, type Inventaire } from './pieces'
import { assainirProfils } from './profils'
import { DEFIS_MAX, FAVORIS_MAX, MEMOIRE_MAX, type Donnees, type Favori } from './sauvegarde'
import { signature } from './solveur'

/**
 * Reprendre ce qui peut l'être d'une sauvegarde abîmée : la refermer si elle est coupée, puis ajouter
 * ce qu'on y a relu à ce qu'il y a sur l'appareil, sans jamais rien en retirer.
 */

/** La clé d'analyse n'entre dans aucune copie. */
export const sansCle = (texte: string) => texte.replace(/sk-ant-[A-Za-z0-9_-]+/g, '(clé retirée)')

/**
 * Un texte coupé en route, refermé après sa dernière valeur entière ; `null` s'il n'y a rien à en tirer.
 * Une valeur n'est entière que suivie d'une virgule ou d'une fermeture : « 1 » peut être le début de « 16 ».
 * Un élément de liste entre entier ou pas du tout : un circuit privé de ses dernières pièces en serait un autre.
 */
export function reparer(texte: string): unknown {
  const ouverts: string[] = []
  let chaine = false
  let coupe: { fin: number; suite: string } | null = null
  const noter = (fin: number) => {
    const liste = ouverts.indexOf('[')
    if (liste >= 0 && ouverts.indexOf('{', liste) >= 0) return
    coupe = { fin, suite: ouverts.map((o) => (o === '{' ? '}' : ']')).reverse().join('') }
  }
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i]
    if (chaine) {
      if (c === '\\') i++
      else if (c === '"') chaine = false
    } else if (c === '"') chaine = true
    else if (c === '{' || c === '[') {
      ouverts.push(c)
      noter(i + 1)
    } else if (c === '}' || c === ']') {
      ouverts.pop()
      noter(i + 1)
    } else if (c === ',') noter(i)
  }
  const derniere = coupe as { fin: number; suite: string } | null
  if (!derniere) return null
  try {
    return JSON.parse(texte.slice(0, derniere.fin) + derniere.suite)
  } catch {
    return null
  }
}

/** Ce que l'appareil garde pour lui quand la sauvegarde en disait autre chose : il n'y a qu'une place. */
export type Reste = 'piece' | 'cotes' | 'atelier'

export interface Completion {
  donnees: Donnees
  reste: Reste[]
  /** Les circuits relus qui n'ont pas trouvé de place : la boîte est pleine. */
  sansPlace: number
  /** Les caisses relues qui n'ont pas trouvé de place : l'appareil en a déjà vingt. */
  caissesSansPlace: number
}

/** Pour chaque pièce, le plus grand des deux nombres : on ne sait pas lequel des deux a compté, on ne retire rien. */
function plusGrand<T extends Inventaire>(a: T, b: T): T {
  const r: Inventaire = { ...a }
  for (const [id, q] of Object.entries(b)) if (q > (r[id] ?? 0)) r[id] = q
  return r as T
}

const memesCotes = (a: Cotes, b: Cotes) => (Object.keys(COTES_DEFAUT) as Array<keyof Cotes>).every((c) => a[c] === b[c])

function ajouterFavoris(ici: Favori[], lus: Favori[]): { favoris: Favori[]; sansPlace: number } {
  const favoris = [...ici]
  let sansPlace = 0
  for (const f of lus) {
    const forme = signature(f.circuit)
    const deja = favoris.findIndex((x) => signature(x.circuit) === forme)
    if (deja >= 0) {
      const garde = favoris[deja]!
      // Déjà gardé : seule la marque « monté », si elle manquait, est à reprendre.
      if (f.monte && !garde.monte) favoris[deja] = { ...garde, monte: f.monte }
      // Gardé par un profil ici, par un autre dans la sauvegarde : aux deux.
      if (f.pour && garde.pour) {
        // Lâché par un profil : seulement si les deux le disent.
        const sauf = (garde.sauf ?? []).filter((p) => f.sauf?.includes(p))
        favoris[deja] = { ...favoris[deja]!, pour: assainirProfils([...garde.pour, ...f.pour]), sauf: sauf.length > 0 ? sauf : undefined }
      }
    } else if (favoris.length >= FAVORIS_MAX) sansPlace++
    else {
      // Deux circuits différents sous le même numéro : la relecture n'en garderait qu'un.
      let id = f.circuit.id
      for (let n = 2; favoris.some((x) => x.circuit.id === id); n++) id = `${f.circuit.id}-${n}`
      favoris.push({ ...f, circuit: { ...f.circuit, id } })
    }
  }
  return { favoris, sansPlace }
}

/** Les écartés d'ici d'abord ; un ancien fichier n'écarte pas un circuit qu'on garde. */
function ajouterEcartes(ici: Circuit[], lus: Circuit[], favoris: Favori[]): Circuit[] {
  const gardes = new Set(favoris.map((f) => signature(f.circuit)))
  const r = [...ici]
  for (const c of lus) if (!gardes.has(signature(c)) && !estEcarte(r, c) && r.length < ECARTES_MAX) r.push(c)
  return r
}

/** Les anciens d'abord : au-delà du fond, ce sont eux qui sortent, jamais ceux d'ici. */
const reunir = (lus: string[], ici: string[], max: number) => [...new Set([...lus.filter((x) => !ici.includes(x)), ...ici])].slice(-max)

/** Les caisses de même numéro se réunissent, les autres s'ajoutent. Un appareil encore vide prend celles du fichier telles quelles. */
function ajouterCaisses(ici: Donnees, lu: Donnees) {
  const liste = (d: Donnees) => toutes({ ...(d as Donnees & Partial<Caisses>), avant: null, materielAvant: null, plusAvant: [] })
  const vide = ici.autresCaisses.length === 0 && !ici.nomCaisse && Object.keys(ici.inventaire).length === 0 && Object.values(ici.materiel).every((n) => n === 0)
  const { caisses, sansPlace } = vide
    ? { caisses: liste(lu), sansPlace: 0 }
    : completerCaisses(liste(ici), liste(lu), (a, b) => ({ ...a, nom: a.nom || b.nom, inventaire: plusGrand(a.inventaire, b.inventaire), materiel: plusGrand(a.materiel, b.materiel), avant: null, materielAvant: null, plusAvant: [] }))
  const { idCaisse, nomCaisse, inventaire, materiel, autresCaisses } = ouvrirParmi(caisses, vide ? lu.idCaisse : ici.idCaisse)
  return { caisses: { idCaisse, nomCaisse, inventaire, materiel, autresCaisses }, sansPlace }
}

export function completer(ici: Donnees, lu: Donnees): Completion {
  const reste: Reste[] = []
  const { favoris, sansPlace } = ajouterFavoris(ici.favoris, lu.favoris)
  const { caisses, sansPlace: caissesSansPlace } = ajouterCaisses(ici, lu)

  if (ici.piece && lu.piece && JSON.stringify(ici.piece) !== JSON.stringify(lu.piece)) reste.push('piece')

  const mesurees = !memesCotes(ici.cotes, COTES_DEFAUT)
  if (mesurees && !memesCotes(lu.cotes, COTES_DEFAUT) && !memesCotes(ici.cotes, lu.cotes)) reste.push('cotes')

  // Pendant un défi, le circuit personnel attend à part : c'est lui qu'on complète.
  const perso = ici.horsDefi ? ici.horsDefi.brouillon : ici.brouillon
  const prendre = !perso?.elements.length && !!lu.brouillon?.elements.length
  if (perso?.elements.length && lu.brouillon?.elements.length && JSON.stringify(perso.elements) !== JSON.stringify(lu.brouillon.elements)) reste.push('atelier')
  const atelier = !prendre ? {} : ici.horsDefi ? { horsDefi: { ...ici.horsDefi, brouillon: lu.brouillon } } : { brouillon: lu.brouillon }

  // Les décors relus prennent les places libres, les plus récents d'abord ; sans place, rien n'entre et rien ne s'annonce.
  const libres = Math.max(0, CIRCUITS_DECORES_MAX - Object.keys(ici.decors).length)
  const relus = Object.entries(lu.decors).filter(([code]) => !Object.hasOwn(ici.decors, code))
  const decors = relus.slice(Math.max(0, relus.length - libres))

  return {
    donnees: {
      ...ici,
      ...atelier,
      ...caisses,
      cotes: mesurees ? ici.cotes : lu.cotes,
      favoris,
      profils: assainirProfils([...ici.profils, ...lu.profils]),
      piece: ici.piece ?? lu.piece,
      ecartes: ajouterEcartes(ici.ecartes, lu.ecartes, favoris),
      montesRetires: reunir(lu.montesRetires, ici.montesRetires, MEMOIRE_MAX),
      defisReussis: reunir(lu.defisReussis, ici.defisReussis, DEFIS_MAX),
      decors: decors.length === 0 ? ici.decors : Object.fromEntries([...decors, ...Object.entries(ici.decors)]),
    },
    reste,
    sansPlace,
    caissesSansPlace,
  }
}
