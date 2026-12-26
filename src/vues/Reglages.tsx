import { useEffect, useRef, useState } from 'react'
import { cotesDepuisMesures, erreurMesures, mesuresDepuisCotes, type Mesures } from '../domaine/calibrage'
import { COTES_DEFAUT } from '../domaine/pieces'
import { cleValide, cleVisee, useCle } from '../etat/cle'
import { useMagasin } from '../etat/magasin'

const CHAMPS: Array<{ cle: keyof Mesures; nom: string; aide: string }> = [
  { cle: 'droiteLongue', nom: 'Droite longue', aide: 'D’un bout à l’autre, sans le tenon.' },
  { cle: 'droiteCourte', nom: 'Droite courte', aide: 'D’un bout à l’autre, sans le tenon.' },
  { cle: 'diametreCercle', nom: 'Cercle de 8 grandes courbes', aide: 'Largeur totale du cercle, bord extérieur à bord extérieur.' },
]

/** Une mesure en millimètres, écrite en centimètres avec une virgule. */
function enCm(mm: number): string {
  return String(Math.round(mm) / 10).replace('.', ',')
}

function texteDepuisCotes(c: Parameters<typeof mesuresDepuisCotes>[0]) {
  const m = mesuresDepuisCotes(c)
  return { droiteLongue: enCm(m.droiteLongue), droiteCourte: enCm(m.droiteCourte), diametreCercle: enCm(m.diametreCercle) }
}

function CleAnthropic() {
  const { cle, enregistrer, effacer } = useCle()
  const [saisie, setSaisie] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null)
  const champ = useRef<HTMLInputElement>(null)

  // Venu du comptage par photo : on arrive directement sur le champ.
  useEffect(() => {
    if (!cleVisee()) return
    const tour = requestAnimationFrame(() => champ.current?.focus())
    return () => cancelAnimationFrame(tour)
  }, [])

  const garder = () => {
    const texte = saisie.trim()
    if (!cleValide(texte)) {
      setMessage({ ok: false, texte: 'Cela ne ressemble pas à une clé : collez-la en entier, sans espace. Rien n’a été changé.' })
      return
    }
    const gardee = enregistrer(texte)
    setSaisie('')
    setMessage(
      gardee
        ? { ok: true, texte: 'Clé enregistrée sur cet appareil.' }
        : { ok: false, texte: 'Cet appareil refuse de garder la clé : elle servira jusqu’à la fermeture de l’application.' },
    )
  }

  return (
    <form
      className="cle"
      onSubmit={(e) => {
        e.preventDefault()
        garder()
      }}
    >
      <p className="chapo">
        Pour compter la caisse à partir de photos, l’application demande à Claude, avec votre compte Anthropic. Chaque analyse est facturée
        sur ce compte.
      </p>
      <label>
        <span>Clé Anthropic</span>
        <small>
          Elle se crée dans la console Anthropic (platform.claude.com). Prenez une clé réservée à TchouTchou, avec un plafond de dépense.
        </small>
        <input
          ref={champ}
          type="password"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={message?.ok === false && saisie !== ''}
          placeholder={cle ? 'Coller une nouvelle clé' : 'Coller la clé'}
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
        />
      </label>
      <p className="note">
        {cle ? 'Une clé est enregistrée sur cet appareil.' : 'Aucune clé enregistrée.'} Elle reste sur cet appareil : elle n’est ni dans les
        liens de partage, ni envoyée ailleurs que chez Anthropic, au moment d’une analyse.
      </p>
      <div className="actions">
        <button type="submit" className="bouton principal">
          Enregistrer la clé
        </button>
        {cle && (
          <button
            type="button"
            className="bouton discret"
            onClick={() => {
              effacer()
              setSaisie('')
              setMessage({ ok: true, texte: 'Clé effacée de cet appareil.' })
            }}
          >
            Effacer la clé
          </button>
        )}
      </div>
      {message && (
        <p className={message.ok ? 'avis' : 'avis alerte'} role="status">
          {message.texte}
        </p>
      )}
    </form>
  )
}

export function Reglages() {
  const { cotes, definirCotes } = useMagasin()
  const [saisie, setSaisie] = useState(() => texteDepuisCotes(cotes))
  const [fautif, setFautif] = useState<keyof Mesures | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null)

  const enregistrer = () => {
    const mm = (t: string) => (t.trim() === '' ? Number.NaN : Number(t.trim().replace(',', '.')) * 10)
    const mesures = { droiteLongue: mm(saisie.droiteLongue), droiteCourte: mm(saisie.droiteCourte), diametreCercle: mm(saisie.diametreCercle) }
    const erreur = erreurMesures(mesures, cotes.largeur)
    const nouvelles = erreur ? null : cotesDepuisMesures(mesures, cotes)
    if (erreur || !nouvelles) {
      setFautif(erreur?.champ ?? null)
      setMessage({ ok: false, texte: `${erreur?.texte ?? 'Ces mesures ne vont pas ensemble.'} Les mesures sont en centimètres. Rien n’a été changé.` })
      return
    }
    setFautif(null)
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
                aria-invalid={fautif === c.cle}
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
              setSaisie(texteDepuisCotes(COTES_DEFAUT))
              setFautif(null)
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

      <h2>Compter avec des photos</h2>
      <CleAnthropic />

      <h2>Vos données</h2>
      <p>
        Votre caisse, vos mesures, vos circuits gardés et votre clé restent sur cet appareil. Une seule chose en sort : les photos que
        vous envoyez vous-même pour compter la caisse partent chez Anthropic, avec votre clé, au moment où vous lancez l’analyse.
        L’application ne les garde pas. Tout le reste fonctionne sans réseau une fois l’application ouverte.
      </p>
    </section>
  )
}
