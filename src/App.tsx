import { useMagasin, type Onglet } from './etat/magasin'
import { Favoris } from './vues/Favoris'
import { FicheCircuit } from './vues/FicheCircuit'
import { Idees } from './vues/Idees'
import { Inventaire } from './vues/Inventaire'
import { Reglages } from './vues/Reglages'

const ONGLETS: Array<{ id: Onglet; nom: string; couleur: string }> = [
  { id: 'rails', nom: 'Mes rails', couleur: '#d63a2f' },
  { id: 'idees', nom: 'Idées', couleur: '#2a5fb0' },
  { id: 'favoris', nom: 'Favoris', couleur: '#f2b632' },
  { id: 'reglages', nom: 'Réglages', couleur: '#1f5f4a' },
]

export function App() {
  const { onglet, ouvert, aller } = useMagasin()
  return (
    <div className="appli">
      <main>
        {ouvert ? (
          <FicheCircuit key={ouvert.id} circuit={ouvert} />
        ) : onglet === 'rails' ? (
          <Inventaire />
        ) : onglet === 'idees' ? (
          <Idees />
        ) : onglet === 'favoris' ? (
          <Favoris />
        ) : (
          <Reglages />
        )}
      </main>
      {/* Le menu est un petit train : chaque onglet est un wagon. */}
      <nav className="train" aria-label="Menu principal">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            type="button"
            className="wagon"
            style={{ '--teinte': o.couleur } as React.CSSProperties}
            aria-current={onglet === o.id ? 'page' : undefined}
            onClick={() => aller(o.id)}
          >
            {o.nom}
          </button>
        ))}
      </nav>
    </div>
  )
}
