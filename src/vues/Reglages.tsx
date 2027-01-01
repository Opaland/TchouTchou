import { useEffect, useRef, useState } from 'react'
import { cotesDepuisMesures, erreursMesures, mesuresDepuisCotes, type Mesures } from '../domaine/calibrage'
import { COTES_DEFAUT } from '../domaine/pieces'
import { ADRESSE_CC0, SONS } from '../domaine/sons'
import { Calme } from './Calme'
import { CommencerPrefere } from './CommencerPrefere'
import { useAssistant } from '../etat/assistant'
import { cleAttendue, cleValide, cleVisee, useCle } from '../etat/cle'
import { useComptage } from '../etat/comptage'
import { PRIX, REGLES_ANTHROPIC } from './ComptagePhoto'
import { useMagasin } from '../etat/magasin'
import { garderNouvelleVue, nouvelleVueVoulue } from '../etat/preferences'
import { useSaisies } from '../etat/saisies'
import { oublierSection, sectionVisee, useSection } from '../etat/section'
import { CopieDonnees } from './CopieDonnees'
import { EtoilesDuJeu } from './EtoilesDuJeu'
import { InstallerReglages } from './Installer'
import { JeuTranquille } from './JeuTranquille'
import { LectureConfortable } from './LectureConfortable'
import { ProfilsParEnfant } from './Profils'
import { PorteAdulte } from './PorteAdulte'
import { PauseRelief } from './PauseRelief'
import { PlateauAuChoix } from './PlateauAuChoix'
import { useSansRelief } from '../etat/pause'
import { typo } from './typo'
import { Version } from './Version'

const CHAMPS: Array<{ cle: keyof Mesures; nom: string; aide: string }> = [
  { cle: 'droiteLongue', nom: 'Droite longue', aide: 'D’un bout à l’autre, sans le bouton.' },
  { cle: 'droiteCourte', nom: 'Droite courte', aide: 'D’un bout à l’autre, sans le bouton.' },
  { cle: 'diametreCercle', nom: 'Cercle de 8 grandes courbes', aide: 'Largeur totale du cercle, bord extérieur à bord extérieur.' },
]

/** Une mesure en millimètres, écrite en centimètres avec une virgule, au demi-millimètre près s'il le faut. */
function enCm(mm: number): string {
  return String(Math.round(mm * 10) / 100).replace('.', ',')
}
/** Ce qui est tapé, en millimètres. */
const enMm = (t: string) => (t.trim() === '' ? Number.NaN : Math.round(Number(t.trim().replace(',', '.')) * 1000) / 100)
const memeTexte = (a: string, b: string) => a.trim().replace('.', ',') === b

function texteDepuisCotes(c: Parameters<typeof mesuresDepuisCotes>[0]) {
  const m = mesuresDepuisCotes(c)
  return { droiteLongue: enCm(m.droiteLongue), droiteCourte: enCm(m.droiteCourte), diametreCercle: enCm(m.diametreCercle) }
}

function CleAnthropic() {
  const { cle, gardee, precedente, enregistrer, effacer, garderSurAppareil, retablir } = useCle()
  const { attendCle, revenirDeLaCle } = useAssistant()
  const comptageOuvert = useComptage((c) => c.ouvert)
  const aller = useMagasin((m) => m.aller)
  const saisie = useSaisies((s) => s.cle)
  const setSaisie = (cle: string) => useSaisies.setState({ cle })
  const [visible, setVisible] = useState(false)
  const seSouvenir = useSaisies((s) => s.seSouvenir) ?? gardee
  const setSeSouvenir = (oui: boolean | null) => useSaisies.setState({ seSouvenir: oui })
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null)
  const champ = useRef<HTMLInputElement>(null)
  const retour = useRef<HTMLParagraphElement>(null)

  // Venu du comptage par photo : on arrive directement sur le champ.
  useEffect(() => {
    if (!cleVisee()) return
    const tour = requestAnimationFrame(() => champ.current?.focus())
    return () => cancelAnimationFrame(tour)
  }, [])

  /** Clé enregistrée, plus rien à taper : la suite attendue est de retourner là d'où l'on venait. */
  const suite = cle && saisie.trim() === '' ? 'bouton principal' : 'bouton'

  const dire = (m: { ok: boolean; texte: string }) => {
    setMessage(m)
    // Le message ne doit pas rester sous le menu du bas.
    requestAnimationFrame(() => retour.current?.scrollIntoView({ block: 'nearest' }))
  }

  const garder = () => {
    const texte = saisie.trim()
    if (!cleValide(texte)) {
      dire({
        ok: false,
        texte:
          texte === ''
            ? 'Le champ est vide : collez la clé. Rien n’a été changé.'
            : 'Cela ne ressemble pas à une clé Anthropic : elle commence par « sk-ant- ». Collez‑la en entier, sans espace. Rien n’a été changé.',
      })
      champ.current?.focus()
      return
    }
    const voulue = enregistrer(texte, seSouvenir)
    setSaisie('')
    setSeSouvenir(null)
    setVisible(false)
    dire(
      !seSouvenir
        ? { ok: true, texte: 'Clé gardée en mémoire jusqu’à la fermeture de l’application.' }
        : voulue
          ? { ok: true, texte: 'Clé enregistrée sur cet appareil.' }
          : { ok: false, texte: 'Cet appareil refuse de garder la clé : elle servira jusqu’à la fermeture de l’application.' },
    )
  }

  /** La case touchée agit tout de suite sur la clé qu'on a déjà : décochée, elle laisserait croire que la clé est partie. */
  const cocher = (oui: boolean) => {
    // Une clé est tapée : c'est pour elle que l'on coche, et rien ne change avant « Enregistrer ».
    if (!cle || saisie.trim() !== '') return setSeSouvenir(oui)
    setSeSouvenir(null)
    if (oui === gardee) return
    const faite = garderSurAppareil(oui)
    if (!oui) dire(faite ? { ok: true, texte: 'La clé n’est plus sur cet appareil : elle sert encore jusqu’à la fermeture de l’application.' } : { ok: false, texte: 'Cet appareil refuse d’effacer la clé.' })
    else dire(faite ? { ok: true, texte: 'Clé enregistrée sur cet appareil.' } : { ok: false, texte: 'Cet appareil refuse de garder la clé : elle servira jusqu’à la fermeture de l’application.' })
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
        Pour compter la caisse à partir de photos, l’application demande à Claude, avec votre compte Anthropic. C’est un service payant, à part de
        l’application&nbsp;: chaque analyse est facturée sur ce compte.
      </p>
      <ol className="etapes">
        <li>
          Ouvrez{' '}
          <a href="https://platform.claude.com/" target="_blank" rel="noopener noreferrer">
            la console Anthropic
          </a>{' '}
          et créez‑y un compte. Un abonnement à Claude ne suffit pas&nbsp;: la console se paie à part.
        </li>
        <li>Achetez‑y un peu de crédit, et fixez un plafond de dépense. {typo(PRIX)}</li>
        <li>
          Créez une clé réservée à TchouTchou, copiez‑la, puis collez‑la ici. Une clé est un long mot de passe qui donne accès à votre compte&#x202f;; dans
          la console, elle s’appelle {'«\u00a0API key\u00a0»'}.
        </li>
      </ol>
      <div className="champ">
        <label htmlFor="cle-anthropic">Clé Anthropic</label>
        <input
          id="cle-anthropic"
          ref={champ}
          type={visible ? 'text' : 'password'}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={message?.ok === false}
          aria-describedby="cle-retour cle-etat"
          placeholder={cle ? 'Coller une nouvelle clé' : 'Coller la clé'}
          value={saisie}
          onChange={(e) => {
            setSaisie(e.target.value)
            // Plus rien de tapé : la case parle de nouveau de la clé qu'on a.
            if (cle && e.target.value.trim() === '') setSeSouvenir(null)
            // Le message d'avant ne parle plus de ce qui est tapé là.
            setMessage(null)
          }}
        />
        <label className="case">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          Afficher ce que j’ai collé
        </label>
        <p id="cle-retour" ref={retour} className={message ? (message.ok ? 'avis reponse' : 'avis alerte reponse') : 'reponse'} role="status">
          {message ? typo(message.texte) : saisie.trim() !== '' ? <strong className="attente-saisie">Pas encore enregistrée.</strong> : null}
          {message?.ok && precedente && (
            <button
              type="button"
              className="bouton"
              onClick={() => {
                retablir()
                dire({ ok: true, texte: 'Changement annulé.' })
              }}
            >
              Annuler
            </button>
          )}
        </p>
      </div>
      <label className="case">
        <input type="checkbox" checked={seSouvenir} aria-describedby="cle-en-clair" onChange={(e) => cocher(e.target.checked)} />
        Se souvenir de la clé sur cet appareil
      </label>
      {/* Le risque se dit en une phrase avant de cocher, puis en entier, en taille normale ; la région existe toujours, un lecteur d'écran l'annonce. */}
      <div id="cle-en-clair" role="status">
        {seSouvenir ? (
          <p className="avis">
            {gardee ? 'La clé est écrite' : 'Une fois enregistrée, la clé sera écrite'} en clair dans le navigateur&nbsp;: les extensions du navigateur, et les autres pages publiées à la même adresse que
            TchouTchou, peuvent la lire. Prenez une clé qui ne sert qu’ici, avec un plafond de dépense.
          </p>
        ) : (
          <p className="note">
            Sans cette case, la clé est oubliée à la fermeture de l’application&nbsp;: il faudra la recoller. Cochée, la clé est écrite en clair dans ce
            navigateur.
          </p>
        )}
      </div>
      <p className="note" id="cle-etat">
        {!cle ? 'Aucune clé.' : gardee ? 'Une clé est enregistrée sur cet appareil.' : 'Une clé est en mémoire, jusqu’à la fermeture de l’application.'} Elle
        n’est ni dans les liens de partage, ni envoyée ailleurs que chez Anthropic, au moment d’une analyse. Vous pouvez l’effacer ici à tout moment&#x202f;;
        pour qu’elle ne serve plus nulle part, supprimez‑la aussi dans la console Anthropic.
      </p>
      <div className="actions">
        <button type="submit" className={saisie.trim() === '' ? 'bouton' : 'bouton principal'}>
          Enregistrer la clé
        </button>
        {cle && (
          <button
            type="button"
            className="bouton discret"
            onClick={() => {
              effacer()
              setSaisie('')
              dire({ ok: true, texte: 'Clé effacée de cet appareil.' })
              champ.current?.focus()
            }}
          >
            Effacer la clé
          </button>
        )}
        {comptageOuvert && (
          <button type="button" className={suite} onClick={() => aller('rails')}>
            Reprendre le comptage
          </button>
        )}
        {cle && attendCle && !comptageOuvert && (
          <button
            type="button"
            className={suite}
            onClick={() => {
              revenirDeLaCle()
              aller('idees')
            }}
          >
            {typo('Revenir à « Demander à Claude »')}
          </button>
        )}
      </div>
    </form>
  )
}

/** L'interrupteur du chantier : la vue de tous les jours ne change pas, la nouvelle se montre à côté. */
function NouvelleVue() {
  const [voulue, setVoulue] = useState(nouvelleVueVoulue)
  return (
    <div className="calme">
      <p className="note" id="aide-nouvelle-vue">
        {typo('En chantier : elle montre la voie, le paysage et votre train qui roule et s’entend, avec sa petite carte, son pupitre et l’air des clochettes ; elles ne s’y voient pas encore, et des boutons manquent. Avec cette case, ouvrez un circuit « En relief » : deux boutons servent à comparer.')}
      </p>
      <label>
        <input
          type="checkbox"
          aria-describedby="aide-nouvelle-vue"
          checked={voulue}
          onChange={(e) => {
            garderNouvelleVue(e.target.checked)
            setVoulue(e.target.checked)
          }}
        />
        Comparer avec la nouvelle vue
      </label>
    </div>
  )
}

/**
 * Réglages attend derrière la porte des grands. Elle se referme dès qu'on quitte l'onglet :
 * le téléphone rendu à l'enfant ne laisse ni les mesures, ni la copie, ni la clé à sa portée.
 */
export function Reglages() {
  const [entre, setEntre] = useState(false)
  // Venu de « Saisir ma clé » : un adulte arrive exprès, le champ de la porte l'attend.
  const [attendu] = useState(cleAttendue)
  // Reparti sans entrer : la demande d'aller à la clé ne vaut plus pour la visite suivante.
  useEffect(() => () => {
    cleVisee()
    oublierSection()
  }, [])
  if (entre) return <ReglagesOuverts />
  return (
    <section className="page">
      <h1>Réglages</h1>
      <PorteAdulte entrer={() => setEntre(true)} attendu={attendu} />
    </section>
  )
}

function ReglagesOuverts() {
  const { cotes, definirCotes } = useMagasin()
  const coupe = useSansRelief()
  // La porte vient de s'ouvrir : le clavier et le lecteur d'écran repartent du titre, pas du début de la page.
  const titre = useRef<HTMLHeadingElement>(null)
  const demande = useSection((s) => s.fois)
  useEffect(() => {
    // Et la page repart du haut : la porte a pu être défilée (texte agrandi, clavier ouvert).
    window.scrollTo(0, 0)
    // Venu pour les mesures ou pour la copie : on arrive sur leur titre. De même quand une mesure refusée attend sa correction.
    const section = sectionVisee() ?? (useSaisies.getState().refus ? 'mesures' : null)
    const intitule = section && document.getElementById(`reglages-${section}`)
    if (intitule) intitule.scrollIntoView({ block: 'start' })
    ;(intitule || titre.current)?.focus({ preventScroll: true })
  }, [demande])
  const enregistrees = texteDepuisCotes(cotes)
  const attente = useSaisies((s) => s.mesures)
  const saisie = { ...enregistrees, ...attente }
  const enAttente = CHAMPS.some((c) => !memeTexte(saisie[c.cle], enregistrees[c.cle]))
  // Le refus reste avec la mesure refusée, d'un écran à l'autre ; la réussite ne se dit qu'une fois.
  const pour = JSON.stringify(enregistrees)
  const garde = useSaisies((s) => s.refus)
  const refus = garde?.pour === pour ? garde : null
  const fautive = (champ: keyof Mesures) => refus?.erreurs.some((e) => e.champ === champ) ?? false
  const [reussite, setReussite] = useState<string | null>(null)
  const message = refus ? { ok: false, texte: `${refus.erreurs.map((e) => e.texte).join(' ')} Les mesures sont en centimètres. Rien n’a été changé.` } : reussite ? { ok: true, texte: reussite } : null
  // `essai` change à chaque enregistrement : le même refus deux fois de suite se revoit et s'annonce de nouveau.
  const [essai, setEssai] = useState(0)
  const reponse = useRef<HTMLDivElement>(null)
  const champs = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (essai === 0) return
    // Le clavier va à la mesure à corriger ; la réponse, au-dessus des champs, vient sous les yeux.
    champs.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus({ preventScroll: true })
    reponse.current?.scrollIntoView({ block: 'nearest' })
  }, [essai])
  const reussir = (nouvelles: Parameters<typeof definirCotes>[0], texte: string) => {
    definirCotes(nouvelles)
    useSaisies.setState({ mesures: {}, refus: null })
    setReussite(texte)
    setEssai((n) => n + 1)
  }

  const enregistrer = () => {
    // Seules les mesures retouchées viennent de l'écran : relire les autres les arrondirait.
    const mesures = { ...mesuresDepuisCotes(cotes), ...Object.fromEntries(Object.entries(attente).map(([cle, t]) => [cle, enMm(t)])) }
    const erreurs = erreursMesures(mesures, cotes.largeur)
    const nouvelles = erreurs.length > 0 ? null : cotesDepuisMesures(mesures, cotes)
    if (!nouvelles) {
      useSaisies.setState({ refus: { pour, erreurs } })
      setEssai((n) => n + 1)
      return
    }
    reussir(nouvelles, 'Mesures enregistrées. Les circuits sont recalculés avec vos rails.')
  }

  return (
    <section className="page">
      <h1 ref={titre} tabIndex={-1}>
        Réglages
      </h1>
      {/* Un parent pressé de couper le relief ou le jeu n'a pas tout l'écran à faire défiler (issue 1093). */}
      <button
        type="button"
        className="bouton discret vers-bois"
        onClick={() => {
          const bois = document.getElementById('reglages-bois')
          bois?.focus({ preventScroll: true })
          bois?.scrollIntoView()
        }}
      >
        {typo('Revenir au circuit en bois')}
      </button>
      {/* Ce qui rend l'application lisible et supportable d'abord : on ne le cherche pas sous une clé payante. */}
      <h2>Pour mieux lire</h2>
      <LectureConfortable />

      <h2>Au calme</h2>
      <Calme />

      <h2>Sans rien à gagner</h2>
      <JeuTranquille />

      <h2>Un profil par enfant</h2>
      <ProfilsParEnfant />

      <h2 id="reglages-bois" tabIndex={-1}>
        {typo('Revenir au circuit en bois')}
      </h2>
      <PauseRelief />

      <h2>Avant de monter</h2>
      <PlateauAuChoix />

      <h2>Toujours pareil</h2>
      <CommencerPrefere />

      <h2 id="reglages-mesures" tabIndex={-1}>Mesurer mes rails</h2>
      <p className="chapo">
        Ikea ne publie pas les dimensions de ses rails. Mesurez trois choses à la règle pour que les circuits tombent juste.
      </p>
      <form
        ref={champs}
        className="mesures"
        onSubmit={(e) => {
          e.preventDefault()
          enregistrer()
        }}
      >
        {/* Au-dessus des champs : en revenant sur l'écran, la raison d'un refus se lit sans défiler. La région existe toujours. */}
        <div ref={reponse} className="reponse-mesures" role="status" id="reponse-mesures">
          {message ? (
            <p key={essai} className={message.ok ? 'avis' : 'avis alerte'}>
              {typo(message.texte)}
            </p>
          ) : (
            enAttente && <p className="attente-saisie">Mesures pas encore enregistrées.</p>
          )}
        </div>
        {CHAMPS.map((c) => (
          <label key={c.cle}>
            <span>{c.nom}</span>
            <small>{c.aide}</small>
            <span className="saisie">
              <input
                type="text"
                inputMode="decimal"
                aria-invalid={fautive(c.cle)}
                aria-describedby={fautive(c.cle) ? 'reponse-mesures' : undefined}
                value={saisie[c.cle]}
                onChange={(e) => {
                  // Revenu à la mesure enregistrée, le champ n'est plus en attente : il la suit de nouveau.
                  const mesures = { ...attente, [c.cle]: e.target.value }
                  if (memeTexte(e.target.value, enregistrees[c.cle])) delete mesures[c.cle]
                  // La raison d'une autre mesure reste : elle est toujours vraie.
                  const erreurs = refus?.erreurs.filter((x) => x.champ !== c.cle && x.avec !== c.cle) ?? []
                  useSaisies.setState({ mesures, refus: erreurs.length > 0 ? { pour, erreurs } : null })
                  setReussite(null)
                }}
              />
              cm
            </span>
          </label>
        ))}
        <div className="actions">
          <button type="submit" className={enAttente ? 'bouton principal' : 'bouton'}>
            Enregistrer mes mesures
          </button>
          <button
            type="button"
            className="bouton discret"
            onClick={() => reussir(COTES_DEFAUT, 'Mesures d’origine remises.')}
          >
            Remettre les mesures d’origine
          </button>
        </div>
      </form>

      <h2 id="reglages-copie" tabIndex={-1}>Une copie de secours</h2>
      <CopieDonnees />

      <InstallerReglages />

      <h2>Les étoiles du jeu</h2>
      <EtoilesDuJeu />

      <h2>Compter avec des photos</h2>
      <CleAnthropic />

      {!coupe && (
        <>
          <h2>La nouvelle vue en relief</h2>
          <NouvelleVue />
        </>
      )}

      <h2>Les sons du train</h2>
      <div className="sons">
        <p>
          Les moteurs, les avertisseurs, les roues sur les rails, la clochette, le passage à niveau, le carillon et l’ambiance sont de vrais enregistrements, placés
          dans le domaine public par ceux qui les ont publiés sur Freesound. Le carillon de gare joue, sur une cloche enregistrée, quatre notes
          qui rappellent le carillon de Westminster, un air ancien, sur un rythme à nous. Les bruits de la gare et du paysage sont fabriqués par l’application.
          Si un son n’arrive pas, l’application le fabrique elle‑même.
        </p>
<details>
          <summary>Les {SONS.length} enregistrements et leurs auteurs</summary>
          <ul aria-label="Enregistrements utilisés">
            {SONS.map((s) => (
              <li key={s.id}>
                <strong>{typo(s.role)}</strong>
                <a href={s.adresse} target="_blank" rel="noopener noreferrer" aria-label={typo(`Voir sur Freesound (nouvel onglet) : ${s.role}`)}>
                  Voir sur Freesound (nouvel onglet)
                </a>
                <span>
                  {/* Un titre d'origine est souvent un nom de fichier : il se lit, il n'est pas le lien. */}
                  «&nbsp;<span lang={s.affiche ? undefined : 'en'}>{s.affiche ?? s.titre}</span>&nbsp;», par {s.auteur}.{' '}
                  <span lang="en">{s.licence.replace(' 0', '\u00a00')}</span>, relue le {s.consulteLe.split('-').reverse().join('/')}.
                </span>
              </li>
            ))}
          </ul>
        </details>
        <p className="note">
          <a href={ADRESSE_CC0} target="_blank" rel="noopener noreferrer">
            Ce que permet la licence Creative Commons&nbsp;0
          </a>
          Ces sons sont servis par l’application elle‑même&nbsp;: les écouter n’envoie rien à Freesound.
        </p>
      </div>

      <h2>Vos données</h2>
      <p className="donnees">
        Votre caisse, vos mesures et vos circuits gardés restent sur cet appareil. Une seule chose en sort&nbsp;: quand vous lancez vous‑même un
        comptage par photo, les photos choisies, la liste des pièces et vos mesures partent chez Anthropic, avec votre clé. Anthropic les
        traite, et peut les conserver, selon{' '}
        <a href={REGLES_ANTHROPIC} target="_blank" rel="noopener noreferrer">
          ses propres règles
        </a>
        . L’application, elle, ne garde aucune photo.
      </p>

      <Version />
    </section>
  )
}
