import type { CaisseProposee } from '../domaine/lien-caisse'
import { useRetour } from '../etat/retour'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { nomVisible } from '../domaine/caisses'
import { CAISSES_MAX } from '../domaine/sauvegarde'
import { MAX_PAR_GENRE, totalMateriel, VEHICULES } from '../domaine/materiel'
import { catalogue, COFFRETS, indexer, longueurAffichee, RANGEMENT, totalVoie } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { memeCaisse, useComptage } from '../etat/comptage'
import { useSansRelief } from '../etat/pause'
import { MEME_ENDROIT, sansRepetition, useDeuxGestes, useFocusRecu, useSansDoubleAppui } from './appui'
import { BilanCaisse } from './BilanCaisse'
import { ChampNombre } from './ChampNombre'
import { suivreBarre } from './barreCollee'
import { Caisses, EnvoyerCaisse, type GestesCaisses } from './Caisses'
import { ComptagePhoto } from './ComptagePhoto'
import { Etiquettes } from './Etiquettes'
import { Icone } from './Icone'
import { AccesInstaller } from './Installer'
import { Nommer, useSaitNommer } from './Nommer'
import { Picto } from './Picto'
import { QuellePiece } from './QuellePiece'
import { QUANTITE_MAX } from '../ia/comptage'
import { typo } from './typo'

function pluriel(n: number, mot: string): string {
  // Espace insécable : le nombre ne quitte jamais son mot en bout de ligne.
  return `${n}\u00a0${mot}${n > 1 ? 's' : ''}`
}

/** Le détail, pour que la famille le compare à sa caisse : un nombre coupé ne se voit qu'ainsi. */
function detailDe({ inventaire, materiel }: CaisseProposee, noms: (id: string) => string): string[] {
  const vehicules = VEHICULES.flatMap((v) => (materiel[v.id] ? [`${v.nom} : ${materiel[v.id]}`] : []))
  return [...Object.entries(inventaire).map(([id, q]) => `${noms(id)} : ${q}`), ...vehicules]
}

function contenuDe({ inventaire, materiel }: CaisseProposee): string {
  const somme = (o: Record<string, number | undefined>) => Object.values(o).reduce<number>((s, q) => s + (q ?? 0), 0)
  const vehicules = somme(materiel)
  return `${pluriel(somme(inventaire), 'pièce')}${vehicules > 0 ? ` et ${pluriel(vehicules, 'véhicule')}` : ''}`
}

/** L'annulation retrouvée en ouvrant l'application : ce changement-là peut dater de plusieurs jours. */
const avantOuverture = useMagasin.getState().avant
/** De même pour les annulations retrouvées en passant d'une caisse à l'autre. */
const retrouvees = new WeakSet<object>(avantOuverture ? [avantOuverture] : [])

/** Un second appui posé arrive avant qu'on ait vu la barre surgir à la place du coffret. En millisecondes. */
const LE_TEMPS_DE_VOIR = 1200

/** Le temps que les appuis rapprochés sur « + » ou « − » se terminent : seul le dernier nombre s'annonce. En millisecondes. */
const DELAI_ANNONCE = 700
/** Dite, la phrase s'efface : au lecteur d'écran, elle se retrouverait plus bas dans la page, périmée. En millisecondes. */
const DUREE_ANNONCE = 4000

/**
 * Le nombre changé par « + » ou « − », à dire au lecteur d'écran (issue 902). Rien ne se dit tant que les appuis
 * s'enchaînent ; vidée à chaque appui, la phrase s'annonce aussi quand elle revient au même nombre.
 */
function useAnnonceNombre() {
  const [annonce, setAnnonce] = useState('')
  const delai = useRef<number | undefined>(undefined)
  const taire = useCallback(() => {
    window.clearTimeout(delai.current)
    setAnnonce('')
  }, [])
  const annoncer = (nom: string, lire: () => number) => {
    taire()
    delai.current = window.setTimeout(() => {
      setAnnonce(typo(`${nom} : ${lire()}`))
      delai.current = window.setTimeout(taire, DUREE_ANNONCE)
    }, DELAI_ANNONCE)
  }
  useEffect(() => () => window.clearTimeout(delai.current), [])
  return { annonce, annoncer, taire }
}

export function Inventaire() {
  const sansRelief = useSansRelief()
  const { idCaisse, nomCaisse, autresCaisses, inventaire, materiel, cotes, regler, reglerMateriel, ajouter, viderInventaire, aller, avant, materielAvant, plusAvant, annuler, montrerReves, montrerCroiser } = useMagasin()
  const pieces = useMemo(() => catalogue(cotes), [cotes])
  const index = useMemo(() => indexer(pieces), [pieces])
  const rails = totalVoie(inventaire, index)
  const tout = Object.values(inventaire).reduce((s, q) => s + q, 0)
  const vehicules = totalMateriel(materiel)
  const saitNommer = useSaitNommer()
  const comptage = useComptage()
  const { caisseProposee, lienIllisible, repondreCaisse } = useMagasin()
  const bandeau = useRef<HTMLParagraphElement>(null)
  const parPhoto = comptage.ouvert
  const { verse, accuserVersement, versee, lacherVerse } = comptage
  /** Annuler ce changement, c'est annuler le versement du comptage : il sera rendu à relire. */
  const verseeIci = versee !== null && (versee.caisse === undefined || versee.caisse === idCaisse)
  const versementRetenu = verseeIci && memeCaisse(plusAvant[0]?.inventaire ?? avant, versee.avant)
  const rendable = versementRetenu && plusAvant.length === 0
  /** La caisse rendue par la dernière annulation : tant qu'elle n'a pas changé, le bandeau garde sa place sous le doigt. */
  const [rendue, setRendue] = useState<typeof inventaire | null>(null)
  const toutAnnule = !avant && rendue === inventaire
  const [oubli, setOubli] = useState(false)
  const demande = useRef<HTMLDivElement>(null)
  const boutonOubli = useRef<HTMLButtonElement>(null)
  const oubliVu = useRef(false)
  const demandeLien = useRef<HTMLDivElement>(null)
  const titre = useRef<HTMLHeadingElement>(null)
  const caisses = useRef<GestesCaisses>(null)
  const vidage = useDeuxGestes()
  const rendreFocus = useRef<'titre' | 'bandeau' | 'annuler' | null>(null)
  // « Annuler » reçoit le focus de « Oui, vider la caisse » : la même touche, encore enfoncée, ne doit pas tout remettre.
  const { arriver, ignore } = useFocusRecu()

  // La question du lien prend le focus : elle est annoncée, et le clavier est dessus.
  useEffect(() => {
    if (!caisseProposee && !lienIllisible) return
    demandeLien.current?.focus({ preventScroll: true })
    // Les deux réponses à l'écran, au-dessus de la barre collée : une image plus tard, quand sa hauteur est connue.
    // La question d'abord : reçue en bas de la page, elle montrait ses réponses et cachait son titre.
    const image = requestAnimationFrame(() => {
      demandeLien.current?.scrollIntoView({ block: 'nearest' })
      demandeLien.current?.querySelector('.actions')?.scrollIntoView({ block: 'nearest' })
      // Tout ne tient pas (texte agrandi) : la question passe avant ses réponses, « Oui, remplacer » ne se lit pas seul.
      const intitule = demandeLien.current?.querySelector('h2')
      if (intitule && intitule.getBoundingClientRect().top < 0) intitule.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(image)
  }, [caisseProposee, lienIllisible])

  // La réponse fait disparaître le bouton touché : le focus va à ce qui la suit.
  useEffect(() => {
    if (rendreFocus.current === 'titre') titre.current?.focus()
    else if (rendreFocus.current === 'bandeau') bandeau.current?.focus()
    else if (rendreFocus.current === 'annuler') {
      ;(bandeau.current?.querySelector('button') ?? titre.current)?.focus({ preventScroll: true })
      arriver()
    }
    rendreFocus.current = null
  }, [caisseProposee, lienIllisible, avant, arriver])

  // La caisse a changé autrement depuis le versement : il ne s'annule plus, le comptage versé n'a plus à être gardé.
  useEffect(() => {
    if (verseeIci && !versementRetenu) lacherVerse()
  }, [verseeIci, versementRetenu, lacherVerse])

  // La question s'ouvre sous les yeux ; refermée par « Non », elle rend le focus au bouton qui l'a ouverte.
  useEffect(() => {
    if (oubli) {
      demande.current?.scrollIntoView({ block: 'nearest' })
      demande.current?.focus()
    } else if (oubliVu.current) boutonOubli.current?.focus()
    oubliVu.current = oubli
  }, [oubli])

  // Un enfant qui tapote sur un coffret n'en ajoute qu'un, et le bouton reste sous son doigt : la phrase du haut
  // garde sa hauteur quand elle raccourcit, et la page suit quand elle s'allonge.
  const sansDouble = useSansDoubleAppui()
  const { annonce, annoncer, taire } = useAnnonceNombre()
  /** « + » ou « − » sur une pièce : le nombre retenu, borné par le magasin, est celui qui s'annonce. */
  const compter = (id: string, nom: string, n: number) => {
    regler(id, n)
    annoncer(nom, () => useMagasin.getState().inventaire[id] ?? 0)
  }
  const compterVehicule = (id: (typeof VEHICULES)[number]['id'], nom: string, n: number) => {
    reglerMateriel(id, n)
    annoncer(nom, () => useMagasin.getState().materiel[id])
  }
  // Un lien de caisse arrive : sa question a la parole.
  useEffect(() => {
    if (caisseProposee || lienIllisible) taire()
  }, [caisseProposee, lienIllisible, taire])
  const chapo = useRef<HTMLParagraphElement>(null)
  const touche = useRef<{ bouton: HTMLElement; haut: number } | null>(null)
  // L'écran tourné ou élargi : la hauteur retenue ne vaut plus rien, et le doigt n'est plus sur un coffret.
  useEffect(() => {
    let largeur = window.innerWidth
    const liberer = () => {
      if (window.innerWidth === largeur) return
      largeur = window.innerWidth
      if (chapo.current) chapo.current.style.minHeight = ''
    }
    window.addEventListener('resize', liberer)
    return () => window.removeEventListener('resize', liberer)
  }, [])
  /** Ce bouton change la caisse sans bouger à l'écran. */
  const surPlace = (bouton: HTMLElement, geste: () => void) => {
    if (chapo.current) chapo.current.style.minHeight = `${chapo.current.offsetHeight}px`
    touche.current = { bouton, haut: bouton.getBoundingClientRect().top }
    // Un coffret ou une annulation a sa propre annonce : le nombre d'une pièce ne vient pas par-dessus.
    taire()
    geste()
  }
  /** Un coffret ajouté : l'annulation se range dans la barre du bas, toujours sous les yeux, et ne pousse rien. */
  const [enBarre, setEnBarre] = useState(false)
  if (enBarre && (parPhoto || (!avant && !toutAnnule))) setEnBarre(false)
  // La barre surgit parfois sous le doigt qui vient de toucher un coffret : le temps de la voir, elle ne répond pas au même endroit.
  const dernierCoffret = useRef({ instant: -Infinity, x: 0, y: 0 })
  const noterCoffret = (e: MouseEvent) => {
    dernierCoffret.current = { instant: e.timeStamp, x: e.clientX, y: e.clientY }
  }
  const encoreCoffret = (e: MouseEvent) => {
    const d = dernierCoffret.current
    if (e.detail === 0 || e.timeStamp - d.instant >= LE_TEMPS_DE_VOIR || Math.hypot(e.clientX - d.x, e.clientY - d.y) > MEME_ENDROIT) return false
    noterCoffret(e)
    return true
  }
  useLayoutEffect(() => {
    const t = touche.current
    if (t) window.scrollBy(0, t.bouton.getBoundingClientRect().top - t.haut)
  }, [inventaire])

  // Après un grand changement, l'annulation doit être sous les yeux, pas plus haut ou plus bas dans la page.
  useEffect(() => {
    // Un coffret ou « Annuler » touché : la page ne bouge pas.
    const surPlace = touche.current?.bouton
    touche.current = null
    // Recouvert par la barre qui vient d'arriver, le coffret remonte juste au-dessus d'elle.
    const barreDuBas = bandeau.current?.closest('.barre-suite')
    if (surPlace?.closest('.coffrets') && barreDuBas) {
      window.scrollBy(0, Math.max(0, surPlace.getBoundingClientRect().bottom + 16 - barreDuBas.getBoundingClientRect().top))
    }
    if (parPhoto || !avant || surPlace) return
    bandeau.current?.scrollIntoView({ block: 'nearest' })
    if (verse) {
      window.scrollTo(0, 0)
      bandeau.current?.focus()
      accuserVersement()
    }
  }, [avant, parPhoto, verse, accuserVersement])

  // Le bouton « retour » du téléphone referme le comptage par photos ; ce qui est en cours y reste.
  useRetour(parPhoto, comptage.fermer)

  // Les étiquettes à imprimer : au retour, le bouton qui y menait est à l'écran et garde le clavier.
  const [etiquettes, setEtiquettes] = useState(false)
  const versEtiquettes = useRef<HTMLButtonElement>(null)
  const sortiDesEtiquettes = useRef(false)
  useEffect(() => {
    if (!etiquettes && sortiDesEtiquettes.current) {
      versEtiquettes.current?.scrollIntoView({ block: 'center' })
      versEtiquettes.current?.focus({ preventScroll: true })
    }
    sortiDesEtiquettes.current = etiquettes
  }, [etiquettes])

  if (parPhoto) return <ComptagePhoto />
  if (etiquettes) return <Etiquettes fermer={() => setEtiquettes(false)} />

  // Vider la caisse emporte aussi les trains, comptés bien plus bas dans la page : le bandeau le dit.
  const partis = !toutAnnule && vehicules === 0 && materielAvant !== null ? totalMateriel(materielAvant) : 0
  const nombreAnnulable = plusAvant.length > 0 ? ` (${plusAvant.length + 1})` : ''
  const annulation = (avant || toutAnnule) && (
    <p className={enBarre ? 'annulation' : 'avis annulation'} role="status" tabIndex={-1} ref={bandeau}>
      <span className="dit">
        {typo(`${toutAnnule ? 'La caisse est comme avant' : avant && retrouvees.has(avant) ? 'Dernier changement de la caisse' : 'La caisse vient de changer'} : ${pluriel(tout, 'pièce')}${vehicules > 0 ? ` et ${pluriel(vehicules, 'véhicule')}` : ''} maintenant.${partis > 1 ? ' Les trains sont partis aussi.' : partis === 1 ? ' Le véhicule est parti aussi.' : ''}`)}
      </span>
      <button
        type="button"
        className="bouton"
        aria-disabled={toutAnnule || undefined}
        onKeyDown={sansRepetition}
        onClick={(e) => {
          if (toutAnnule || ignore(e) || encoreCoffret(e)) return
          surPlace(e.currentTarget, annuler)
          if (plusAvant.length === 0) setRendue(useMagasin.getState().inventaire)
          if (rendable) comptage.rendre()
        }}
      >
        {toutAnnule ? 'C’est annulé' : <span>Annuler<span className="complement"> ce changement</span>{nombreAnnulable}</span>}
      </button>
    </p>
  )
  const barre = rails > 0 || enBarre

  return (
    <section className="page">
      <h1 tabIndex={-1} ref={titre}>
        Mes rails
      </h1>
      <AccesInstaller />
      <p className="chapo" ref={chapo}>
        {tout === 0 && vehicules === 0
          ? 'Pour recevoir des idées de circuits, dites ce qu’il y a dans la caisse. Le plus rapide : toucher vos coffrets.'
          : typo(tout === 0
            ? `${pluriel(vehicules, 'véhicule')} dans la caisse, et pas encore de rail.`
            : `${pluriel(tout, 'pièce')} dans la caisse, dont ${pluriel(rails, 'rail')}${vehicules > 0 ? `, et ${pluriel(vehicules, 'véhicule')}` : ''}.`)}
      </p>

      <Caisses
        ref={caisses}
        change={() => {
          const a = useMagasin.getState().avant
          if (a) retrouvees.add(a)
          setEnBarre(false)
          setRendue(null)
          taire()
        }}
      />

      {!enBarre && annulation}

      {caisseProposee && (
        <div className="avis alerte question" role="group" aria-labelledby="titre-lien-caisse" tabIndex={-1} ref={demandeLien}>
          <h2 id="titre-lien-caisse">{typo(autresCaisses.length > 0 ? `Remplacer « ${nomVisible(nomCaisse)} » par la caisse du lien ?` : 'Remplacer la caisse par celle du lien ?')}</h2>
          <p>{typo(`Ce lien contient ${contenuDe(caisseProposee)}. La caisse d’aujourd’hui sera remplacée, et cela pourra s’annuler.${Object.keys(materiel).some((g) => materiel[g as keyof typeof materiel] > 0 && !(g in caisseProposee.materiel)) ? ' Les véhicules que le lien ne cite pas restent.' : ''}`)}</p>
          {caisseProposee.illisibles && (
            <p>
              <strong>{typo('Une partie du lien est illisible et ne sera pas reprise.')}</strong>{typo(' Vérifiez la liste ci-dessous.')}
            </p>
          )}
          <div className="actions">
            <button type="button" className="bouton"
            onClick={() => {
              rendreFocus.current = 'bandeau'
              repondreCaisse(true)
            }}
          >
              Oui, remplacer
            </button>
            <button type="button" className="bouton"
            onClick={() => {
              rendreFocus.current = 'titre'
              repondreCaisse(false)
            }}
          >
              Non, garder la mienne
            </button>
            {/* Sur une caisse vide, il n'y a rien à mettre de côté. */}
            {(tout > 0 || vehicules > 0) && autresCaisses.length < CAISSES_MAX - 1 && (
              <button type="button" className="bouton"
              onClick={() => {
                // Un nom tapé pour la caisse d'aujourd'hui s'enregistre d'abord ; refusé, on reste sur elle.
                if (!caisses.current?.enregistrerNom()) return
                rendreFocus.current = 'titre'
                repondreCaisse('ajouter')
                caisses.current.direRecue()
              }}
            >
                En faire une caisse de plus
              </button>
            )}
          </div>
          {/* Après les réponses : une longue caisse ne chasse pas la question hors d'un petit écran. */}
          <ul className="contenu-lien">
            {detailDe(caisseProposee, (id) => index.get(id)?.nom ?? id).map((ligne) => (
              <li key={ligne}>{typo(ligne)}</li>
            ))}
          </ul>
        </div>
      )}

      {lienIllisible && (
        <div className="avis alerte question" role="group" aria-labelledby="titre-lien-illisible" tabIndex={-1} ref={demandeLien}>
          <h2 id="titre-lien-illisible">Ce lien de caisse est illisible</h2>
          <p>{typo('Il a peut-être été coupé en le recopiant : redemandez-le, en entier. Votre caisse n’a pas changé.')}</p>
          <div className="actions">
            <button
              type="button"
              className="bouton"
              onClick={() => {
                rendreFocus.current = 'titre'
                repondreCaisse(false)
              }}
            >
              D’accord
            </button>
          </div>
        </div>
      )}

      {comptage.interrompue === 'rechargement' && (
        <div className="avis alerte" role="status">
          <p>{typo('Une analyse de photos était en cours quand la page s’est fermée : son résultat est perdu, et elle a pu être comptée sur votre compte Anthropic.')}</p>
          <div className="actions">
            <button
              type="button"
              className="bouton"
              onClick={() => {
                comptage.accuserPerte()
                titre.current?.focus({ preventScroll: true })
              }}
            >
              Compris
            </button>
          </div>
        </div>
      )}
      {comptage.resultat && !oubli && (
        <div className="avis" role="status">
          <p>{typo(`Un comptage par photo attend d’être relu : il n’est pas encore dans la caisse.${autresCaisses.length > 0 ? ` Il ira dans celle qui est ouverte, « ${nomVisible(nomCaisse)} ».` : ''}`)}</p>
          <div className="actions">
            <button
              type="button"
              className="bouton"
              onClick={() => {
                comptage.ouvrir()
                // Même si des photos sont restées choisies : le bouton mène à la relecture, pas à l'écran des photos.
                comptage.allerA('relecture')
              }}
            >
              Relire le comptage
            </button>
            <button type="button" className="bouton discret" ref={boutonOubli} onClick={() => setOubli(true)}>
              L’oublier
            </button>
          </div>
        </div>
      )}
      {comptage.resultat && oubli && (
        <div className="avis alerte question" role="group" aria-labelledby="titre-oubli" tabIndex={-1} ref={demande}>
          <h2 id="titre-oubli">{typo('Oublier ce comptage ?')}</h2>
          <p>Il a été payé, et il n’est pas encore dans la caisse. Une fois oublié, il faudra une nouvelle analyse, payante, pour le retrouver.</p>
          <div className="actions">
            <button type="button" className="bouton" onClick={() => setOubli(false)}>
              Non, le garder
            </button>
            <button
              type="button"
              className="bouton"
              onClick={() => {
                oubliVu.current = false
                setOubli(false)
                comptage.oublier()
              }}
            >
              Oui, l’oublier
            </button>
          </div>
        </div>
      )}

      <h2>Ajouter un coffret</h2>
      <p className="note">{typo('Contenu compté sur des photos : à vérifier sur votre boîte.')}</p>
      <ul className="coffrets">
        {COFFRETS.map((c) => (
          <li key={c.id}>
            <button type="button" className="bouton" onClick={(e) => {
              noterCoffret(e)
              sansDouble(e, () => surPlace(e.currentTarget, () => {
                // Un bandeau déjà sous les yeux y reste : le retirer ferait bouger la page.
                const cadre = bandeau.current?.getBoundingClientRect()
                if (!cadre || cadre.top < 0) setEnBarre(true)
                ajouter(c.contenu, c.vehicules)
              }))
            }}>
              {typo(`Ajouter ${c.nom}`)}
            </button>
          </li>
        ))}
      </ul>
      <p className="note">
        {typo(
          'Ikea ne publie pas le contenu de ses coffrets. Le tunnel y porte le pont. Les coffrets de 20 et de 45 pièces ajoutent aussi leur train, trois véhicules (une locomotive et deux wagons).',
        )}
      </p>

      {/* Du côté des parents, et seulement avec une caisse : sans elle, tout « manquerait ». */}
      {rails > 0 && (
        <div className="actions">
          <button type="button" className="bouton" data-carte="ecran-reves" onClick={() => montrerReves(true)}>
            <Icone nom="etoile" />
            Circuits de rêve
          </button>
          <button type="button" className="bouton" data-carte="ecran-croiser" onClick={() => montrerCroiser(true)}>
            <Icone nom="locomotive" />
            Croiser deux trains
          </button>
        </div>
      )}

      <h2>Pièce par pièce</h2>
      <p className="cache annonce-nombre" role="status">
        {annonce}
      </p>
      {saitNommer && <p className="note">{typo('Touchez le dessin d’une pièce : elle dit son nom. Cela ne change pas son nombre.')}</p>}
      <QuellePiece pieces={pieces} cotes={cotes} inventaire={inventaire} ajouter={(p) => compter(p.id, p.nom, (inventaire[p.id] ?? 0) + 1)} />
      {RANGEMENT.map((rayon, r) => (
        <div key={rayon.nom} className="rayon">
          <h3 id={`rayon-${r}`}>{rayon.nom}</h3>
          <ul className="pieces" aria-labelledby={`rayon-${r}`}>
            {rayon.pieces.map((id) => {
              const p = index.get(id)
              if (!p) return null
              const q = inventaire[p.id] ?? 0
              // Une seule règle pour toutes : au centimètre, et « environ » quand la mesure vient d'une photo.
              const longueur = longueurAffichee(p)
              return (
                <li key={p.id} className={q > 0 ? 'piece' : 'piece vide'}>
                  <Nommer id={p.id} nom={p.nom}>
                    <Picto id={p.id} />
                    <span className="nom">
                      {p.nom}
                      {longueur && <small>{typo(longueur)}</small>}
                    </span>
                  </Nommer>
                  <span className="compteur">
                    {/* À zéro, éteint par `aria-disabled` : un bouton `disabled` perd le focus du clavier. */}
                    <button type="button" aria-label={`Retirer une pièce : ${p.nom}`} aria-disabled={q === 0 || undefined} onClick={() => q > 0 && compter(p.id, p.nom, q - 1)}>
                      −
                    </button>
                    <ChampNombre valeur={q} max={QUANTITE_MAX} nom={`Nombre de pièces : ${p.nom}`} regler={(n) => {
                      // Le champ dit lui-même ce qu'on y tape.
                      taire()
                      regler(p.id, n, true)
                    }} />
                    <button type="button" aria-label={`Ajouter une pièce : ${p.nom}`} aria-disabled={q >= QUANTITE_MAX || undefined} onClick={() => q < QUANTITE_MAX && compter(p.id, p.nom, q + 1)}>
                      +
                    </button>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ))}

      <p className="note">
        {typo('Les longueurs marquées « environ » ont été mesurées sur une photo, pas à la règle : elles peuvent être fausses d’un centimètre ou deux. Si un circuit ferme mal, mesurez la pièce à la règle : elle est peut-être un peu plus longue ou plus courte que prévu.')}
      </p>
      <p className="note">
        {typo('Les aiguillages à gauche et à droite sont pris tout droit par le train ; leur branche peut servir de voie de garage. Les deux Y se posent ensemble, bouts larges l’un contre l’autre. La plaque tournante est traversée tout droit : ses autres sorties restent libres.')}
      </p>

      <h2 id="titre-trains">Mes trains</h2>
      <ul className="vehicules" aria-labelledby="titre-trains">
        {VEHICULES.map((v) => {
          const q = materiel[v.id]
          return (
            <li key={v.id} className={q > 0 ? 'vehicule' : 'vehicule vide'}>
              <Nommer id={v.id} nom={v.nom}>
                <Picto id={v.id} />
                <span className="nom">
                  {v.titre}
                  {v.precision && <small> {v.precision}</small>}
                </span>
              </Nommer>
              <span className="compteur">
                <button type="button" aria-label={`Retirer un véhicule : ${v.nom}`} aria-disabled={q === 0 || undefined} onClick={() => q > 0 && compterVehicule(v.id, v.nom, q - 1)}>
                  −
                </button>
                <ChampNombre valeur={q} max={MAX_PAR_GENRE} nom={`Nombre de véhicules : ${v.nom}`} regler={(n) => {
                  taire()
                  reglerMateriel(v.id, n)
                }} />
                <button type="button" aria-label={`Ajouter un véhicule : ${v.nom}`} aria-disabled={q >= MAX_PAR_GENRE || undefined} onClick={() => q < MAX_PAR_GENRE && compterVehicule(v.id, v.nom, q + 1)}>
                  +
                </button>
              </span>
            </li>
          )
        })}
      </ul>
      {!sansRelief && (
        <p className="note">
          {typo(
            'En relief, ce compte dit combien de véhicules suivent la locomotive, et le train choisi dit à quoi ils ressemblent. Une locomotive comptée sans rien d’autre roule donc seule : ajoutez ses wagons ou ses voitures. Le train s’arrête à sept véhicules, et à moins sur une voie très courte, pour ne jamais rattraper sa propre queue. Le tram-train, le train à grande vitesse et l’autorail ne se défont pas : ils gardent leurs véhicules à eux. Tant que rien n’est compté ici, chaque train reste comme il est dessiné.',
          )}
        </p>
      )}

      <h2>Autre façon de compter</h2>
      <div className="actions">
        <button type="button" className="bouton" onClick={comptage.ouvrir}>
          <Icone nom="photo" />
          Compter avec des photos
        </button>
      </div>
      <p className="note">{typo('Une analyse par photo est un service payant, à part de l’application : elle demande une clé, à saisir dans Réglages.')}</p>

      {/* La caisse comptée, par une façon ou une autre : ce qu'on en tire vient après. */}
      {rails > 0 && <BilanCaisse inventaire={inventaire} cotes={cotes} />}

      {tout > 0 && (
        <>
          <h2>Ranger les rails</h2>
          <div className="actions">
            <button type="button" className="bouton vers-etiquettes" ref={versEtiquettes} onClick={() => setEtiquettes(true)}>
              <Icone nom="caisse" />
              Étiquettes pour les bacs
            </button>
          </div>
          <p className="note">{typo('Une planche à imprimer et à découper : le dessin de chaque rail à sa vraie taille, et combien il y en a.')}</p>
        </>
      )}

      <EnvoyerCaisse />

      {/* Un compteur atteint au clavier s'arrête au-dessus de la barre, pas dessous. */}
      <div
        key={barre ? `barre${enBarre ? '-annulation' : ''}` : 'bouton'}
        ref={barre ? suivreBarre : undefined}
        className={barre ? `actions barre-suite${enBarre ? ' avec-annulation' : ''}` : 'actions'}
      >
        {/* Sans rail, les idées montrent des circuits d'essai : le bouton y mène et le dit, au lieu de rester éteint. */}
        <button type="button" className={rails > 0 ? 'bouton principal' : 'bouton'} onClick={(e) => !encoreCoffret(e) && aller('idees')}>
          <Icone nom="loupe" />
          {rails > 0
            ? <span>Chercher<span className="complement"> des circuits</span></span>
            // Dans la barre, à côté de l'annulation, un écran étroit range le complément : « Voir » restait seul.
            : enBarre ? <span>Idées<span className="complement"> de circuits</span></span> : <span>Voir<span className="complement"> des circuits d’essai</span></span>}
        </button>
        {enBarre && annulation}
      </div>
      {/* À l'écart du gros bouton : un doigt qui tape à côté ne vide pas la caisse. */}
      {(tout > 0 || vehicules > 0) && (
        <div className="actions">
          <button type="button" className="bouton discret" {...vidage.props} onClick={(e) =>
              vidage.appuyer(e, () => {
                // Après un coffret, l'annulation est rangée dans la barre, sans sa phrase : ici elle doit se lire.
                setEnBarre(false)
                taire()
                rendreFocus.current = 'annuler'
                viderInventaire()
              })
            }>
            {vidage.arme ? typo('Oui, vider la caisse') : 'Vider la caisse'}
          </button>
        </div>
      )}
    </section>
  )
}
