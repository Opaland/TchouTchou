import '../styles/horaire.css'
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { basculerGare, ficheHoraire, GARES_MAX, GARES_MIN, gareSuivante, garesProposees, placesDeGare, type GesteEnGare } from '../domaine/horaire'
import { planNumerote, surFeuille } from '../domaine/numeros'
import { encoder } from '../domaine/partage'
import { creerTrajet } from '../domaine/trajet'
import { useRetour } from '../etat/retour'
import { direSurCircuit } from '../etat/titre'
import { useCaisseDesAppuis } from './caisse'
import { composer } from './composition'
import { Icone } from './Icone'
import { Dessin } from './PlanImprime'
import { useSens } from './pose'
import { typo } from './typo'

interface Props {
  circuit: Circuit
  origine: Circuit
  cat: Catalogue
  largeur: number
  fermer: () => void
}

/** Les gares posées sur chaque circuit et son histoire, le temps de la visite : on les retrouve en revenant. */
const posees = new Map<string, { gares: number[]; graine: number }>()

/** Allure du train d'une gare à l'autre, en millimètres par seconde, et la durée d'un trajet au plus, en secondes. */
const ALLURE = 300
const TRAJET_MAX = 6

/** « 3 voyageurs montent », « on pose 1 valise » : ce que l'adulte lit, ou que la voix du lecteur d'écran dit. */
function phrase({ quoi, monte, combien }: GesteEnGare): string {
  if (quoi === 'valises') return `on ${monte ? 'pose' : 'enlève'} ${combien} ${combien > 1 ? 'valises' : 'valise'}`
  return `${combien} ${combien > 1 ? 'voyageurs' : 'voyageur'} ${monte ? (combien > 1 ? 'montent' : 'monte') : combien > 1 ? 'descendent' : 'descend'}`
}

/** Une flèche (vers le haut : on charge ; vers le bas : on décharge), puis autant de figures qu'il en faut : cela se compte sans lire. */
function Images({ geste: { quoi, monte, combien } }: { geste: GesteEnGare }) {
  return (
    <span className="horaire-geste" data-quoi={quoi} data-sens={monte ? 'monte' : 'descend'}>
      <svg className="horaire-fleche" viewBox="0 0 24 24" aria-hidden="true">
        <path d={monte ? 'M12 2l9 10h-5v10H8V12H3z' : 'M12 22l9-10h-5V2H8v10H3z'} />
      </svg>
      {Array.from({ length: combien }, (_, i) => (
        <svg key={i} className="horaire-figure" viewBox="0 0 24 24" aria-hidden="true">
          {quoi === 'voyageurs' ? <path d="M12 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM5 22v-4a7 7 0 0 1 14 0v4z" /> : <path d="M9 3h6a1 1 0 0 1 1 1v3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4V4a1 1 0 0 1 1-1zm1 2v2h4V5z" />}
        </svg>
      ))}
    </span>
  )
}

function Lignes({ fiche, ici }: { fiche: GesteEnGare[][]; ici?: number | null }) {
  return (
    <ol className="horaire-lignes">
      {fiche.map((gestes, i) => (
        <li key={i} aria-current={ici === i ? 'step' : undefined}>
          <span className="horaire-numero" aria-hidden="true">
            {i + 1}
          </span>
          <span className="horaire-gestes">
            {gestes.map((g) => (
              <Images key={g.quoi} geste={g} />
            ))}
            <span className="horaire-texte">{typo(`Gare ${i + 1} : ${gestes.map(phrase).join(', ')}.`)}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

/** « Les gares » (issue 60) : on pose les arrêts sur le plan, le train les dessert dans l'ordre, la fiche s'imprime. */
export function Horaire({ circuit, origine, cat, largeur, fermer }: Props) {
  useRetour(true, fermer)
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
    // Tant que cet écran est ouvert, imprimer (bouton ou clavier) ne sort que la fiche.
    document.documentElement.dataset.imprime = 'horaire'
    return () => void delete document.documentElement.dataset.imprime
  }, [])
  useEffect(() => direSurCircuit('Gares'), [])

  const places = useMemo(() => placesDeGare(circuit, cat, largeur), [circuit, cat, largeur])
  const cle = encoder(circuit)
  const [{ gares, graine }, setChoix] = useState(() => {
    const avant = posees.get(cle)
    // De nouvelles mesures peuvent avoir recouvert un rail : sa gare s'en va.
    return avant ? { ...avant, gares: avant.gares.filter((g) => places.some((p) => p.element === g)) } : { gares: garesProposees(places, 3), graine: 1 }
  })
  useEffect(() => void posees.set(cle, { gares, graine }), [cle, gares, graine])
  const fiche = useMemo(() => ficheHoraire(gares.length, graine), [gares.length, graine])

  const caisse = useCaisseDesAppuis(cat)
  const sens = useSens(circuit, cat, largeur, false, origine)
  const plan = useMemo(() => planNumerote(circuit, cat, caisse, largeur, composer({ circuit, cat, largeur, caisse, origine }), sens, { largeur: 180, hauteur: 150 }, false), [circuit, origine, cat, largeur, caisse, sens])
  const { minX, minY, maxX, maxY } = plan.boite
  const r = Math.max(maxX - minX, maxY - minY) / 18
  const large = { ...plan, boite: { minX: minX - r, minY: minY - r, maxX: maxX + r, maxY: maxY + r } }

  const trajet = useMemo(() => creerTrajet(circuit, cat), [circuit, cat])
  // Le numéro se pose à côté de son rail, vers l'intérieur : le train arrêté là ne le cache pas.
  const repere = (element: number) => {
    const place = places.find((p) => p.element === element)!
    const p = trajet.a(place.chemin, 0)
    const { x, y } = surFeuille(p.x, p.y, sens)
    const cap = ((sens - p.cap) * Math.PI) / 180
    const [nx, ny] = [-Math.sin(cap), Math.cos(cap)]
    const cote = nx * ((minX + maxX) / 2 - x) + ny * ((minY + maxY) / 2 - y) < 0 ? -1 : 1
    const recul = r * 1.8
    return { x: x + nx * cote * recul, y: y + ny * cote * recul }
  }

  // Le petit train : où il en est le long de la voie, et la gare où il est arrêté.
  const train = useRef<SVGGElement>(null)
  const distance = useRef(0)
  const image = useRef(0)
  const [ici, setIci] = useState<number | null>(null)
  const [roule, setRoule] = useState(false)
  const placer = () => {
    const p = trajet.a(distance.current, 0)
    const { x, y } = surFeuille(p.x, p.y, sens)
    train.current?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(sens - p.cap).toFixed(1)})`)
  }
  useEffect(placer)
  useEffect(() => () => cancelAnimationFrame(image.current), [])
  const arreter = () => {
    cancelAnimationFrame(image.current)
    setRoule(false)
  }
  /** Les gares changent : le train, arrêté, repart du départ. */
  const changer = (suite: number[]) => {
    arreter()
    distance.current = 0
    setIci(null)
    setChoix({ gares: suite, graine })
  }
  const partir = () => {
    if (roule || gares.length === 0) return
    const rang = gareSuivante(ici, gares.length)
    const but = places.find((p) => p.element === gares[rang])!.chemin
    const depart = distance.current
    const chemin = (((but - depart) % trajet.total) + trajet.total) % trajet.total || trajet.total
    const arriver = () => {
      distance.current = but
      placer()
      setRoule(false)
      setIci(rang)
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return arriver()
    setRoule(true)
    setIci(null)
    const duree = Math.min(TRAJET_MAX, chemin / ALLURE) * 1000
    const debut = performance.now()
    const pas = (t: number) => {
      const part = Math.min(1, Math.max(0, (t - debut) / duree))
      if (part === 1) return arriver()
      distance.current = (depart + chemin * part) % trajet.total
      placer()
      image.current = requestAnimationFrame(pas)
    }
    image.current = requestAnimationFrame(pas)
  }

  /** Un doigt sur le plan : le rail le plus proche reçoit une gare, ou la perd. */
  const toucher = (e: MouseEvent<HTMLDivElement>) => {
    const matrice = e.currentTarget.querySelector('svg')?.getScreenCTM()
    if (!matrice) return
    const feuille = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrice.inverse())
    // Cette rotation-là est sa propre réciproque.
    const ou = surFeuille(feuille.x, feuille.y, sens)
    const ecart = (p: { x: number; y: number }) => Math.hypot(p.x - ou.x, p.y - ou.y)
    const proche = places.reduce((m, p) => (ecart(p) < ecart(m) ? p : m))
    // Le doigt sur un numéro enlève cette gare-là ; sur un rail, il en pose une ou l'enlève.
    const sur = gares.find((g) => {
      const n = repere(g)
      return Math.hypot(n.x - feuille.x, n.y - feuille.y) <= r * 1.2
    })
    if (sur === undefined && ecart(proche) > Math.max(largeur * 2, r * 2)) return
    const suite = basculerGare(gares, sur ?? proche.element)
    if (suite !== gares) changer(suite)
  }
  const ajouter = () => {
    const libre = garesProposees(places.filter((p) => !gares.includes(p.element)), 1)[0]
    if (libre !== undefined) changer(basculerGare(gares, libre))
  }
  const assez = gares.length >= GARES_MIN

  const dessin = (avecTrain: boolean) => (
    <Dessin plan={large} titre={`Les gares du circuit ${circuit.nom}`} barree={false}>
      {gares.map((element, i) => {
        const { x, y } = repere(element)
        return (
          <g key={element} data-gare={i + 1} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
            <rect x={-r} y={-r} width={2 * r} height={2 * r} rx={r * 0.3} fill="#ffffff" stroke="#000000" strokeWidth={r / 6} />
            <text textAnchor="middle" y={r * 0.5} fontSize={r * 1.45} fontWeight={700} fill="#000000">
              {i + 1}
            </text>
          </g>
        )
      })}
      {avecTrain && (
        <g ref={train} className="horaire-train" aria-hidden="true">
          <rect x={-r * 1.2} y={-r * 0.7} width={r * 2.4} height={r * 1.4} rx={r * 0.4} fill="#d63a2f" stroke="#17251f" strokeWidth={r / 7} />
          <circle cx={r * 0.7} r={r * 0.25} fill="#fff7c2" />
        </g>
      )}
    </Dessin>
  )

  return (
    <section className="page horaire">
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Retour au circuit
      </button>
      <h1 ref={titre} tabIndex={-1}>
        Les gares
      </h1>
      <p className="chapo">{typo('Touche un rail pour poser une gare, ou pour l’enlever. Le train les dessert dans l’ordre des numéros.')}</p>
      <div className="horaire-plan" onClick={toucher}>
        {dessin(true)}
      </div>
      <div className="actions">
        <button type="button" className="bouton principal" aria-disabled={!assez || roule} onClick={() => assez && partir()}>
          <Icone nom="locomotive" />
          {ici === null && !roule ? 'Le train part' : 'Gare suivante'}
        </button>
        <button type="button" className="bouton" aria-disabled={gares.length >= GARES_MAX} onClick={ajouter}>
          Une gare de plus
        </button>
        <button type="button" className="bouton" aria-disabled={gares.length === 0} onClick={() => changer(gares.slice(0, -1))}>
          Une gare de moins
        </button>
      </div>
      <p className="cache" role="status">
        {ici !== null && fiche[ici] ? typo(`Le train est à la gare ${ici + 1} : ${fiche[ici]!.map(phrase).join(', ')}.`) : ''}
      </p>
      {assez ? (
        <>
          <h2>La fiche horaire</h2>
          <Lignes fiche={fiche} ici={ici} />
          <div className="actions">
            <button type="button" className="bouton" onClick={() => setChoix({ gares, graine: graine + 1 })}>
              <Icone nom="tour" />
              Une autre histoire
            </button>
            <button type="button" className="bouton principal" onClick={() => window.print()}>
              Imprimer la fiche
            </button>
          </div>
          <p className="note">{typo('Avec les vrais rails : posez un repère numéroté à côté de chaque gare, et prenez des figurines pour les voyageurs, des cubes pour les valises.')}</p>
        </>
      ) : (
        <p className="note">{typo('Il faut au moins deux gares pour écrire la fiche horaire.')}</p>
      )}
      {assez &&
        createPortal(
          <div className="horaire-feuille">
            <h2>{typo(`TchouTchou · ${circuit.nom} : la fiche horaire`)}</h2>
            {dessin(false)}
            <Lignes fiche={fiche} />
          </div>,
          document.body,
        )}
    </section>
  )
}
