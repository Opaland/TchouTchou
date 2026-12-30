import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { nomVisible, toutes } from '../domaine/caisses'
import { depuisLienCaisse, versLienCaisse } from '../domaine/lien-caisse'
import { totalMateriel } from '../domaine/materiel'
import { couperNom } from '../domaine/partage'
import { CAISSES_MAX, NOM_CAISSE_MAX, type CaisseRangee } from '../domaine/sauvegarde'
import { useMagasin } from '../etat/magasin'
import { sansRepetition, useFocusRecu } from './appui'
import { Envoi } from './Partage'
import { typo } from './typo'

const pluriel = (n: number, mot: string) => `${n}\u00a0${mot}${n > 1 ? 's' : ''}`

function dedans({ inventaire, materiel }: Pick<CaisseRangee, 'inventaire' | 'materiel'>): string {
  const pieces = Object.values(inventaire).reduce((s, q) => s + q, 0)
  const vehicules = totalMateriel(materiel)
  if (pieces + vehicules === 0) return 'vide'
  return [pieces > 0 ? pluriel(pieces, 'pièce') : '', vehicules > 0 ? pluriel(vehicules, 'véhicule') : ''].filter(Boolean).join(' et ')
}

/** Un nom à taper, puis à valider : le champ garde ce qu'on tape, un nom déjà pris se dit et ne change rien. */
function Nommer({ nom, depart, bouton, valider }: { nom: string; depart: string; bouton: string; valider: (nom: string) => boolean }) {
  const [texte, setTexte] = useState(depart)
  const [refus, setRefus] = useState(false)
  const id = useId()
  const champ = useRef<HTMLInputElement>(null)
  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    const pris = !valider(texte)
    setRefus(pris)
    if (pris) champ.current?.focus()
  }
  return (
    <form className="nommer-caisse" onSubmit={envoyer}>
      <label htmlFor={id}>{nom}</label>
      <input
        ref={champ}
        id={id}
        type="text"
        autoComplete="off"
        enterKeyHint="done"
        value={texte}
        aria-invalid={refus || undefined}
        aria-describedby={refus ? `${id}-refus` : undefined}
        onChange={(e) => {
          setTexte(couperNom(e.target.value, NOM_CAISSE_MAX))
          setRefus(false)
        }}
      />
      <button type="submit" className="bouton" onKeyDown={sansRepetition}>
        {bouton}
      </button>
      {refus && (
        <p id={`${id}-refus`} className="refus" role="alert">
          {typo('Une autre caisse porte déjà ce nom : choisissez-en un autre.')}
        </p>
      )}
    </form>
  )
}

/**
 * En haut de « Mes rails » : une seule ligne pour la famille à caisse unique ; le choix de la caisse ouverte dès qu'il
 * y en a deux. `change` : une autre caisse vient de s'ouvrir.
 */
export function Caisses({ change }: { change: () => void }) {
  const etat = useMagasin()
  const { idCaisse, nomCaisse, autresCaisses, inventaire, materiel, caisseSupprimee, creerCaisse, ouvrirCaisse, renommerCaisse, supprimerCaisse, remettreCaisse } = etat
  const caisses = toutes(etat)
  const plusieurs = autresCaisses.length > 0
  const nom = nomVisible(nomCaisse)
  const [deplie, setDeplie] = useState(false)
  const [dit, setDit] = useState('')
  /** La caisse que la question propose de supprimer : une autre ouverte entre-temps, la question tombe. */
  const [aSupprimer, setASupprimer] = useState<number | null>(null)
  const demande = aSupprimer === idCaisse && plusieurs
  const question = useRef<HTMLDivElement>(null)
  const choix = useRef<HTMLSelectElement>(null)
  const resume = useRef<HTMLElement>(null)
  const boutonSupprimer = useRef<HTMLButtonElement>(null)
  const boutonRemettre = useRef<HTMLButtonElement>(null)
  const rendre = useRef<'choix' | 'remettre' | 'supprimer' | null>(null)
  // « La remettre » reçoit le focus de « Oui, la supprimer » : la même touche, encore enfoncée, ne doit pas tout défaire.
  const { arriver, ignore } = useFocusRecu()

  useEffect(() => {
    if (!demande) return
    question.current?.scrollIntoView({ block: 'nearest' })
    question.current?.focus({ preventScroll: true })
  }, [demande])
  // Le bouton touché a disparu, ou sa rubrique s'est repliée : le focus va à ce qui la suit.
  useEffect(() => {
    const vers = rendre.current
    rendre.current = null
    if (vers === 'choix') (choix.current ?? resume.current)?.focus()
    else if (vers === 'supprimer') boutonSupprimer.current?.focus()
    else if (vers === 'remettre') {
      boutonRemettre.current?.focus()
      arriver()
    }
  }, [idCaisse, demande, caisseSupprimee, arriver])

  /** Après un changement de caisse : ce qui est ouvert maintenant se dit. */
  const direOuverte = (debut = '') => {
    const s = useMagasin.getState()
    setDit(typo(`${debut}« ${nomVisible(s.nomCaisse)} » est ouverte : ${dedans(s)}.`))
    setASupprimer(null)
    change()
  }

  return (
    <div className="caisses">
      {plusieurs && (
        <p className="choix-caisse">
          <label htmlFor="caisse-ouverte">Caisse ouverte</label>
          <select
            id="caisse-ouverte"
            ref={choix}
            value={idCaisse}
            onChange={(e) => {
              ouvrirCaisse(Number(e.target.value))
              useMagasin.setState({ caisseSupprimee: null })
              direOuverte()
            }}
          >
            {caisses.map((c) => (
              <option key={c.id} value={c.id}>
                {nomVisible(c.nom)}
              </option>
            ))}
          </select>
        </p>
      )}
      <div className={dit && (caisseSupprimee || !plusieurs) ? 'avis' : 'cache'} role="status">
        {dit}
      </div>
      {caisseSupprimee && (
        <div className="actions">
          <button
            type="button"
            className="bouton"
            ref={boutonRemettre}
            onKeyDown={sansRepetition}
            onClick={(e) => {
              if (ignore(e)) return
              rendre.current = 'choix'
              remettreCaisse()
              direOuverte('C’est annulé. ')
            }}
          >
            {typo(`Remettre « ${nomVisible(caisseSupprimee.nom)} »`)}
          </button>
        </div>
      )}
      <details open={deplie} onToggle={(e) => setDeplie(e.currentTarget.open)}>
        <summary ref={resume}>{plusieurs ? 'Renommer, ajouter ou supprimer' : 'Nommer ma caisse, en ajouter une'}</summary>
        <div className="reglage-caisses">
          <Nommer
            key={`${idCaisse}-${nomCaisse}`}
            nom="Nom de cette caisse"
            depart={nomCaisse}
            bouton="Enregistrer le nom"
            valider={(n) => {
              if (!renommerCaisse(n)) return false
              setDit(typo(`Cette caisse s’appelle « ${nomVisible(useMagasin.getState().nomCaisse)} ».`))
              return true
            }}
          />
          {caisses.length < CAISSES_MAX ? (
            <Nommer
              key={`neuve-${caisses.length}`}
              nom="Nom de la nouvelle caisse"
              depart=""
              bouton="Ajouter une caisse"
              valider={(n) => {
                if (!creerCaisse(n)) return false
                rendre.current = 'choix'
                setDeplie(false)
                direOuverte()
                return true
              }}
            />
          ) : (
            <p>{typo(`Vingt caisses, c’est le plus que l’application garde.`)}</p>
          )}
          <p className="note">
            {typo('Chaque caisse a ses rails, ses trains et son « Annuler ». Les circuits gardés, le montage en cours, la pièce et les réglages servent à toutes. Les noms restent sur cet appareil et dans votre copie de secours : pas de nom d’enfant, par prudence.')}
          </p>
          {plusieurs && !demande && (
            <button type="button" className="bouton discret" ref={boutonSupprimer} onClick={() => setASupprimer(idCaisse)}>
              {typo(`Supprimer « ${nom} »`)}
            </button>
          )}
          {demande && (
            <div className="avis alerte question" role="group" aria-labelledby="titre-suppression" tabIndex={-1} ref={question}>
              <h2 id="titre-suppression">{typo(`Supprimer « ${nom} » ?`)}</h2>
              <p>{typo(`Dans cette caisse : ${dedans({ inventaire, materiel })}. Les circuits gardés et les autres caisses restent.`)}</p>
              <div className="actions">
                <button
                  type="button"
                  className="bouton"
                  onClick={() => {
                    rendre.current = 'supprimer'
                    setASupprimer(null)
                  }}
                >
                  Non, la garder
                </button>
                <button
                  type="button"
                  className="bouton"
                  onKeyDown={sansRepetition}
                  onClick={() => {
                    rendre.current = 'remettre'
                    supprimerCaisse()
                    setDeplie(false)
                    direOuverte(`« ${nom} » est supprimée. `)
                  }}
                >
                  Oui, la supprimer
                </button>
              </div>
            </div>
          )}
        </div>
      </details>
    </div>
  )
}

/** « Envoyer ma caisse » : le lien `#caisse=…` et son code ; rien tant que la caisse n'a pas une pièce que le lien sait dire. */
export function EnvoyerCaisse() {
  const { inventaire, materiel, nomCaisse, autresCaisses } = useMagasin()
  const fragment = versLienCaisse({ inventaire, materiel })
  if (!depuisLienCaisse(fragment)) return null
  const quoi = autresCaisses.length > 0 ? `« ${nomVisible(nomCaisse)} »` : 'ma caisse'
  return (
    <Envoi fragment={fragment} titre="une caisse de rails" bouton={typo(`Envoyer ${quoi}`)} code="QR code de la caisse">
      <p>
        {typo(
          `Le lien contient ${dedans({ inventaire, materiel })}, rien d’autre : ni les circuits gardés${nomCaisse ? `, ni le nom « ${nomCaisse} »` : ', ni le nom de la caisse'}. En l’ouvrant, l’autre appareil demande avant de changer sa caisse.`,
        )}
      </p>
    </Envoi>
  )
}
