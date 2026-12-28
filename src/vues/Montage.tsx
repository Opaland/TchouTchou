import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { emprise, type Circuit } from '../domaine/circuit'
import { appuiAPoser, consigne, reprise } from '../domaine/montage'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { Icone } from './Icone'
import { Fete } from './Monte'
import { Picto } from './Picto'
import { DELAI_DOUBLE_APPUI, useDeuxGestes } from './appui'
import { useCaisseDesAppuis } from './caisse'
import { Plan2D } from './Plan2D'
import { useTrain } from './PlanAnime'
import { aUnTour } from './TrainPlan'
import { typo } from './typo'

/** Guide pas à pas : une pièce à la fois, et on note celles qu'on ne trouve pas. */
export function Montage({ circuit, fermer }: { circuit: Circuit; fermer: () => void }) {
  const { cotes, marquage, marquerMonte, noterMontage, oublierMontage, inventaire, collection, ouvrir } = useMagasin()
  // Qui a reçu le circuit par lien n'a pas de caisse à corriger.
  const caisseConnue = Object.keys(inventaire).length > 0
  // Le bouton « retour » du téléphone quitte le guide ; où l'on en est reste gardé.
  useRetour(true, fermer)
  const fete = marquage?.id === circuit.id && marquage.sens === 'monte' ? marquage : null
  const vientDEtreMarque = Boolean(fete) && !fete?.annule
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const caisse = useCaisseDesAppuis(cat)
  const remiseAZero = useDeuxGestes()
  // Le guide laissé en route (téléphone verrouillé, « retour », page rechargée) reprend à sa pièce.
  const [repris] = useState(() => reprise(useMagasin.getState().montage, circuit))
  const [etape, setEtape] = useState(repris?.etape ?? 0)
  const appui = appuiAPoser(circuit, cat, etape, caisse)
  const [absentes, setAbsentes] = useState<number[]>(repris?.absentes ?? [])
  // Dit une fois, tant qu'on n'a pas bougé : « on reprend à la pièce 7 ».
  const [annonceReprise, setAnnonceReprise] = useState(Boolean(repris))
  const grand = useMemo(() => {
    const e = emprise(circuit, cat, cotes.largeur)
    return Math.max(e.largeur, e.profondeur) > 1000
  }, [circuit, cat, cotes.largeur])
  const [dePres, setDePres] = useState(grand)
  // Aucun appui encore : le tout premier compte toujours, même juste après l'ouverture de la page.
  const dernierAppui = useRef(Number.NEGATIVE_INFINITY)
  /**
   * Instant du dernier « On l'a monté ! » : la page défile alors pour montrer la sortie, et ce qui
   * arrive sous le doigt n'obéit pas au second appui d'un doigt qui tape deux fois.
   */
  const dernierMarquage = useRef(Number.NEGATIVE_INFINITY)
  // Pareil après la dernière « Pièce posée » : le second appui ne doit pas quitter le guide.
  const vientDeDefiler = (instant: number) => instant - Math.max(dernierMarquage.current, dernierAppui.current) < DELAI_DOUBLE_APPUI
  const total = circuit.elements.length
  const fini = etape >= total
  // L'écran reste allumé pendant le montage : les mains sont sur les rails, pas sur le téléphone.
  useEffect(() => {
    let parti = false
    let verrou: WakeLockSentinel | undefined
    const prendre = async () => {
      try {
        const v = await navigator.wakeLock?.request('screen')
        if (parti) void v?.release()
        else verrou = v
      } catch {
        // Refusé (batterie faible, navigateur ancien) : le guide marche quand même.
      }
    }
    // Le verrou tombe quand la page passe à l'arrière-plan : on le reprend au retour.
    const auRetour = () => {
      if (document.visibilityState === 'visible') void prendre()
    }
    void prendre()
    document.addEventListener('visibilitychange', auRetour)
    return () => {
      parti = true
      document.removeEventListener('visibilitychange', auRetour)
      void verrou?.release()
    }
  }, [])
  const piece = circuit.elements[etape]

  const manque = useMemo(() => {
    const m: Record<string, number> = {}
    for (const i of absentes) {
      const id = circuit.elements[i]?.piece
      if (id) m[id] = (m[id] ?? 0) + 1
    }
    return m
  }, [absentes, circuit])

  const avancer = (trouvee: boolean, instant: number) => {
    if (instant - dernierAppui.current < DELAI_DOUBLE_APPUI) return
    dernierAppui.current = instant
    const suivantes = trouvee ? absentes : [...absentes, etape]
    setAbsentes(suivantes)
    setEtape(etape + 1)
    setAnnonceReprise(false)
    noterMontage(circuit, etape + 1, suivantes)
  }
  // Au bout du guide, la fête prend la place du bilan, plus haute que lui. La page défile d'autant : le gros bouton
  // reste sous le doigt, et rien d'autre n'y arrive. Puis juste ce qu'il faut pour montrer la sortie et la fête
  // (la fête d'abord si l'écran est petit).
  const boutonMonte = useRef<HTMLButtonElement>(null)
  const hautDuBouton = useRef<number | null>(null)
  const bilan = useRef<HTMLDivElement>(null)
  const sortie = useRef<HTMLButtonElement>(null)
  // Venu de la collection : l'étoile gagnée se voit sur la planche, on y va tout droit.
  const voirEtoile = collection && Boolean(vientDEtreMarque)
  const etatFete = fete ? `monte-${fete.annule}` : ''
  useLayoutEffect(() => {
    if (!etatFete) return
    const avant = hautDuBouton.current
    hautDuBouton.current = null
    if (avant !== null && boutonMonte.current) window.scrollBy(0, boutonMonte.current.getBoundingClientRect().top - avant)
    sortie.current?.scrollIntoView({ block: 'nearest' })
    bilan.current?.scrollIntoView({ block: 'nearest' })
  }, [etatFete])
  // Plus rien à poser, rien qui manque : le circuit prend vie, là où l'enfant l'a vu grandir.
  const { train, bouton: boutonTrain } = useTrain(fini && absentes.length === 0 && aUnTour(circuit, cat), true)
  // Le train part : on l'amène à l'écran avec le gros bouton, le train d'abord si tout ne tient pas.
  const tapis = useRef<HTMLDivElement>(null)
  const roule = Boolean(train)
  useEffect(() => {
    if (!roule) return
    boutonMonte.current?.scrollIntoView({ block: 'nearest' })
    tapis.current?.scrollIntoView({ block: 'nearest' })
  }, [roule])
  const rappel =
    absentes.length > 0
      ? typo(`Il manquait ${absentes.length} ${absentes.length > 1 ? 'pièces' : 'pièce'} : ${Object.entries(manque).map(([id, q]) => `${(cat.get(id)?.nom ?? id).toLowerCase()} × ${q}`).join(', ')}. Les trous restent entourés sur le plan.`)
      : undefined

  const reculer = () => {
    const avant = Math.max(0, etape - 1)
    const restantes = absentes.filter((i) => i !== etape - 1)
    setAbsentes(restantes)
    setEtape(avant)
    setAnnonceReprise(false)
    noterMontage(circuit, avant, restantes)
  }
  const recommencer = () => {
    setAbsentes([])
    setEtape(0)
    setAnnonceReprise(false)
    oublierMontage()
  }


  return (
    <section className="page fiche montage">
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Quitter le montage
      </button>
      <h1>{typo(`On monte : ${circuit.nom}`)}</h1>

      <div className="tapis" ref={tapis}>
        <Plan2D
          circuit={circuit}
          cat={cat}
          largeur={cotes.largeur}
          titre={train ? `Le circuit ${circuit.nom}, terminé, avec son petit train` : `Montage du circuit ${circuit.nom}`}
          etape={fini ? total : etape}
          dePres={dePres && !fini}
          absentes={fini ? absentes : undefined}
          train={train}
        />
      </div>
      {/* Les petits liens au-dessus de la consigne : sous les gros boutons, ils allongeaient la page et la faisaient défiler sous le doigt. */}
      {!fini && (
        <div className="liens-montage">
          {grand && (
            <button type="button" className="bouton discret" onClick={() => setDePres((d) => !d)}>
              {dePres ? 'Voir tout le circuit' : 'Voir de près'}
            </button>
          )}
          {/* Sa place est gardée dès la première pièce : en apparaissant, il ne pousse rien. */}
          <button type="button" className="bouton discret" style={etape > 0 ? undefined : { visibility: 'hidden' }} onClick={reculer}>
            Revenir d’une pièce
          </button>
        </div>
      )}

      {fini ? (
        <div className="bilan" ref={bilan}>
          {/* La fête prend la place du bilan, bravo ou pièces manquantes : un seul cadre, un seul train, une seule voix. */}
          <Fete circuit={circuit} rappel={rappel} />
          {!fete && (
            <div className={absentes.length > 0 ? 'avis alerte' : 'avis bravo'} role="status">
              {absentes.length === 0 ? (
                <>
                  {!train && (
                    <div className="defile" aria-hidden="true">
                      <Icone nom="locomotive" />
                    </div>
                  )}
                  <h2>Circuit terminé, toutes les pièces y sont</h2>
                  <p>{typo('À toi ! Fais rouler ton vrai train.')}</p>
                </>
              ) : (
                <>
                  <h2>
                    {typo(`Circuit terminé, mais il manque ${absentes.length} ${absentes.length > 1 ? 'pièces' : 'pièce'}`)}
                  </h2>
                  <ul className="liste-pieces">
                    {Object.entries(manque).map(([id, q]) => (
                      <li key={id}>
                        <Picto id={id} />
                        <strong>{q}</strong> {cat.get(id)?.nom ?? id}
                      </li>
                    ))}
                  </ul>
                  <p>
                    {typo(`Les trous sont entourés de pointillés sur le plan.${caisseConnue ? ' Corrigez la caisse dans « Mes rails ».' : ''}`)}
                  </p>
                  <p>{typo('Monté quand même ? Le drapeau est là pour le dire.')}</p>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="etape" role="status">
          <div className="a-prendre">
            {/* L'appui du pont se pose avant la rampe : son image, en premier, le dit à qui ne lit pas. */}
            {appui && <Picto id={appui.par} />}
            <Picto id={piece?.piece ?? ''} sens={piece?.sens} />
          </div>
          <div>
            <p className="rang">
              Pièce {etape + 1} sur {total}
            </p>
            <p className="consigne">{consigne(circuit, cat, etape, caisse)}</p>
          </div>
        </div>
      )}
      {annonceReprise && !fini && (
        <div className="reprise" role="status">
          <p className="note">{typo(`On reprend où tu t’étais arrêté : pièce ${etape + 1}.`)}</p>
          <button type="button" className="bouton discret" {...remiseAZero.props} onClick={(e) => remiseAZero.appuyer(e, recommencer)}>
            {remiseAZero.arme ? typo('Oui, recommencer au début') : 'Recommencer au début'}
          </button>
        </div>
      )}

      <div className={fini ? 'actions fin' : 'actions'}>
        {fini ? (
          <>
            {/* Une fois touché, le bouton reste à sa place, enfoncé et sans effet : un second appui ne fait rien. */}
            <div className="monte-et-train">
              <button
                type="button"
                ref={boutonMonte}
                className={vientDEtreMarque ? 'bouton monte' : 'bouton monte principal'}
                aria-disabled={vientDEtreMarque || undefined}
                onClick={(e) => {
                  // Le dernier « Pièce posée » ne doit pas, d'un double appui, marquer le circuit.
                  if (vientDEtreMarque || e.timeStamp - dernierAppui.current < DELAI_DOUBLE_APPUI) return
                  dernierMarquage.current = e.timeStamp
                  hautDuBouton.current = e.currentTarget.getBoundingClientRect().top
                  marquerMonte(circuit)
                }}
              >
                <Icone nom={vientDEtreMarque ? 'pose' : 'drapeau'} />
                {typo('On l’a monté !')}
              </button>
              {boutonTrain}
            </div>
            {/* Loin du gros bouton et discret tant que rien n'est dit : un appui à côté ne quitte pas le guide. */}
            <button
              type="button"
              ref={sortie}
              className={vientDEtreMarque ? 'bouton principal' : 'bouton discret'}
              onClick={(e) => {
                if (vientDeDefiler(e.timeStamp)) return
                if (voirEtoile) ouvrir(null)
                else fermer()
              }}
            >
              <Icone nom={voirEtoile ? 'etoile' : 'retour'} />
              {voirEtoile ? 'Voir mon étoile' : 'Retour au circuit'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="bouton principal" onClick={(e) => avancer(true, e.timeStamp)}>
              <Icone nom="pose" />
              Pièce posée
            </button>
            <button type="button" className="bouton" onClick={(e) => avancer(false, e.timeStamp)}>
              <Icone nom="introuvable" />
              Je ne la trouve pas
            </button>
          </>
        )}
        {fini && etape > 0 && (
          <button
            type="button"
            className="bouton discret"
            onClick={(e) => {
              if (!vientDeDefiler(e.timeStamp)) reculer()
            }}
          >
            Revenir d’une pièce
          </button>
        )}
      </div>
    </section>
  )
}
