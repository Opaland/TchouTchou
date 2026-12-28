import { copiesAbimees } from '../etat/decote'
import { CLE_TRAIN } from '../etat/preferences'
import { useMagasin } from '../etat/magasin'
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
