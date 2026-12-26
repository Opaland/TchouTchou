import { useState } from 'react'
import { cotesDepuisMesures, mesuresDepuisCotes, type Mesures } from '../domaine/calibrage'
import { COTES_DEFAUT } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'

const CHAMPS: Array<{ cle: keyof Mesures; nom: string; aide: string }> = [
  { cle: 'droiteLongue', nom: 'Droite longue', aide: 'D’un bout à l’autre, sans le tenon.' },
  { cle: 'droiteCourte', nom: 'Droite courte', aide: 'D’un bout à l’autre, sans le tenon.' },
  { cle: 'diametreCercle', nom: 'Cercle de 8 grandes courbes', aide: 'Largeur totale du cercle, bord extérieur à bord extérieur.' },
]

export function Reglages() {
  const { cotes, definirCotes } = useMagasin()
  const [saisie, setSaisie] = useState(() => {
    const m = mesuresDepuisCotes(cotes)
    return { droiteLongue: String(m.droiteLongue / 10), droiteCourte: String(m.droiteCourte / 10), diametreCercle: String(m.diametreCercle / 10) }
  })
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null)

  const enregistrer = () => {
    const mm = (s: string) => Number(s.replace(',', '.')) * 10
    const nouvelles = cotesDepuisMesures(
      { droiteLongue: mm(saisie.droiteLongue), droiteCourte: mm(saisie.droiteCourte), diametreCercle: mm(saisie.diametreCercle) },
      cotes,
    )
    if (!nouvelles) {
      setMessage({ ok: false, texte: 'Ces mesures ne ressemblent pas à des rails : vérifiez qu’elles sont en centimètres et que la droite courte est plus petite que la longue. Rien n’a été changé.' })
      return
    }
    definirCotes(nouvelles)
    setMessage({ ok: true, texte: 'Mesures enregistrées. Les circuits sont recalculés avec vos rails.' })
  }

  return (
    <section className="page">
      <h1>Réglages</h1>
      <h2>Mesurer mes rails</h2>
      <p className="chapo">
        Ikea ne publie pas les dimensions de ses rails. Mesurez trois choses à la règle pour que les circuits tombent juste.
      </p>
      <form
        className="mesures"
        onSubmit={(e) => {
          e.preventDefault()
          enregistrer()
        }}
      >
        {CHAMPS.map((c) => (
          <label key={c.cle}>
            <span>{c.nom}</span>
            <small>{c.aide}</small>
            <span className="saisie">
              <input
                type="text"
                inputMode="decimal"
                value={saisie[c.cle]}
                onChange={(e) => setSaisie((s) => ({ ...s, [c.cle]: e.target.value }))}
              />
              cm
            </span>
          </label>
        ))}
        <div className="actions">
          <button type="submit" className="bouton principal">
            Enregistrer mes mesures
          </button>
          <button
            type="button"
            className="bouton discret"
            onClick={() => {
              definirCotes(COTES_DEFAUT)
              const m = mesuresDepuisCotes(COTES_DEFAUT)
              setSaisie({ droiteLongue: String(m.droiteLongue / 10), droiteCourte: String(m.droiteCourte / 10), diametreCercle: String(m.diametreCercle / 10) })
              setMessage({ ok: true, texte: 'Mesures d’origine remises.' })
            }}
          >
            Remettre les mesures d’origine
          </button>
        </div>
        {message && (
          <p className={message.ok ? 'avis' : 'avis alerte'} role="status">
            {message.texte}
          </p>
        )}
      </form>

      <h2>Vos données</h2>
      <p>
        Votre caisse, vos mesures et vos favoris restent sur cet appareil. Rien n’est envoyé ailleurs, et l’application
        fonctionne sans réseau une fois ouverte.
      </p>
    </section>
  )
}
