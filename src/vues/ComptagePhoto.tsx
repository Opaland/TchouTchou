import { useEffect, useMemo, useRef, useState } from 'react'
import { nomVisible } from '../domaine/caisses'
import { catalogue, type TypePiece } from '../domaine/pieces'
import { useCle, viserCle } from '../etat/cle'
import { useComptage, type Souci } from '../etat/comptage'
import { useMagasin } from '../etat/magasin'
import { QUANTITE_MAX, PHOTOS_MAX, type Confiance } from '../ia/comptage'
import { suivreBarre } from './barreCollee'
import { ChampNombre } from './ChampNombre'
import { tirerCode } from './codeAdulte'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { typo } from './typo'

/** Où Anthropic dit ce qu'il fait de ce qu'on lui envoie. */
export const REGLES_ANTHROPIC = 'https://www.anthropic.com/legal/privacy'

/** Aucune analyse réelle n'a encore été facturée : l'écran n'avance aucun montant. À compléter quand un prix aura été relevé. */
export const PRIX = 'Le prix n’a pas encore été mesuré : il monte avec le nombre de photos. Le prix exact se lit dans la console Anthropic.'

/** Le message, et s'il sert à quelque chose de renvoyer les mêmes photos. */
const SOUCIS: Record<Souci, { texte: string; reessayer: boolean }> = {
  cle: { texte: 'La clé a été refusée. Vérifiez‑la dans Réglages.', reessayer: false },
  acces: { texte: 'La clé est bonne, mais ce compte Anthropic n’a pas accès au modèle qui compte les pièces. Regardez les droits de la clé dans la console Anthropic, ou comptez à la main.', reessayer: false },
  credit: { texte: 'Votre compte Anthropic n’a plus de crédit. Ajoutez‑en dans la console Anthropic, puis réessayez.', reessayer: true },
  limite: { texte: 'Votre compte Anthropic a atteint sa limite d’utilisation. Attendez quelques minutes, ou relevez la limite dans la console Anthropic.', reessayer: true },
  surcharge: { texte: 'Le service d’Anthropic est surchargé ou en panne. Réessayez dans quelques minutes : rien n’est à changer de votre côté.', reessayer: true },
  horsligne: { texte: 'Pas de réseau : l’analyse n’est pas partie. Vérifiez la connexion, puis réessayez.', reessayer: true },
  perime: { texte: 'L’application a changé depuis l’ouverture : touchez « Mettre à jour » en haut de l’écran s’il est proposé, sinon rechargez la page, puis réessayez.', reessayer: false },
  reseau: {
    texte: 'La connexion a été coupée en route. L’analyse a pu partir et être comptée sur votre compte Anthropic : vérifiez la connexion avant de réessayer.',
    reessayer: true,
  },
  delai: { texte: 'Le service n’a pas répondu à temps. L’analyse a pu être comptée sur votre compte Anthropic.', reessayer: true },
  refus: { texte: 'Le modèle a refusé d’analyser ces photos. Essayez avec des photos où l’on ne voit que les rails.', reessayer: true },
  illisible: { texte: 'La réponse était illisible. L’analyse a pu être comptée sur votre compte Anthropic. Vous pouvez réessayer.', reessayer: true },
  version: { texte: 'Le service ne comprend plus la demande de cette version de l’application. Réessayer n’y changera rien : mettez l’application à jour, ou comptez à la main.', reessayer: false },
  demande: { texte: 'Le service a refusé la demande, sans raison que l’application reconnaisse : une photo, un réglage du compte Anthropic ou une version trop ancienne de l’application. Essayez avec d’autres photos ; sinon, comptez à la main.', reessayer: false },
  lourd: { texte: 'Ces photos sont trop lourdes pour un seul envoi. Retirez‑en, puis réessayez.', reessayer: true },
  autre: { texte: 'L’analyse n’a pas abouti, sans que le service dise pourquoi. Vous pouvez réessayer une fois ; sinon, comptez à la main.', reessayer: true },
  photo: { texte: 'n’a pas pu être lue : rien n’est parti. Retirez‑la ou reprenez‑la.', reessayer: false },
}

const CONFIANCES: Record<Confiance, string> = {
  sure: 'Sûr',
  moyenne: 'À vérifier',
  faible: 'À recompter',
}

function pluriel(n: number, mot: string): string {
  return `${n} ${mot}${n > 1 ? 's' : ''}`
}

/**
 * Amène une question sous les yeux, au-dessus du menu du bas, dont la hauteur change avec la taille du texte.
 * Si elle est plus haute que la place libre, ce sont ses boutons, en bas, qui restent visibles.
 */
function montrer(bloc: HTMLElement) {
  const menu = document.querySelector('.train')?.getBoundingClientRect().top ?? window.innerHeight
  const r = bloc.getBoundingClientRect()
  const marge = 8
  if (r.bottom > menu - marge) window.scrollBy(0, r.bottom - menu + marge)
  else if (r.top < marge) window.scrollBy(0, Math.max(r.top - marge, r.bottom - menu + marge))
}

/** Le temps écoulé, relu chaque seconde : un écran d'attente qui change, même sans animation. */
function useSecondes(debut: number | null): number {
  const [maintenant, setMaintenant] = useState(() => Date.now())
  useEffect(() => {
    if (debut === null) return
    const tic = window.setInterval(() => setMaintenant(Date.now()), 1000)
    return () => window.clearInterval(tic)
  }, [debut])
  return debut === null ? 0 : Math.max(0, Math.floor((maintenant - debut) / 1000))
}

function Vignettes({ retirable }: { retirable: boolean }) {
  const { photos, retirer, marquerIllisible } = useComptage()
  const liste = useRef<HTMLUListElement>(null)
  if (photos.length === 0) return null
  return (
    <ul className={retirable ? 'photos' : 'photos petites'} ref={liste} tabIndex={-1}>
      {photos.map((p, i) => (
        <li key={p.id} className={p.illisible ? 'illisible' : undefined}>
          <span className="cadre">
            {p.illisible ? (
              <span className="cassee">
                <Icone nom="introuvable" />
                Photo {i + 1} illisible
              </span>
            ) : (
              <img src={p.apercu} alt={`Photo ${i + 1}`} onError={() => marquerIllisible(p.id)} />
            )}
            {!p.illisible && (
              <span className="numero" aria-hidden="true">
                {i + 1}
              </span>
            )}
          </span>
          {retirable && (
            <button
              type="button"
              aria-label={`Retirer la photo ${i + 1}`}
              onClick={() => {
                retirer(p.id)
                // Le bouton disparaît avec sa photo : le focus reste dans la liste, ou revient au titre.
                requestAnimationFrame(() => (liste.current ?? document.querySelector<HTMLElement>('.page h1'))?.focus())
              }}
            >
              Retirer
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

function Ligne({ piece, quantite, confiance, regler }: { piece: TypePiece; quantite: number; confiance?: Confiance; regler: (n: number) => void }) {
  return (
    <li className={quantite > 0 ? 'piece' : 'piece vide'}>
      <Picto id={piece.id} />
      <span className="nom">
        {piece.nom}
        {confiance && <small className={`confiance ${confiance}`}>{CONFIANCES[confiance]}</small>}
      </span>
      <span className="compteur">
        <button type="button" aria-label={`Retirer une pièce : ${piece.nom}`} disabled={quantite === 0} onClick={() => regler(quantite - 1)}>
          −
        </button>
        <ChampNombre valeur={quantite} max={QUANTITE_MAX} nom={`Nombre de pièces : ${piece.nom}`} regler={regler} />
        <button type="button" aria-label={`Ajouter une pièce : ${piece.nom}`} onClick={() => regler(quantite + 1)}>
          +
        </button>
      </span>
    </li>
  )
}

export function ComptagePhoto() {
  const { cotes, inventaire, idCaisse, nomCaisse, autresCaisses, ajouter, remplacerInventaire, arreterAnnulation, aller } = useMagasin()
  const { cle } = useCle()
  const c = useComptage()
  const { photos, etape, souci, resultat, quantites } = c
  const pieces = useMemo(() => catalogue(cotes), [cotes])
  /** La question posée avant un geste qui coûte : l'envoi payant, ou le remplacement de la caisse. */
  const [question, setQuestion] = useState<'envoi' | 'remplacer' | null>(null)
  /** Le nombre que l'adulte doit lire en lettres et taper en chiffres pour qu'un envoi payant parte. */
  const [code, setCode] = useState<readonly [string, number] | null>(null)
  const [tape, setTape] = useState('')
  const [refusCode, setRefusCode] = useState<'vide' | 'faux' | null>(null)
  const titre = useRef<HTMLHeadingElement>(null)
  const demande = useRef<HTMLDivElement & HTMLFormElement>(null)
  const champCode = useRef<HTMLInputElement>(null)
  const boutonEnvoi = useRef<HTMLButtonElement>(null)
  const boutonRemplacer = useRef<HTMLButtonElement>(null)
  /** Le bouton qui a ouvert la question, et la question refermée par « Non » : le focus lui revient. */
  const origine = useRef<HTMLElement | null>(null)
  const refermee = useRef<'envoi' | 'remplacer' | null>(null)
  /** Dès deux caisses, celle qui va changer se nomme : un autre onglet a pu en ouvrir une autre. */
  const nommee = autresCaisses.length > 0 ? `« ${nomVisible(nomCaisse)} »` : null
  // La question parlait de la caisse d'avant : elle se referme, et se repose sur celle-ci si l'on veut.
  const [caisseVue, setCaisseVue] = useState(idCaisse)
  if (caisseVue !== idCaisse) {
    setCaisseVue(idCaisse)
    if (question === 'remplacer') setQuestion(null)
  }
  const derniere = useRef<'envoi' | 'remplacer' | null>(null)
  const secondes = useSecondes(etape === 'attente' ? c.debut : null)

  // Chaque étape s'ouvre par le haut, et s'annonce.
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus()
  }, [etape])
  useEffect(() => {
    const avant = derniere.current
    derniere.current = question
    if (question && demande.current) {
      demande.current.focus({ preventScroll: true })
      montrer(demande.current)
      return
    }
    // Refermée d'elle-même, elle a pu emporter le focus.
    const fermee = refermee.current ?? (avant === 'remplacer' && document.activeElement === document.body ? avant : null)
    refermee.current = null
    if (!fermee) return
    const cible = origine.current?.isConnected ? origine.current : fermee === 'envoi' ? boutonEnvoi.current : boutonRemplacer.current
    cible?.focus()
  }, [question])

  // Échap vaut « Non » : la question se referme, sans rien envoyer ni remplacer (issue 129).
  useEffect(() => {
    if (!question) return
    const echap = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      refermee.current = question
      setQuestion(null)
    }
    document.addEventListener('keydown', echap)
    return () => document.removeEventListener('keydown', echap)
  }, [question])

  // Le refus du nombre allonge la question : ses boutons ne doivent pas glisser sous le menu.
  useEffect(() => {
    if (refusCode && demande.current) montrer(demande.current)
  }, [refusCode])

  /** Compte les appuis restés sans réseau : le même message se redit. */
  const [essai, setEssai] = useState(0)
  const alerte = useRef<HTMLDivElement>(null)

  const demander = (q: 'envoi' | 'remplacer') => {
    // Sans réseau, inutile de parler de payer ni de demander le nombre : rien ne partirait.
    if (q === 'envoi' && navigator.onLine === false) {
      c.signalerHorsLigne()
      setEssai((n) => n + 1)
      requestAnimationFrame(() => {
        alerte.current?.scrollIntoView({ block: 'nearest' })
        alerte.current?.querySelector('button')?.focus({ preventScroll: true })
      })
      return
    }
    origine.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (q === 'envoi') {
      setCode(tirerCode())
      setTape('')
      setRefusCode(null)
    }
    setQuestion(q)
  }
  /** « Non » : la question se referme, et le focus revient d'où l'on venait. */
  const renoncer = () => {
    refermee.current = question
    setQuestion(null)
  }
  const partir = () => {
    if (!cle || !code) return
    const chiffres = tape.trim()
    if (chiffres !== String(code[1])) {
      setRefusCode(chiffres === '' ? 'vide' : 'faux')
      champCode.current?.focus()
      return
    }
    setQuestion(null)
    void c.lancer(cle, pieces)
  }

  const versReglages = () => {
    viserCle()
    aller('reglages')
  }

  if (etape === 'attente') {
    return (
      <section className="page">
        <h1 ref={titre} tabIndex={-1}>
          Analyse en cours
        </h1>
        <div className="voie" aria-hidden="true">
          <span className="defile">
            <Icone nom="locomotive" />
          </span>
        </div>
        {/* Avant le texte : sur un petit écran, ou en gros caractères, « Arrêter » passait sous le menu (issue 129). */}
        <div className="actions">
          <button type="button" className="bouton" onClick={c.arreter}>
            Arrêter
          </button>
        </div>
        <p className="avis attente" role="status">
          {c.parti
            ? `Le train compte les rails… ${photos.length > 1 ? `Vos ${photos.length} photos sont` : 'Votre photo est'} chez Anthropic. Le plus souvent, c’est fait en moins d’une minute.`
            : `Préparation ${photos.length > 1 ? 'des photos' : 'de la photo'}… Rien n’est encore parti.`}
        </p>
        <p className="note chrono">
          Depuis {secondes} s.
          {secondes >= 60 && typo(' C’est plus long que d’habitude : vous pouvez encore attendre, trois minutes au plus.')}
        </p>
        {c.parti && <p className="note">{typo('Arrêter n’annule pas la dépense : une analyse déjà partie peut être comptée sur votre compte.')}</p>}
      </section>
    )
  }

  if (etape === 'relecture' && resultat) {
    const trouve = Object.values(quantites).reduce((s, q) => s + q, 0)
    const dansLaCaisse = Object.values(inventaire).reduce((s, q) => s + q, 0)
    const contenu = Object.fromEntries(Object.entries(quantites).filter(([, q]) => q > 0))
    const vues = pieces.filter((p) => resultat.confiances[p.id])
    const autres = pieces.filter((p) => !resultat.confiances[p.id])
    const ligne = (p: TypePiece) => (
      <Ligne key={p.id} piece={p} quantite={quantites[p.id] ?? 0} confiance={resultat.confiances[p.id]} regler={(n) => c.regler(p.id, n)} />
    )
    return (
      <section className="page">
        <button
          type="button"
          className="retour"
          onClick={() => {
            setQuestion(null)
            c.allerA('choix')
          }}
        >
          <Icone nom="retour" />
          Photos
        </button>
        <h1 ref={titre} tabIndex={-1}>
          Relire le comptage
        </h1>
        <p className="chapo">
          {trouve === 0
            ? 'Aucune pièce reconnue. Reprenez les photos, ou comptez à la main.'
            : `${pluriel(trouve, 'pièce')} dans ce comptage. Corrigez ce qui ne va pas avant d’ajouter à la caisse.`}
        </p>
        <Vignettes retirable={false} />
        {resultat.remarques.length > 0 && (
          <details className="avis" open={resultat.remarques.length <= 3}>
            <summary>{pluriel(resultat.remarques.length, 'remarque')}</summary>
            <ul className="remarques">
              {resultat.remarques.map((r, i) => (
                <li key={i}>{typo(r)}</li>
              ))}
            </ul>
          </details>
        )}
        {vues.length > 0 && <ul className="pieces relues">{vues.map(ligne)}</ul>}
        {autres.length > 0 && (
          <details className="autres" open={vues.length === 0}>
            <summary>
              Pièces pas vues sur les photos ({autres.length})
            </summary>
            <ul className="pieces relues">{autres.map(ligne)}</ul>
          </details>
        )}
        {question === 'remplacer' ? (
          <div className="avis alerte question" role="group" aria-labelledby="titre-remplacer" tabIndex={-1} ref={demande}>
            <h2 id="titre-remplacer">{typo(nommee ? `Remplacer toute la caisse ${nommee} ?` : 'Remplacer toute la caisse ?')}</h2>
            <p>
              {typo(dansLaCaisse === 0
                ? `La caisse ${nommee ? `${nommee} ` : ''}est vide : elle recevra les ${pluriel(trouve, 'pièce')} de ce comptage.`
                : `La caisse ${nommee ? `${nommee} ` : ''}contient ${pluriel(dansLaCaisse, 'pièce')} : tout sera retiré, et remplacé par les ${pluriel(trouve, 'pièce')} de ce comptage.`)}
            </p>
            <div className="actions">
              <button type="button" className="bouton" onClick={renoncer}>
                Non, garder la caisse
              </button>
              <button
                type="button"
                className="bouton"
                onClick={() => {
                  remplacerInventaire(contenu)
                  arreterAnnulation()
                  c.verser(inventaire, idCaisse)
                }}
              >
                Oui, remplacer
              </button>
            </div>
          </div>
        ) : (
          <div className="actions secondaires">
            <button type="button" className="bouton discret" ref={boutonRemplacer} disabled={trouve === 0} onClick={() => demander('remplacer')}>
              {nommee ? typo(`Remplacer ${nommee}…`) : 'Remplacer la caisse…'}
            </button>
            <button type="button" className="bouton discret" onClick={() => c.allerA('choix')}>
              Reprendre les photos (une nouvelle analyse sera facturée)
            </button>
          </div>
        )}
        {/* En dernier, et collée au-dessus du menu : l'action voulue reste sous les yeux, quelle que soit la longueur de la liste. */}
        {question !== 'remplacer' && (
          <div className="actions collante" ref={suivreBarre}>
            <button
              type="button"
              className="bouton principal"
              disabled={trouve === 0}
              onClick={() => {
                ajouter(contenu)
                arreterAnnulation()
                c.verser(inventaire, idCaisse)
              }}
            >
              <Icone nom="caisse" />
              {nommee ? typo(`Ajouter à ${nommee}`) : 'Ajouter à la caisse'}
            </button>
          </div>
        )}
      </section>
    )
  }

  const pleine = photos.length >= PHOTOS_MAX
  const illisibles = photos.map((p, i) => (p.illisible ? i + 1 : 0)).filter((n) => n > 0)
  const s = souci ? SOUCIS[souci] : null
  /** Après un échec, « Réessayer », sous le message, est la seule façon de renvoyer les mêmes photos. */
  const renvoiEnHaut = Boolean(cle && s?.reessayer) && photos.length > 0 && illisibles.length === 0
  return (
    <section className="page">
      <button type="button" className="retour" onClick={c.fermer}>
        <Icone nom="retour" />
        Mes rails
      </button>
      <h1 ref={titre} tabIndex={-1}>
        Compter avec des photos
      </h1>
      {cle && s && (
        <div className="avis alerte" role="alert" ref={alerte}>
          <p key={essai}>
            {typo(souci === 'photo' ? `${illisibles.length === 1 ? `La photo ${illisibles[0]}` : 'Une photo'} ${s.texte}` : s.texte)} {photos.length > 0 && 'Vos photos sont toujours là, et la caisse n’a pas changé.'}
          </p>
          <div className="actions">
            {(souci === 'cle' || souci === 'acces') && (
              <button type="button" className="bouton" onClick={versReglages}>
                <Icone nom="reglages" />
                Ouvrir Réglages
              </button>
            )}
            {renvoiEnHaut && (
              <button type="button" className="bouton principal" onClick={() => demander('envoi')}>
                <Icone nom="loupe" />
                Réessayer
              </button>
            )}
          </div>
        </div>
      )}
      {c.interrompue && (
        <p className="avis" role="status">
          {c.interrompue === 'arret' ? 'L’analyse a été interrompue.' : typo('Une analyse était en cours quand la page s’est fermée : son résultat est perdu.')} Elle
          a pu être comptée sur votre compte Anthropic.
        </p>
      )}
      {resultat && (
        <div className="actions">
          <button type="button" className="bouton" onClick={() => c.allerA('relecture')}>
            Revenir au comptage déjà fait
          </button>
        </div>
      )}
      {/* Sans clé, la première chose à savoir est qu'il en manque une. */}
      {cle && photos.length === 0 && (
        <ul className="conseils">
          <li>Posez les pièces à plat, sans qu’elles se chevauchent.</li>
          <li>Un type de pièce par tas, si possible.</li>
          <li>{typo('Un fond uni : sol, table ou drap.')}</li>
          <li>Pas besoin de règle ni de pièce de monnaie.</li>
        </ul>
      )}

      {!cle ? (
        <div className="avis">
          <h2>Il manque une clé</h2>
          <p>
            {typo('Les photos sont analysées par Claude, avec votre compte Anthropic : c’est un service payant, à part de l’application. Sa clé se saisit dans Réglages, où tout est expliqué.')}{photos.length > 0 && ' Vos photos vous attendent ici.'}
          </p>
          <div className="actions">
            <button type="button" className="bouton principal" onClick={versReglages}>
              <Icone nom="reglages" />
              Saisir ma clé
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="actions">
            <label className={`bouton${photos.length === 0 ? ' principal' : ''}${pleine ? ' inactif' : ''}`}>
              <Icone nom="photo" />
              Prendre une photo
              <input className="cache" type="file" accept="image/*" capture="environment" multiple disabled={pleine} onChange={choisir(c.choisir)} />
            </label>
            <label className={pleine ? 'bouton inactif' : 'bouton'}>
              <Icone nom="images" />
              Choisir des photos
              <input className="cache" type="file" accept="image/*" multiple disabled={pleine} onChange={choisir(c.choisir)} />
            </label>
          </div>
          <p className="note" role="status">
            {photos.length === 0 ? `De 1 à ${PHOTOS_MAX} photos.` : `${pluriel(photos.length, 'photo')} sur ${PHOTOS_MAX}.`}
            {c.trop && typo(` Pas plus de ${PHOTOS_MAX} photos à la fois : les autres n’ont pas été gardées.`)}
            {c.ecartes === 1 && typo(' Un fichier n’est pas une photo : il n’a pas été gardé.')}
            {c.ecartes > 1 && typo(` ${c.ecartes} fichiers ne sont pas des photos : ils n’ont pas été gardés.`)}
          </p>
          <Vignettes retirable />
          {illisibles.length > 0 && souci !== 'photo' && (
            <p className="avis alerte" role="alert">
              {illisibles.length === 1 ? `La photo ${illisibles[0]} est illisible` : `Les photos ${illisibles.join(', ')} sont illisibles`}&nbsp;: retirez‑
              {illisibles.length === 1 ? 'la' : 'les'} avant d’envoyer.
            </p>
          )}
          {photos.length > 0 && question !== 'envoi' && !renvoiEnHaut && (
            <div className="actions collante" ref={suivreBarre}>
              <button type="button" className="bouton principal" ref={boutonEnvoi} disabled={illisibles.length > 0} onClick={() => demander('envoi')}>
                <Icone nom="loupe" />
                Envoyer et compter
              </button>
            </div>
          )}
          {photos.length > 0 && question === 'envoi' && code && (
            <form
              className="avis envoi question"
              role="group"
              aria-labelledby="titre-envoi"
              tabIndex={-1}
              ref={demande}
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                partir()
              }}
            >
              <h2 id="titre-envoi">{typo('Envoyer chez Anthropic ? C’est payant.')}</h2>
              <p>
                {photos.length > 1 ? `Vos ${photos.length} photos` : 'Votre photo'}, la liste des pièces et les mesures de vos rails partent chez
                Anthropic pour être analysées par Claude. Rien d’autre de la caisse ne part.
              </p>
              <p>
                Anthropic les traite, et peut les conserver, selon{' '}
                <a href={REGLES_ANTHROPIC} target="_blank" rel="noopener noreferrer">
                  ses propres règles
                </a>
                &#x202f;; si le modèle prévu décline, le service peut les confier à un autre de ses modèles.
              </p>
              <p>
                <strong>Chaque envoi est facturé sur votre compte Anthropic.</strong> {typo(PRIX)}
              </p>
              {resultat && <p>Le comptage déjà fait, avec vos corrections, sera remplacé par le nouveau.</p>}
              <div className="code">
                <label htmlFor="code-adulte">
                  Pour confirmer qu’un adulte envoie, tapez en chiffres&nbsp;: <strong className="mot">{code[0]}</strong>
                </label>
                <input
                  id="code-adulte"
                  ref={champCode}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  aria-invalid={refusCode !== null}
                  aria-describedby={refusCode ? 'refus-code' : undefined}
                  value={tape}
                  onChange={(e) => {
                    setTape(e.target.value)
                    setRefusCode(null)
                  }}
                />
              </div>
              {refusCode && (
                <p id="refus-code" className="refus" role="alert">
                  {refusCode === 'vide' ? 'Tapez en chiffres le nombre écrit en lettres ci‑dessus.' : 'Ce n’est pas le bon nombre.'} Rien n’est parti.
                </p>
              )}
              <div className="actions">
                <button type="button" className="bouton" onClick={renoncer}>
                  Ne pas envoyer
                </button>
                <button type="submit" className="bouton principal">
                  Oui, envoyer et payer
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  )
}

function choisir(garder: (fichiers: File[]) => void) {
  return (e: React.ChangeEvent<HTMLInputElement>) => {
    const fichiers = Array.from(e.target.files ?? [])
    // Le champ est vidé : reprendre la même photo doit rester possible.
    e.target.value = ''
    garder(fichiers)
  }
}
