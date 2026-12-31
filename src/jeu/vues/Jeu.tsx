/** Le jeu « Chef de gare » : le choix du niveau, puis la partie. Chargé à la demande, avec son moteur 3D. */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { enBiais, longueurTotale, type Circuit } from '../../domaine/circuit'
import { catalogue, COTES_DEFAUT, indexer } from '../../domaine/pieces'
import { useRetour } from '../../etat/retour'
import { useMagasin } from '../../etat/magasin'
import { useJeuTranquille } from '../../etat/jeuTranquille'
import { lirePreferences } from '../../etat/preferences'
import { dire, gainVoix } from '../../etat/voix'
import { decorsDu } from '../../domaine/decor-suit'
import { tunnelsVoulus } from '../../domaine/demande'
import { reprise } from '../../domaine/montage'
import { useCaisseDesAppuis } from '../../vues/caisse'
import { MemoirePleine } from '../../vues/MemoirePleine'
import { mondeFiche } from '../domaine/monde-fiche'
import { dernierJouable, refusDeJouer } from '../domaine/libre'
import { NIVEAUX, niveauLibre } from '../domaine/niveaux'
import { autresJoueurs, choisirJoueur, garderEtoiles, JOUEURS, lireEtoiles, lireJoueur, lireRecus, recevoir, type Joueur } from '../progression'
import { useJeu } from '../etat'
import { CheminNiveaux } from './CheminNiveaux'
import { ChoixDecor } from './ChoixDecor'
import { useGarde } from './garde'
import { Joueurs } from './Joueurs'
import { PartieEcran } from './PartieEcran'
import { Scores } from './Scores'
import { Picto } from './Picto'
import { Vignette } from './Vignette'
import '../jeu.css'

/** Les mêmes que dans `PartieEcran`. */
const TOUCHES = [
  ['↑', 'Doucement, puis vite'], ['↓', 'Arrêt'], ['R', 'Demi-tour'], ['K', 'Klaxon'],
  ['1 à 9', 'Aiguillages'], ['C', 'Changer de vue'], ['M', 'Changer le temps'],
] as const

type Choix = { niveau: number } | { libre: Circuit; origine?: Circuit; avecTrain: boolean } | null

export function Jeu({ circuit, origine }: { circuit: Circuit | null; origine: Circuit | null }) {
  const quitter = useJeu((s) => s.quitter)
  const ceder = useJeu((s) => s.ceder)
  const tranquille = useJeuTranquille()
  const { favoris, cotes, decors, materiel, inventaire, voulu, montage } = useMagasin()
  const [joueur, setJoueur] = useState(lireJoueur)
  const [etoiles, setEtoiles] = useState(() => lireEtoiles(joueur))
  const changerDeJoueur = (j: Joueur) => {
    choisirJoueur(j)
    setJoueur(j)
    setEtoiles(lireEtoiles(j))
  }
  const [choix, setChoix] = useState<Choix>(circuit ? { libre: circuit, avecTrain: false } : null)
  // Les niveaux sont faits pour les rails Lillabo ; le jeu libre suit les mesures de l'appareil.
  const catNiveaux = useMemo(() => indexer(catalogue(COTES_DEFAUT)), [])
  const catLibre = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const libre = choix && 'libre' in choix ? choix : null
  const refus = useMemo(() => (libre ? refusDeJouer(libre.libre, catLibre, cotes.largeur) : null), [libre, catLibre, cotes.largeur])
  const caisse = useCaisseDesAppuis(catLibre)
  // Le circuit de la famille comme sa fiche le montre : décors, tunnels, piliers, locomotive et wagons.
  const fiche = useMemo(() => {
    if (!libre || refus) return null
    const c = libre.libre
    const garde = libre.origine ?? ((libre.libre === circuit && origine) || c)
    const prefs = lirePreferences()
    const monde = mondeFiche(c, catLibre, cotes.largeur, {
      origine: garde,
      decors: decorsDu(decors, garde, catLibre).liste,
      caisse,
      tunnels: Math.max(1, tunnelsVoulus(inventaire, voulu)),
      materiel,
      modele: prefs.modele,
      melodie: prefs.melodie,
    })
    return { circuit: c, largeur: cotes.largeur, monde }
  }, [libre?.libre, refus, circuit, origine, catLibre, cotes.largeur, decors, caisse, inventaire, voulu, materiel]) // eslint-disable-line react-hooks/exhaustive-deps
  // Les rails mis à la place de ceux qu'on n'a pas sur la fiche, tant que le montage est en cours.
  const telQueMonte = useCallback(
    (garde: Circuit): Circuit => {
      const elements = reprise(montage, garde)?.elements
      return elements ? { ...garde, elements } : garde
    },
    [montage],
  )
  // Un circuit reçu par un lien, ou une caisse : on quitte la partie pour les montrer, au lieu de les taire dessous.
  useEffect(() => useMagasin.subscribe((s, avant) => {
    const circuitRecu = s.ouvert && s.ouvert !== avant.ouvert
    const caisseRecue = (s.caisseProposee && s.caisseProposee !== avant.caisseProposee) || (s.lienIllisible && !avant.lienIllisible)
    if (circuitRecu || caisseRecue) ceder()
  }), [ceder])
  /** Le circuit de la liste qu'on vient de toucher et qui ne se joue pas : par sa date, deux peuvent être le même. */
  const [touche, setTouche] = useState<number | null>(null)
  const ouvrirLibre = (garde: Circuit, monte = telQueMonte(garde)) => {
    setTouche(null)
    setChoix({ libre: monte, origine: garde, avecTrain: false })
  }
  const auMenu = choix === null || refus !== null
  const refusDesGardes = useMemo(
    () => new Map(auMenu ? favoris.map((f) => [f.ajoute, refusDeJouer(telQueMonte(f.circuit), catLibre, cotes.largeur)] as const) : []),
    [auMenu, favoris, telQueMonte, catLibre, cotes.largeur],
  )
  // Le raccourci du haut : son circuit, dessiné. Sans gares : leurs vraies places se calculent à l’ouverture.
  const raccourci = useMemo(() => {
    const trouve = dernierJouable(favoris.map((f) => f.circuit), catLibre, cotes.largeur, telQueMonte)
    return trouve && { ...trouve, niveau: { ...niveauLibre(trouve.monte, false, longueurTotale(trouve.monte, catLibre)), gares: [] } }
  }, [favoris, catLibre, cotes.largeur, telQueMonte])
  // Le grand dessin parti vers le haut, un petit le remplace parmi les animaux, qui restent collés.
  const [grand, setGrand] = useState<HTMLElement | null>(null)
  const [grandVu, setGrandVu] = useState(true)
  useEffect(() => {
    if (!grand) return
    const guet = new IntersectionObserver(([e]) => setGrandVu(e!.intersectionRatio >= 0.5), { threshold: 0.5 })
    guet.observe(grand)
    return () => guet.disconnect()
  }, [grand])
  const niveauDuCircuit = useMemo(
    () => (libre && fiche ? niveauLibre(libre.libre, libre.avecTrain, longueurTotale(libre.libre, catLibre), fiche.monde) : null),
    [libre, fiche, catLibre],
  )
  // Au clavier, chaque écran du jeu commence à son titre, pas au début de nulle part.
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (choix === null) titre.current?.focus()
  }, [choix])
  // « Retour » touché deux fois ne choisit pas un niveau dans le menu qui revient.
  const garde = useGarde(choix)
  // Le « retour » du téléphone referme la partie, puis le jeu.
  useRetour(true, quitter)
  useRetour(choix !== null && libre?.libre !== circuit, () => setChoix(null))
  // Venu d'une fiche, « retour » y ramène ; d'une partie, au menu du jeu ; du menu, il sort du jeu.
  const revenir = () => (choix === null || (circuit && libre?.libre === circuit) ? quitter() : setChoix(null))

  if (choix && 'niveau' in choix) {
    const i = choix.niveau
    const n = NIVEAUX[i]!
    return (
      <PartieEcran
        // Un autre joueur prend la main : tout repart de zéro, pour lui.
        key={`${n.id}-${joueur}`}
        niveau={n}
        cat={catNiveaux}
        numero={i + 1}
        joueur={JOUEURS.find((j) => j.id === joueur)!}
        records={etoiles}
        relais={{ ...autresJoueurs(joueur), passer: (j) => {
          recevoir(n.id, j)
          changerDeJoueur(j)
        } }}
        gagne={(e) => setEtoiles(garderEtoiles(n.id, e, joueur))}
        suivant={i + 1 < NIVEAUX.length ? () => setChoix({ niveau: i + 1 }) : undefined}
        retour={revenir}
      />
    )
  }
  if (libre && niveauDuCircuit) {
    return (
      <PartieEcran
        key={`libre-${libre.avecTrain}`}
        niveau={niveauDuCircuit}
        cat={catLibre}
        fiche={fiche!}
        gagne={() => undefined}
        retour={revenir}
        // Dans un croisement en Y, le train qui roule tout seul traverserait le vôtre : le jeu ne règle pas ce passage.
        autreTrain={libre.libre.elements.some(enBiais) ? undefined : { present: libre.avecTrain, changer: () => setChoix({ ...libre, avecTrain: !libre.avecTrain }) }}
      />
    )
  }

  return (
    <section className="page jeu-menu" {...garde.props}>
      <MemoirePleine />
      <ChoixDecor>
        <button type="button" className="retour" onClick={revenir}>Retour</button>
      </ChoixDecor>
      <h1 ref={titre} tabIndex={-1}>Chef de gare</h1>
      <p className="chapo">Conduis les trains, bascule les aiguillages, emmène chaque voyageur à sa gare.</p>
      {/* Le bouton du circuit est tout en bas du menu : sans cela, le refus s’écrit hors de l’écran. */}
      {refus && <p className="avis alerte" role="alert" ref={(p) => p?.scrollIntoView({ block: 'nearest' })}>{refus}</p>}
      {raccourci && (
        <div className="jeu-raccourci" ref={setGrand}>
          <button type="button" className="jeu-mon-circuit" onClick={() => ouvrirLibre(raccourci.garde, raccourci.monte)}>
            <Vignette niveau={raccourci.niveau} cat={catLibre} roule="pose" marge={75} />
            <span><b>Mon circuit</b> <span>{raccourci.garde.nom}</span></span>
            <Picto nom="doucement" />
          </button>
        </div>
      )}
      {/* Les animaux restent collés en haut tant qu’on est sur le chemin : descendre jusqu’au train ne les emporte pas. */}
      <div className="jeu-choix">
        <div className="jeu-barre">
          <Joueurs joueur={joueur} choisir={changerDeJoueur} />
          {raccourci && !grandVu && (
            <button type="button" className="jeu-petit-circuit" aria-label={`Mon circuit ${raccourci.garde.nom}`} onClick={() => ouvrirLibre(raccourci.garde, raccourci.monte)}>
              <Vignette niveau={raccourci.niveau} cat={catLibre} roule="pose" marge={75} />
            </button>
          )}
        </div>
        <CheminNiveaux cat={catNiveaux} etoiles={etoiles} recus={lireRecus(joueur)} choisir={(i) => setChoix({ niveau: i })} viser={!refus} />
      </div>
      {!tranquille && <Scores niveaux={NIVEAUX} joueur={joueur} />}
      <h2>Jeu libre</h2>
      {favoris.length === 0 ? (
        <p className="note">Garde d’abord un circuit (bouton « Garder ») : il apparaîtra ici.</p>
      ) : (
        <>
          <p className="note">Le jeu ajoute une gare, « Plage », pour avoir où emmener les voyageurs : elle n’est pas à construire.</p>
          <ul className="jeu-libres">
            {favoris.map((f) => {
              const non = refusDesGardes.get(f.ajoute)
              return (
                <li key={f.ajoute}>
                  {non ? (
                    <button type="button" className="bouton injouable" aria-label={`${f.circuit.nom}, ne se joue pas`} onClick={() => {
                      setTouche(f.ajoute)
                      dire(non, gainVoix())
                    }}><Picto nom="interdit" />{f.circuit.nom}</button>
                  ) : (
                    <button type="button" className="bouton" onClick={() => ouvrirLibre(f.circuit)}>{f.circuit.nom}</button>
                  )}
                  {non && touche === f.ajoute && <p className="avis alerte" role="alert" ref={(p) => p?.scrollIntoView({ block: 'nearest' })}>{non}</p>}
                </li>
              )
            })}
          </ul>
        </>
      )}
      <details className="jeu-touches">
        <summary>Jouer au clavier</summary>
        <dl>
          {TOUCHES.map(([touche, effet]) => <Fragment key={touche}><dt><kbd>{touche}</kbd></dt><dd>{effet}</dd></Fragment>)}
        </dl>
      </details>
    </section>
  )
}
