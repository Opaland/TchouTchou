import type { Bilan } from '../domaine/bilan'
import { combien } from './JeVeux'
import { typo } from './typo'

/** « grandes courbes » : le nom au pluriel, sans son nombre. */
const plusieurs = (id: string) => combien(id, 2).replace(/^2\u00a0/, '')
/** « a, b ou c ». */
const ou = (mots: string[]) => [mots.slice(0, -1).join(', '), ...mots.slice(-1)].filter(Boolean).join(' ou ')
const rails = (n: number) => `${n} rail${n > 1 ? 's' : ''}`

/** Le bilan en phrases de parent : rien n'y est dit que le calcul n'ait montré. */
export function direBilan(b: Bilan): { titre: string; dorment: Array<{ id: string; phrase: string }>; bloque: string; sansEffet: string | null } {
  const titre =
    b.record === 0 ? 'Avec ces rails, je n’ai trouvé aucun circuit qui se referme.'
    : b.record >= b.voie ? `Le plus grand circuit trouvé emploie tous vos rails : ${b.record}.`
    : `Le plus grand circuit trouvé emploie ${b.record} de vos ${rails(b.voie)}.`
  const dorment = b.record === 0 ? [] : b.dorment.map(({ id, ai, sert, raison }) => ({
    id,
    phrase: typo(
      sert === 0
        ? `${combien(id, ai)} : aucun circuit essayé n’en prend.${raison ? ` ${raison.charAt(0).toUpperCase()}${raison.slice(1)}` : ''}`
        : `${ai - sert} sur ${combien(id, ai)} : aucun circuit essayé n’en prend plus de ${sert}.`,
    ),
  }))
  let bloque: string
  if (b.tropGrosse) bloque = 'La caisse dépasse ce que l’application sait mettre dans un seul circuit : ce n’est pas une sorte de rail qui manque.'
  else if (b.blocage) {
    const { ajout, rails: total, reveille } = b.blocage
    const pieces = Object.entries(ajout).map(([id, n]) => combien(id, n)).join(' et ')
    const [id] = Object.keys(ajout)
    bloque = b.record === 0
      ? `Avec ${pieces} de plus, un premier circuit se referme : ${rails(total)}.`
      : `Surtout les ${plusieurs(id!)}. Avec ${pieces} de plus, le plus grand circuit trouvé passe de ${b.record} à ${rails(total)} : ${reveille > 1 ? `${reveille} de vos rails qui restaient` : 'un de vos rails qui restait'} de côté y ${reveille > 1 ? 'entrent' : 'entre'}.`
  } else if (b.record > 0 && b.record >= b.voie) bloque = 'Rien : tout peut servir à la fois.'
  else bloque = 'Aucune sorte de rail ne bloque à elle seule, dans ces essais.'
  const sansEffet = b.sansEffet.length === 0 ? null : `Quelques ${ou(b.sansEffet.map(plusieurs))} de plus n’ont pas agrandi le plus grand circuit.`
  return { titre: typo(titre), dorment, bloque: typo(bloque), sansEffet: sansEffet && typo(sansEffet) }
}
