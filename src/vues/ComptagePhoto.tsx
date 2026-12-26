import { useEffect, useMemo, useRef, useState } from 'react'
import { catalogue, type TypePiece } from '../domaine/pieces'
import { useCle, viserCle } from '../etat/cle'
import { useComptage, type Souci } from '../etat/comptage'
import { useMagasin } from '../etat/magasin'
import { PHOTOS_MAX, type Confiance } from '../ia/comptage'
import { ChampNombre } from './ChampNombre'
import { Icone } from './Icone'
import { Picto } from './Picto'

/** Où Anthropic dit ce qu'il fait de ce qu'on lui envoie. */
export const REGLES_ANTHROPIC = 'https://www.anthropic.com/legal/privacy'

/** Le message, et s'il sert à quelque chose de renvoyer les mêmes photos. */
const SOUCIS: Record<Souci, { texte: string; reessayer: boolean }> = {
  cle: { texte: 'La clé a été refusée. Vérifiez‑la dans Réglages.', reessayer: false },
  credit: { texte: 'Votre compte Anthropic n’a plus de crédit. Ajoutez‑en dans la console Anthropic, puis réessayez.', reessayer: true },
  limite: { texte: 'Votre compte Anthropic a atteint sa limite d’utilisation. Attendez quelques minutes, ou relevez la limite dans la console Anthropic.', reessayer: true },
  surcharge: { texte: 'Le service d’Anthropic est surchargé ou en panne. Réessayez dans quelques minutes : rien n’est à changer de votre côté.', reessayer: true },
  reseau: { texte: 'Pas de réseau : l’analyse n’est pas partie. Vérifiez la connexion, puis réessayez.', reessayer: true },
  delai: { texte: 'Le service n’a pas répondu à temps. L’analyse a pu être comptée sur votre compte Anthropic.', reessayer: true },
  refus: { texte: 'Le modèle a refusé d’analyser ces photos. Essayez avec des photos où l’on ne voit que les rails.', reessayer: true },
  illisible: { texte: 'La réponse était illisible. Vous pouvez réessayer.', reessayer: true },
  version: { texte: 'Le service ne comprend plus la demande de cette version de l’application. Réessayer n’y changera rien : mettez l’application à jour, ou comptez à la main.', reessayer: false },
  lourd: { texte: 'Ces photos sont trop lourdes pour un seul envoi. Retirez‑en, puis réessayez.', reessayer: true },
  autre: { texte: 'L’analyse n’a pas abouti, sans que le service dise pourquoi. Vous pouvez réessayer une fois ; sinon, comptez à la main.', reessayer: true },
  photo: { texte: 'Une photo n’a pas pu être lue. Retirez‑la ou reprenez‑la.', reessayer: false },
}

const CONFIANCES: Record<Confiance, string> = {
  sure: 'Sûr',
  moyenne: 'À vérifier',
  faible: 'À recompter',
}

function pluriel(n: number, mot: string): string {
  return `${n} ${mot}${n > 1 ? 's' : ''}`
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
        <ChampNombre valeur={quantite} nom={`Nombre de pièces : ${piece.nom}`} regler={regler} />
        <button type="button" aria-label={`Ajouter une pièce : ${piece.nom}`} onClick={() => regler(quantite + 1)}>
          +
        </button>
      </span>
    </li>
  )
}

export function ComptagePhoto() {
  const { cotes, inventaire, ajouter, remplacerInventaire, aller } = useMagasin()
  const { cle } = useCle()
  const c = useComptage()
  const { photos, etape, souci, resultat, quantites } = c
  const pieces = useMemo(() => catalogue(cotes), [cotes])
  /** La question posée avant un geste qui coûte : l'envoi payant, ou le remplacement de la caisse. */
  const [question, setQuestion] = useState<'envoi' | 'remplacer' | null>(null)
  const titre = useRef<HTMLHeadingElement>(null)
  const demande = useRef<HTMLDivElement>(null)
  const secondes = useSecondes(etape === 'attente' ? c.debut : null)

  // Chaque étape s'ouvre par le haut, et s'annonce.
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus()
  }, [etape])
  useEffect(() => {
    if (!question) return
    demande.current?.scrollIntoView({ block: 'nearest' })
    demande.current?.focus()
  }, [question])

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
        <p className="avis attente" role="status">
          Le train compte les rails… {photos.length > 1 ? `Vos ${photos.length} photos sont` : 'Votre photo est'} chez Anthropic. Le plus souvent, c’est fait en
          moins d’une minute.
        </p>
        <p className="note chrono">
          Depuis {secondes} s.
          {secondes >= 60 && ' C’est plus long que d’habitude : vous pouvez encore attendre, trois minutes au plus.'}
        </p>
        <div className="actions">
          <button type="button" className="bouton" onClick={c.arreter}>
            Arrêter
          </button>
        </div>
        <p className="note">Arrêter n’annule pas la dépense : une analyse déjà partie peut être comptée sur votre compte.</p>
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
            : `${pluriel(trouve, 'pièce')} trouvée${trouve > 1 ? 's' : ''}. Corrigez ce qui ne va pas avant d’ajouter à la caisse.`}
        </p>
        <Vignettes retirable={false} />
        {resultat.remarques.length > 0 && (
          <details className="avis" open={resultat.remarques.length <= 3}>
            <summary>{pluriel(resultat.remarques.length, 'remarque')}</summary>
            <ul className="remarques">
              {resultat.remarques.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </details>
        )}
        {vues.length > 0 && <ul className="pieces">{vues.map(ligne)}</ul>}
        <div className="actions">
          <button
            type="button"
            className="bouton principal"
            disabled={trouve === 0}
            onClick={() => {
              ajouter(contenu)
              c.oublier(true)
            }}
          >
            <Icone nom="caisse" />
            Ajouter à la caisse
          </button>
        </div>
        <details className="autres" open={vues.length === 0}>
          <summary>
            Pièces pas vues sur les photos ({autres.length})
          </summary>
          <ul className="pieces">{autres.map(ligne)}</ul>
        </details>
        {question === 'remplacer' ? (
          <div className="avis alerte question" role="group" aria-labelledby="titre-remplacer" tabIndex={-1} ref={demande}>
            <h2 id="titre-remplacer">Remplacer toute la caisse ?</h2>
            <p>
              {dansLaCaisse === 0
                ? `La caisse est vide : elle recevra les ${pluriel(trouve, 'pièce')} de ce comptage.`
                : `La caisse contient ${pluriel(dansLaCaisse, 'pièce')} : tout sera retiré, et remplacé par les ${pluriel(trouve, 'pièce')} de ce comptage.`}
            </p>
            <div className="actions">
              <button type="button" className="bouton" onClick={() => setQuestion(null)}>
                Non, garder la caisse
              </button>
              <button
                type="button"
                className="bouton"
                onClick={() => {
                  remplacerInventaire(contenu)
                  c.oublier(true)
                }}
              >
                Oui, remplacer
              </button>
            </div>
          </div>
        ) : (
          <div className="actions secondaires">
            <button type="button" className="bouton discret" disabled={trouve === 0} onClick={() => setQuestion('remplacer')}>
              Remplacer la caisse…
            </button>
            <button type="button" className="bouton discret" onClick={() => c.allerA('choix')}>
              Reprendre les photos (une nouvelle analyse sera facturée)
            </button>
          </div>
        )}
      </section>
    )
  }

  const pleine = photos.length >= PHOTOS_MAX
  const illisibles = photos.map((p, i) => (p.illisible ? i + 1 : 0)).filter((n) => n > 0)
  const s = souci ? SOUCIS[souci] : null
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
        <div className="avis alerte" role="alert">
          <p>
            {s.texte} {photos.length > 0 && 'Vos photos sont toujours là, et la caisse n’a pas changé.'}
          </p>
          <div className="actions">
            {souci === 'cle' && (
              <button type="button" className="bouton" onClick={versReglages}>
                <Icone nom="reglages" />
                Ouvrir Réglages
              </button>
            )}
            {s.reessayer && photos.length > 0 && illisibles.length === 0 && (
              <button type="button" className="bouton" onClick={() => setQuestion('envoi')}>
                <Icone nom="loupe" />
                Réessayer
              </button>
            )}
          </div>
        </div>
      )}
      {c.interrompue && (
        <p className="avis" role="status">
          {c.interrompue === 'arret' ? 'L’analyse a été interrompue.' : 'Une analyse était en cours quand la page s’est fermée : son résultat est perdu.'} Elle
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
      {photos.length === 0 && (
        <ul className="conseils">
          <li>Posez les pièces à plat, sans qu’elles se chevauchent.</li>
          <li>Un type de pièce par tas, si possible.</li>
          <li>Un fond uni : sol, table ou drap.</li>
          <li>Pas besoin de règle ni de pièce de monnaie.</li>
        </ul>
      )}

      {!cle ? (
        <div className="avis">
          <h2>Il manque une clé</h2>
          <p>
            Les photos sont analysées par Claude, avec votre compte Anthropic : c’est un service payant, à part de l’application. Sa clé se saisit
            dans Réglages, où tout est expliqué.{photos.length > 0 && ' Vos photos vous attendent ici.'}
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
            {c.trop && ` Pas plus de ${PHOTOS_MAX} photos à la fois : les autres n’ont pas été gardées.`}
            {c.ecartes === 1 && ' Un fichier n’est pas une photo : il n’a pas été gardé.'}
            {c.ecartes > 1 && ` ${c.ecartes} fichiers ne sont pas des photos : ils n’ont pas été gardés.`}
          </p>
          <Vignettes retirable />
          {illisibles.length > 0 && (
            <p className="avis alerte" role="alert">
              {illisibles.length === 1 ? `La photo ${illisibles[0]} est illisible` : `Les photos ${illisibles.join(', ')} sont illisibles`} : retirez‑
              {illisibles.length === 1 ? 'la' : 'les'} avant d’envoyer.
            </p>
          )}
          {photos.length > 0 && question !== 'envoi' && (
            <div className="actions">
              <button type="button" className="bouton principal" disabled={illisibles.length > 0} onClick={() => setQuestion('envoi')}>
                <Icone nom="loupe" />
                Envoyer et compter
              </button>
            </div>
          )}
          {photos.length > 0 && question === 'envoi' && (
            <div className="avis envoi question" role="group" aria-labelledby="titre-envoi" tabIndex={-1} ref={demande}>
              <h2 id="titre-envoi">Envoyer chez Anthropic ? C’est payant.</h2>
              <p>
                {photos.length > 1 ? `Vos ${photos.length} photos` : 'Votre photo'}, la liste des pièces et les mesures de vos rails partent chez
                Anthropic pour être analysées par Claude. Rien d’autre de la caisse ne part.
              </p>
              <p>
                Anthropic les traite, et peut les conserver, selon{' '}
                <a href={REGLES_ANTHROPIC} target="_blank" rel="noopener noreferrer">
                  ses propres règles
                </a>
                . Si le modèle prévu décline la demande, le service peut la confier à un autre de ses modèles. L’application, elle, ne garde aucune
                photo.
              </p>
              <p>
                <strong>Chaque envoi est facturé sur votre compte Anthropic</strong>, celui de la clé. Le prix dépend du nombre de photos ; il se lit
                dans la console Anthropic.
              </p>
              <div className="actions">
                <button type="button" className="bouton" onClick={() => setQuestion(null)}>
                  Ne pas envoyer
                </button>
                <button type="button" className="bouton principal" onClick={() => {
                    setQuestion(null)
                    void c.lancer(cle, pieces)
                  }}>
                  Oui, envoyer et payer
                </button>
              </div>
            </div>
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
