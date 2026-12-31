import { useEffect, useId, useImperativeHandle, useRef, useState, type FormEvent, type Ref } from 'react'
import { nomVisible, toutes } from '../domaine/caisses'
import { depuisLienCaisse, versLienCaisse } from '../domaine/lien-caisse'
import { totalMateriel } from '../domaine/materiel'
import { couperNom, nomPropre } from '../domaine/partage'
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

/** Le nom tapé et pas encore enregistré : `garder` l'enregistre, faux s'il est refusé (le champ le dit et prend le focus). */
interface NomEnAttente {
  garder: () => boolean
}

/**
 * Un nom à taper, puis à valider : le champ garde ce qu'on tape, un nom déjà pris se dit et ne change rien.
 * `avant` : ce qui doit se faire d'abord ; faux, on ne valide pas.
 */
function Nommer({ nom, depart, bouton, valider, avant, frappe, ref }: { frappe?: (texte: string) => void; nom: string; depart: string; bouton: string; valider: (nom: string) => boolean; avant?: () => boolean; ref?: Ref<NomEnAttente> }) {
  const [texte, setTexte] = useState(depart)
  const [refus, setRefus] = useState(false)
  // Le nom gardé a changé : le champ le montre, sauf si l'on est en train d'en taper un autre.
  const [departVu, setDepartVu] = useState(depart)
  if (departVu !== depart) {
    setDepartVu(depart)
    if (texte === departVu || nomPropre(texte, NOM_CAISSE_MAX) === depart) setTexte(depart)
  }
  const id = useId()
  const champ = useRef<HTMLInputElement>(null)
  const tenter = () => {
    const pris = !valider(texte)
    setRefus(pris)
    if (pris) champ.current?.focus()
    return !pris
  }
  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    if (avant && !avant()) return
    tenter()
  }
  useImperativeHandle(ref, () => ({
    garder: () => {
      const tape = nomPropre(texte, NOM_CAISSE_MAX)
      // Un champ vidé n'est pas un nom : la caisse garde le sien.
      return tape === '' || tape === depart || tenter()
    },
  }))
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
          frappe?.(e.target.value)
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

/** Ce que le reste de « Mes rails » demande à ce bloc quand il ouvre lui-même une autre caisse. */
export interface GestesCaisses {
  /** Enregistre le nom tapé pour la caisse ouverte. Faux : il est refusé, et le champ le dit ; il faut rester sur cette caisse. */
  enregistrerNom: () => boolean
  /** Une caisse reçue vient de s'ouvrir : son nom et son contenu s'affichent. */
  direRecue: () => void
}

/**
 * En haut de « Mes rails » : une seule ligne pour la famille à caisse unique ; le choix de la caisse ouverte dès qu'il
 * y en a deux. `change` : une autre caisse vient de s'ouvrir.
 */
export function Caisses({ change, ref }: { change: () => void; ref?: Ref<GestesCaisses> }) {
  const etat = useMagasin()
  const { idCaisse, nomCaisse, autresCaisses, inventaire, materiel, caisseSupprimee, creerCaisse, ouvrirCaisse, renommerCaisse, supprimerCaisse, remettreCaisse } = etat
  const caisses = toutes(etat)
  const plusieurs = autresCaisses.length > 0
  const nom = nomVisible(nomCaisse)
  const [deplie, setDeplie] = useState(false)
  const [dit, setDit] = useState('')
  /** La phrase se montre aussi à l'écran ; sinon elle ne s'adresse qu'au lecteur d'écran, le reste de la page la disant déjà. */
  const [montre, setMontre] = useState(false)
  /** La caisse que la question propose de supprimer : une autre ouverte entre-temps, la question tombe. */
  const [aSupprimer, setASupprimer] = useState<number | null>(null)
  const demande = aSupprimer === idCaisse && plusieurs
  const question = useRef<HTMLDivElement>(null)
  const choix = useRef<HTMLSelectElement>(null)
  const resume = useRef<HTMLElement>(null)
  const avis = useRef<HTMLDivElement>(null)
  const volet = useRef<HTMLDetailsElement>(null)
  const nomEnAttente = useRef<NomEnAttente>(null)
  const boutonSupprimer = useRef<HTMLButtonElement>(null)
  const boutonRemettre = useRef<HTMLButtonElement>(null)
  /** Ce qui se dit du nom enregistré juste avant d'ajouter une caisse. */
  const nomGarde = useRef('')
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
      boutonRemettre.current?.focus({ preventScroll: true })
      arriver()
      // Une image plus tard : le bandeau de la caisse voisine, juste dessous, a fini d'arriver.
      const image = requestAnimationFrame(() => {
        boutonRemettre.current?.scrollIntoView({ block: 'nearest' })
        avis.current?.scrollIntoView({ block: 'nearest' })
      })
      return () => cancelAnimationFrame(image)
    }
  }, [idCaisse, demande, caisseSupprimee, arriver])

  /** Le nom en cours de frappe, et sa caisse : une autre fenêtre peut en ouvrir une autre sous nos doigts (issue 984). */
  const tape = useRef<{ id: number; texte: string } | null>(null)
  useEffect(() => {
    const t = tape.current
    if (!t || t.id === idCaisse) return
    tape.current = null
    const s = useMagasin.getState()
    const nomTape = nomPropre(t.texte, NOM_CAISSE_MAX)
    // Changée d'ici, la caisse a déjà pris son nom.
    if (s.autresCaisses.find((c) => c.id === t.id)?.nom === nomTape || !s.nommerRangee(t.id, t.texte)) return
    setDit(typo(`Une autre fenêtre a ouvert « ${nomVisible(s.nomCaisse)} ». Le nom « ${nomTape} » est enregistré.`))
    setMontre(true)
  }, [idCaisse])

  /** Après un changement de caisse : ce qui est ouvert maintenant se dit. */
  const direOuverte = (debut = '') => {
    const s = useMagasin.getState()
    setDit(typo(`${debut}« ${nomVisible(s.nomCaisse)} » est ouverte : ${dedans(s)}.`))
    setMontre(false)
    setASupprimer(null)
    change()
  }

  /** Avant d'ouvrir une autre caisse : le nom tapé pour celle-ci, ou `null` s'il est refusé et qu'il faut rester. */
  const garderNom = (): string | null => {
    const nomDAvant = useMagasin.getState().nomCaisse
    // Un volet replié cacherait le refus, et son champ ne prendrait pas le focus.
    const replie = volet.current && !volet.current.open
    if (replie) volet.current!.open = true
    if (!nomEnAttente.current?.garder()) return null
    if (replie) volet.current!.open = false
    const nomGarde = useMagasin.getState().nomCaisse
    return nomGarde === nomDAvant ? '' : `Le nom « ${nomGarde} » est enregistré. `
  }
  useImperativeHandle(ref, () => ({
    enregistrerNom: () => garderNom() !== null,
    direRecue: () => {
      direOuverte()
      setMontre(true)
    },
  }))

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
              const id = Number(e.target.value)
              const garde = garderNom()
              if (garde === null) return
              ouvrirCaisse(id)
              useMagasin.setState({ caisseSupprimee: null })
              direOuverte(garde)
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
      <div className={dit && (montre || caisseSupprimee || !plusieurs) ? 'avis' : 'cache'} role="status" ref={avis}>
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
      <details ref={volet} open={deplie} onToggle={(e) => setDeplie(e.currentTarget.open)}>
        <summary ref={resume}>{plusieurs ? 'Renommer, ajouter ou supprimer' : nomCaisse ? typo(`« ${nomCaisse} » : la renommer, en ajouter une`) : 'Nommer ma caisse, en ajouter une'}</summary>
        <div className="reglage-caisses">
          <Nommer
            key={idCaisse}
            ref={nomEnAttente}
            frappe={(texte) => (tape.current = { id: idCaisse, texte })}
            nom="Nom de cette caisse"
            depart={nomCaisse}
            bouton="Enregistrer le nom"
            valider={(n) => {
              if (!renommerCaisse(n)) return false
              // Enregistré, ce nom n'est plus en attente : il ne doit pas écraser celui qu'une autre fenêtre donnerait ensuite.
              tape.current = null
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
              avant={() => {
                const garde = garderNom()
                nomGarde.current = garde ?? ''
                return garde !== null
              }}
              valider={(n) => {
                if (!creerCaisse(n)) return false
                rendre.current = 'choix'
                setDeplie(false)
                direOuverte(nomGarde.current)
                return true
              }}
            />
          ) : (
            <p>{typo(`Vingt caisses, c’est le plus que l’application garde.`)}</p>
          )}
          <p className="note">
            {typo('Chaque caisse a ses rails, ses trains et son « Annuler ». Les circuits gardés, le montage en cours, la pièce et les réglages servent à toutes. Les noms restent sur cet appareil et dans votre copie de secours, et s’impriment sur vos feuilles : pas de nom d’enfant, par prudence.')}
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
