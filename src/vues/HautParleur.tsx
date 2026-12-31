import { sansRepetition, type useSansDoubleAppui } from './appui'
import { Icone } from './Icone'
import type { useLecture } from './lecture'

/** Le bouton du haut-parleur, le même dans le guide et sur la mission. Rien sans voix française, ou le son coupé. `sansDouble` : la garde de l'écran, commune à ses autres boutons. */
export function HautParleur({ lecture, sansDouble }: { lecture: ReturnType<typeof useLecture>; sansDouble: ReturnType<typeof useSansDoubleAppui> }) {
  if (!lecture.possible) return null
  return (
    <button
      type="button"
      className="ecouter haut-parleur"
      aria-pressed={lecture.parle}
      aria-label="Lire à voix haute"
      title={lecture.parle ? 'Arrêter la voix' : 'Lire à voix haute'}
      onKeyDown={sansRepetition}
      onClick={(e) => sansDouble(e, lecture.basculer)}
    >
      <Icone nom="son" />
    </button>
  )
}
