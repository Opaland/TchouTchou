import '../styles/transforme.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { nombreDeRails, type Catalogue, type Circuit } from '../domaine/circuit'
import { signature, type OptionsSolveur } from '../domaine/solveur'
import { chercherTransformation, poseDansLaPiece, type Geste, type Transformation } from '../domaine/transforme'
import { appuisPoses } from '../domaine/validation'
import { useJeuTranquille } from '../etat/jeuTranquille'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { garderSens } from '../etat/sensTapis'
import { direSurCircuit } from '../etat/titre'
import { garderTransformation, oublierTransformation, transformationGardee } from '../etat/transformationGardee'
import type { Demande, Reponse } from '../solveur.worker'
import { useGardeVisible, useSansDoubleAppui } from './appui'
import { useCaisseDesAppuis } from './caisse'
import { HautParleur } from './HautParleur'
import { Icone } from './Icone'
import { useLecture } from './lecture'
import { Picto } from './Picto'
import { PlanTransforme } from './PlanTransforme'
import { poseDe, useSens } from './pose'
import { useTapis } from './sorties'
import { typo } from './typo'
import { useEcranAllume } from './veille'

/** La phrase d'un geste : courte, pour un enfant à qui on la lit. */
function direGeste({ genre, piece, appui }: Geste): string {
  const verbe = genre === 'enlever' ? 'Enlève' : 'Pose'
  if (!appui) return genre === 'enlever' ? 'Enlève le rail marqué d’une croix.' : 'Pose ce rail à la place marquée d’un plus.'
  if (piece === 'tunnel') return `${verbe} le tunnel.`
  return appui.etages > 1 ? `${verbe} les ${appui.etages} piliers l’un sur l’autre.` : `${verbe} le pilier.`
}

const rails = (n: number) => `${n} rail${n > 1 ? 's' : ''}`

/**
 * « Transforme-le » : depuis le circuit monté, un autre qui laisse le plus de rails en place, puis le guide : on enlève,
 * puis on pose, pièce par pièce. Quitté en route, le guide reprend à son geste.
 */
export function Transforme({ circuit, suivi, cat, fermer }: { circuit: Circuit; suivi: Circuit; cat: Catalogue; fermer: () => void }) {
  useRetour(true, fermer)
  const { inventaire, cotes, piece, ecartes, ouvrir, marquerMonte, preparerRangement } = useMagasin()
  const tranquille = useJeuTranquille()
  const { rangement, monte } = useTapis(circuit, suivi, cat)
  const caisse = useCaisseDesAppuis(cat)
  const [demande] = useState(() => {
    const stock = { ...inventaire }
    // Une pièce introuvable au montage ne se redemande pas.
    for (const [id, n] of Object.entries(rangement?.manque ?? {})) if (stock[id] !== undefined) stock[id] = Math.max(0, stock[id] - n)
    const options: OptionsSolveur = { graine: 1, essais: 2500, nombre: 1, largeur: cotes.largeur, piece: piece ?? undefined, ecartes: ecartes.map(signature) }
    // Le nouveau circuit se monte là où est l'ancien : il doit y tenir (issue 1082).
    const pose = piece && poseDe(monte, cat, piece, cotes.largeur, circuit).pose
    const place = piece && pose ? { piece, largeurVoie: cotes.largeur, pose } : undefined
    return { numero: 0, inventaire: stock, cotes, options, transforme: monte, appuis: caisse, trous: rangement?.trous, place } satisfies Demande
  })
  const [reprise] = useState(() =>
    transformationGardee(monte, rangement?.trous ?? [], { cat, inventaire: demande.inventaire, appuis: caisse, piece: piece ?? undefined, largeurVoie: cotes.largeur, pose: demande.place?.pose }),
  )
  // `undefined` : on cherche ; `null` : rien trouvé. La recherche vaut pour la caisse à l'ouverture de l'écran.
  const [trouve, setTrouve] = useState<Transformation | null | undefined>(reprise?.transformation)
  useEffect(() => {
    if (reprise) return
    let ouvrier: Worker | null = null
    let parti = false
    const finir = (t: Transformation | null) => {
      ouvrier?.terminate()
      if (!parti) setTrouve(t)
    }
    const secours = () => finir(chercherTransformation(demande.transforme, demande.inventaire, cat, demande.options, demande.appuis, demande.trous, demande.place))
    try {
      ouvrier = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      ouvrier.onmessage = (e: MessageEvent<Reponse>) => finir(e.data.resultat as Transformation | null)
      ouvrier.onerror = secours
      ouvrier.postMessage(demande)
    } catch {
      secours()
    }
    return () => {
      parti = true
      ouvrier?.terminate()
    }
  }, [demande, cat, reprise])

  /** -1 : l'aperçu ; puis le rang du geste ; au bout, le nombre de gestes. */
  const [geste, setGeste] = useState(reprise?.geste ?? -1)
  useEffect(() => {
    if (trouve && geste >= 0) garderTransformation(monte, rangement?.trous ?? [], trouve, geste)
  }, [trouve, geste, monte, rangement])
  const garde = useGardeVisible()
  const sansDouble = useSansDoubleAppui()
  const total = trouve?.pas.length ?? 0
  const fini = Boolean(trouve) && geste >= total
  const courant = trouve?.pas[geste]
  const sensDuPlan = useSens(monte, cat, cotes.largeur, false)
  const appuis = useMemo(() => appuisPoses(monte, cat, caisse, cotes.largeur), [monte, cat, caisse, cotes.largeur])
  const resume = trouve
    ? `Laisse ${rails(trouve.gardes.length)} en place. Tu en enlèves ${trouve.enlever.length}, puis tu en poses ${trouve.poser.length}.`
    : ''
  const phrase =
    trouve === undefined
      ? 'On cherche un circuit qui garde tes rails…'
      : trouve === null
        ? 'Je ne trouve pas d’autre circuit qui garde des rails en place.'
        : courant
          ? direGeste(courant)
          : fini
            ? 'C’est transformé ! Fais rouler ton train.'
            : resume
  const lecture = useLecture(`${geste}|${phrase}`, phrase, phrase)

  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => direSurCircuit('Transforme-le'), [])
  const bas = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (geste < 0) return
    // Pendant un geste, tout tient à l'écran depuis le haut ; en texte très agrandi, on montre au moins le bouton.
    window.scrollTo(0, 0)
    bas.current?.firstElementChild?.scrollIntoView({ block: 'nearest' })
  }, [geste])
  // Les mains sont sur les rails : l'écran reste allumé.
  useEcranAllume()

  const aller = (rang: number, instant: number) => {
    if (garde.tropTot(instant, false)) return
    garde.partir(instant)
    setGeste(rang)
  }

  /** Tous les gestes faits, le nouveau circuit est sur le tapis : il se note monté, comme au bout du guide (issue 1084). */
  const voir = (nouveau: Circuit) => {
    // Sa fiche le dessine tourné comme il est resté sur le tapis (issue 1081).
    garderSens(nouveau, poseDansLaPiece({ x: 0, y: 0, rotation: sensDuPlan }, trouve!.origine).rotation)
    // La fiche d'abord : ouvrir efface le bravo, qu'on veut voir avec son « Annuler ».
    ouvrir(nouveau)
    // « Jeu tranquille » : ni drapeau ni fête, mais c'est lui qu'on rangera.
    if (tranquille) preparerRangement(nouveau, nouveau.elements, {})
    else marquerMonte(nouveau, { elements: nouveau.elements, manque: {} })
  }

  return (
    // L'aperçu tient à l'écran, « C'est parti » compris, même sur un petit téléphone (issue 1083).
    <section className={`page fiche transforme${courant ? ' en-geste' : trouve && geste < 0 ? ' avant-gestes' : ''}`}>
      <div className="haut-montage">
        <button type="button" className="retour" onClick={fermer}>
          <Icone nom="retour" />
          Retour au circuit
        </button>
        <HautParleur lecture={lecture} sansDouble={sansDouble} />
      </div>
      <h1 ref={titre} tabIndex={-1}>
        {typo('Transforme-le')}
      </h1>
      {trouve && (
        <>
          <p className="chapo">{typo(fini ? `Voici « ${trouve.circuit.nom} ».` : `Il devient « ${trouve.circuit.nom} », ${rails(nombreDeRails(trouve.circuit.elements))}.`)}</p>
          <div className="tapis">
            <PlanTransforme
              monte={monte}
              transformation={trouve}
              geste={geste}
              cat={cat}
              largeur={cotes.largeur}
              appuis={appuis}
              titre={fini ? `Plan du circuit ${trouve.circuit.nom}` : `Transformation de ${circuit.nom} : les rails gris restent en place`}
            />
          </div>
        </>
      )}
      <div className="etape" role="status" aria-live={lecture.parle ? 'off' : undefined}>
        {courant && !courant.appui && (
          <div className="a-prendre">
            <Picto id={courant.piece} sens={(courant.genre === 'enlever' ? monte : trouve!.circuit).elements[courant.rang]?.sens} />
          </div>
        )}
        {courant?.appui && (
          <div className="a-prendre">
            <Picto id={courant.piece} />
          </div>
        )}
        <div>
          {courant && (
            <p className="rang">
              Geste {geste + 1} sur {total}
            </p>
          )}
          <p className="consigne">{typo(phrase)}</p>
          {courant && !courant.appui && <p className="rang">{cat.get(courant.piece)?.nom}</p>}
          {trouve && geste < 0 && <p className="note">{typo('Gris : on n’y touche pas. En pointillés : les nouvelles places.')}</p>}
        </div>
      </div>
      <div className="actions" ref={bas}>
        {trouve && !fini && (
          <button type="button" className="bouton principal" aria-disabled={garde.eteint || undefined} onClick={(e) => aller(geste + 1, e.timeStamp)}>
            <Icone nom={geste < 0 ? 'rouler' : 'pose'} />
            {typo(geste < 0 ? 'C’est parti' : 'C’est fait')}
          </button>
        )}
        {fini && (
          <button
            type="button"
            className="bouton principal"
            aria-disabled={garde.eteint || undefined}
            onClick={(e) => {
              if (garde.tropTot(e.timeStamp)) return
              oublierTransformation()
              voir(trouve!.circuit)
            }}
          >
            <Icone nom="locomotive" />
            Voir le nouveau circuit
          </button>
        )}
        {geste > 0 && (
          <button type="button" className="bouton discret" aria-disabled={garde.eteint || undefined} onClick={(e) => aller(geste - 1, e.timeStamp)}>
            Revenir d’un geste
          </button>
        )}
      </div>
    </section>
  )
}
