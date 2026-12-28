import { useMagasin } from '../etat/magasin'
import { useRefus } from '../etat/refus'
import { typo } from './typo'

/** Ce qui est fait se voit à l'écran mais ne sera pas retrouvé : on le dit une fois, avec de quoi le sauver. */
export function MemoirePleine() {
  const montrer = useRefus((s) => s.refuse && !s.lu)
  if (!montrer) return null
  const lu = () => useRefus.setState({ lu: true })
  return (
    <div className="memoire-pleine" role="alert">
      <p>{typo('Cet appareil n’enregistre pas : sa mémoire est pleine ou bloquée. Pour garder votre caisse et vos circuits, allez dans Réglages, « Enregistrer une copie ».')}</p>
      <div className="actions">
        <button
          type="button"
          className="bouton"
          onClick={() => {
            lu()
            const m = useMagasin.getState()
            if (m.atelier) m.fermerAtelier()
            m.aller('reglages')
          }}
        >
          Aller aux Réglages
        </button>
        <button type="button" className="bouton discret" onClick={lu}>
          Compris
        </button>
      </div>
    </div>
  )
}
