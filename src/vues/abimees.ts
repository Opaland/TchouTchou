import { copiesAbimees, effacerCopies, remettreCopies, type Effacee } from '../etat/decote'
import { CLE_TRAIN } from '../etat/preferences'
import { useMagasin } from '../etat/magasin'
import { reexaminer } from '../etat/stockage'
import { CLE_JEU, CLE_JOUEURS } from '../jeu/progression'

/** Les places qui ont pu mettre une sauvegarde de côté, rangées par ce qu'elles gardent. */
const SORTES = [
  { sorte: 'application', places: () => [useMagasin.persist.getOptions().name!], bouton: 'Enregistrer la sauvegarde abîmée', fichier: 'tchoutchou-sauvegarde-abimee' },
  { sorte: 'jeu', places: () => [CLE_JEU, CLE_JOUEURS], bouton: 'Enregistrer les étoiles abîmées', fichier: 'tchoutchou-etoiles-abimees' },
  { sorte: 'train', places: () => [CLE_TRAIN], bouton: 'Enregistrer les réglages du train abîmés', fichier: 'tchoutchou-train-abime' },
] as const

export interface Abimee {
  sorte: (typeof SORTES)[number]['sorte']
  place: string
  texte: string
  /** Ce qu'on lit sur son bouton, et le nom du fichier qu'il rend. */
  bouton: string
  fichier: string
}

/** Toutes les sauvegardes abîmées mises de côté sur l'appareil. */
export function sauvegardesDeCote(): Abimee[] {
  return SORTES.flatMap(({ sorte, places, bouton, fichier }) => {
    const copies = places().flatMap((place) => copiesAbimees(place).map((texte) => ({ place, texte })))
    return copies.map((c, i) => ({
      ...c,
      sorte,
      bouton: `${bouton}${copies.length > 1 ? ` ${i + 1}` : ''}`,
      fichier: `${fichier}${i > 0 ? `-${i + 1}` : ''}.txt`,
    }))
  })
}

/** Sous ce nom, combien de sauvegardes abîmées ont déjà été signalées : une de plus, et l'avis revient. */
const cleDesVues = () => `${useMagasin.persist.getOptions().name!}-abime-vu`

export function lireVues(): number {
  try {
    return Number(window.localStorage.getItem(cleDesVues())) || 0
  } catch {
    return 0
  }
}

export function noterVues(n: number) {
  try {
    window.localStorage.setItem(cleDesVues(), String(n))
  } catch {
    // Mémoire refusée : l'avis reste fermé le temps de la visite.
  }
}

/** Efface toutes les copies ; elles sont rendues pour pouvoir être remises tant qu'on reste sur l'écran. */
export function effacerSauvegardes(): Effacee[] {
  const effacees = effacerCopies(SORTES.flatMap((s) => [...s.places()]))
  noterVues(0)
  reexaminer()
  return effacees
}

export function remettreSauvegardes(effacees: Effacee[]): boolean {
  const toutes = remettreCopies(effacees)
  // On les a sous les yeux : elles ne sont pas signalées une seconde fois.
  noterVues(sauvegardesDeCote().length)
  return toutes
}
