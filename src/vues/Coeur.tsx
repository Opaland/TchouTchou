import { useDeuxGestes } from './appui'

/** Le cœur d'une carte de circuit : « Garder » d'un appui, « Ne plus garder » en deux. */
export function Coeur({ nom, garde, basculer }: { nom: string; garde: boolean; basculer: () => void }) {
  const { arme, appuyer, props } = useDeuxGestes(garde)
  // Armé, le mot reste court : il ne passe pas à la ligne, et la carte ne bouge pas sous le doigt.
  const verbe = !garde ? 'Garder' : arme ? 'Oui, retirer' : 'Ne plus garder'
  // Pas d'`aria-pressed` : le nom dit le geste et change avec l'état. Annoncé « enfoncé » en plus, « Ne plus garder »
  // dirait le contraire (issue 476).
  return (
    <button type="button" className="coeur" data-garde={garde} aria-label={`${verbe} le circuit ${nom}`} {...props} onClick={(e) => appuyer(e, basculer)}>
      {verbe}
    </button>
  )
}
