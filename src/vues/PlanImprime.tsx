import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { filDuHaut, PART_FIL, POINTILLE } from '../domaine/coloriage'
import { chemin } from '../domaine/contours'
import type { DecorPose } from '../domaine/decor-pose'
import { BANDE, barreEchelle, planNumerote, tropFin, type PlanNumerote } from '../domaine/numeros'
import { NIVEAUX } from '../domaine/relief'
import { useCaisseDesAppuis } from './caisse'
import { composer } from './composition'
import { ENCRE } from './couleurs'
import { useSens } from './pose'
import { teinter } from './RenduCircuit'
import { typo } from './typo'
import '../styles/plan-imprime.css'

/** La largeur utile d'une feuille A4, et la hauteur d'un plan qui a la feuille pour lui, en millimètres. */
const LARGEUR = 186
const HAUTEUR = 238

/**
 * La hauteur attendue du plan sur la feuille qui porte aussi la liste, selon ce qu'il faut encore y mettre : les numéros
 * se placent pour elle. La feuille de style lui donne ensuite tout ce qui reste de la page, un peu plus ou un peu moins. En millimètres.
 */
export function hauteurDuPlan({ piece, alerte, compte }: { piece: boolean; alerte: boolean; compte: boolean }): number {
  // Avec le tableau, ce qui manque n'est dit que par lui.
  const plus = compte || alerte
  // Avec la pièce de la maison en plus, il ne reste qu'une bande : des numéros prévus pour davantage y rétréciraient.
  return 105 - (piece ? 30 : 0) - (plus ? 15 : 0) - (piece && plus ? 15 : 0)
}

/** La hauteur qu'occupe ce plan sur toute la largeur de la feuille, A4 ou américaine : au-delà, un circuit tout plat n'aurait que du blanc. En millimètres. */
const LARGEUR_LETTRE = 192
/** Un petit circuit n'a pas besoin de toute la place : ses chiffres seraient plus gros que le titre. En millimètres, soit 14 points. */
const CHIFFRES_MAX = 4.9
const hautUtile = ({ boite, corps }: PlanNumerote) => {
  const haut = boite.maxY - boite.minY
  return Math.ceil(Math.min((LARGEUR_LETTRE * haut) / (boite.maxX - boite.minX), corps > 0 ? (CHIFFRES_MAX * haut) / corps : Infinity))
}

export function Dessin({ plan, titre, barree = true, children }: { plan: PlanNumerote; titre: string; barree?: boolean; children?: ReactNode }) {
  const { boite, echelle: k, trait, corps } = plan
  const barre = barreEchelle(k, (boite.maxX - boite.minX) / k)
  const [bx, by] = [boite.minX + 3 * k, boite.maxY - (BANDE - 4.5) * k]
  return (
    <svg viewBox={`${boite.minX.toFixed(1)} ${boite.minY.toFixed(1)} ${(boite.maxX - boite.minX).toFixed(1)} ${(boite.maxY - boite.minY).toFixed(1)}`} role="img" aria-label={titre}>
      {plan.morceaux.map((m, i) => (
        <g key={i} data-quoi={m.quoi} strokeLinejoin="round" strokeLinecap="round">
          {(['dessous', 'rail', 'dessus'] as const).flatMap((etage) =>
            m[etage]
              // Ni rainures ni boutons : à cette taille, il n'y a de place que pour le rail et son numéro.
              .filter((f) => !f.rainure && !f.menu)
              .map((f, j) => (
                <path
                  key={`${etage}${j}`}
                  d={chemin(f)}
                  fill={etage === 'rail' ? NIVEAUX[m.niveau].couleur : teinter(m, f, etage, m[etage].indexOf(f))}
                  stroke={etage === 'dessus' && m.niveau === 'pente' ? '#ffffff' : ENCRE}
                  strokeWidth={trait}
                />
              )),
          )}
          {filDuHaut(m).map((f, i) => (
            <path key={`fil${i}`} d={chemin(f)} fill="none" stroke="#ffffff" strokeWidth={plan.voie * PART_FIL} strokeDasharray={POINTILLE} strokeLinecap="butt" />
          ))}
        </g>
      ))}
      {plan.numeros.map((n) =>
        n.rappel ? (
          <g key={n.n} data-rappel={n.n}>
            <path d={`M${n.x.toFixed(1)} ${n.y.toFixed(1)}L${n.rappel.x.toFixed(1)} ${n.rappel.y.toFixed(1)}`} stroke="#ffffff" strokeWidth={trait * 3.4} />
            <path d={`M${n.x.toFixed(1)} ${n.y.toFixed(1)}L${n.rappel.x.toFixed(1)} ${n.rappel.y.toFixed(1)}`} stroke="#000000" strokeWidth={trait * 1.2} />
            <circle cx={n.rappel.x} cy={n.rappel.y} r={trait * 2.4} fill="#000000" stroke="#ffffff" strokeWidth={trait * 0.8} />
          </g>
        ) : null,
      )}
      {/* Après les traits de rappel : le rond bleu du pilier reste entier au bout du sien. */}
      {plan.piliers.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={plan.voie * ((p.etages ?? 1) > 1 ? 0.4 : 0.24)} fill="#2a5fb0" stroke="#ffffff" strokeWidth={trait} />
          {(p.etages ?? 1) > 1 && (
            <text x={p.x} y={p.y + plan.voie * 0.21} textAnchor="middle" fontSize={plan.voie * 0.6} fontWeight={700} fill="#ffffff">
              {p.etages}
            </text>
          )}
        </g>
      ))}
      {plan.numeros.map((n) => {
        const premier = n.n === 1
        return (
          <g key={n.n} data-etape={n.n} data-carre={n.appui || undefined} transform={`translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`}>
            <rect x={-n.l / 2} y={-n.h / 2} width={n.l} height={n.h} rx={n.appui ? 0 : n.h / 2} fill={premier ? '#000000' : '#ffffff'} stroke="#000000" strokeWidth={trait * 0.8} />
            <text textAnchor="middle" y={corps * 0.33} fontSize={corps} fontWeight={700} fill={premier ? '#ffffff' : '#000000'}>
              {n.n}
            </text>
          </g>
        )
      })}
      {barree && (
        <g data-echelle={barre}>
          <path d={`M${bx} ${by - 1.2 * k}V${by}H${bx + barre}V${by - 1.2 * k}`} fill="none" stroke="#000000" strokeWidth={0.35 * k} />
          <text x={bx + barre + 1.5 * k} y={by} fontSize={2.8 * k} fill="#000000">
            {barre >= 1000 ? `${barre / 1000}\u00a0m au sol` : `${barre / 10}\u00a0cm au sol`}
          </text>
        </g>
      )}
      {children}
    </svg>
  )
}

interface Props {
  circuit: Circuit
  origine: Circuit
  cat: Catalogue
  largeur: number
  tunnel: number
  decors: DecorPose[]
  /** Ce que la feuille porte d'autre. */
  hauteur: number
}

/**
 * Vrai le temps d'imprimer. Le navigateur prévient juste avant de mettre en page, que l'impression vienne du bouton,
 * du clavier ou d'un PDF : ce qui ne sert qu'à la feuille se dessine à ce moment-là, avant de rendre la main. Une autre
 * feuille de la page (`data-imprime`) ne le demande pas.
 */
function useImpression(): boolean {
  const [imprime, setImprime] = useState(false)
  useEffect(() => {
    const papier = window.matchMedia('print')
    const avant = () => {
      if (!document.documentElement.dataset.imprime) flushSync(() => setImprime(true))
    }
    const suivre = () => (papier.matches ? avant() : setImprime(false))
    window.addEventListener('beforeprint', avant)
    window.addEventListener('afterprint', suivre)
    papier.addEventListener('change', suivre)
    return () => {
      window.removeEventListener('beforeprint', avant)
      window.removeEventListener('afterprint', suivre)
      papier.removeEventListener('change', suivre)
    }
  }, [])
  return imprime
}

/**
 * Le plan de la feuille imprimée, chaque pièce avec son numéro dans le guide. Un circuit trop grand pour partager la
 * feuille avec la liste y garde un petit plan d'ensemble, et `feuille` donne la sienne, à mettre après.
 * `null` tant qu'on n'imprime pas : sur un grand circuit, placer les numéros prend plusieurs secondes à un vieux téléphone.
 */
export function usePlanImprime({ circuit, origine, cat, largeur, tunnel, decors, hauteur }: Props) {
  const caisse = useCaisseDesAppuis(cat)
  const sens = useSens(circuit, cat, largeur, false, origine)
  const enCours = useImpression()
  return useMemo(() => {
    if (!enCours) return null
    const poses = composer({ circuit, cat, largeur, tunnel, caisse, decors, origine })
    const dessiner = (haut: number, tour: number, numeros = true) => planNumerote(circuit, cat, caisse, largeur, poses, tour, { largeur: LARGEUR, hauteur: haut }, numeros)
    const titre = `Plan numéroté du circuit ${circuit.nom}`
    const cadre = (plan: PlanNumerote, nom = titre) => <Dessin plan={plan} titre={nom} />
    // On juge sur la feuille ordinaire : la pièce de la maison ou le tableau, cochés en plus, ne font pas une feuille de plus.
    const seule = hauteurDuPlan({ piece: false, alerte: false, compte: false })
    // Les numéros coûtent bien plus que le plan : on ne les place que s'ils servent.
    const grand = tropFin(dessiner(seule, sens, false), largeur) || !dessiner(seule, sens).lisible
    const avecAppuis = poses.piliers.length + poses.portent.length > 0
    if (!grand) {
      const plan = dessiner(hauteur, sens)
      return { petit: cadre(plan), haut: hautUtile(plan), feuille: null, avecAppuis }
    }
    // Sur sa feuille, il se met dans le sens qui le montre le plus gros.
    const [droit, tourne] = [sens, sens + 90].map((tour) => dessiner(HAUTEUR, tour, false).echelle) as [number, number]
    const ensemble = dessiner(Math.min(hauteur, 60), sens, false)
    return {
      petit: cadre(ensemble, `Plan d’ensemble du circuit ${circuit.nom}`),
      haut: hautUtile(ensemble),
      feuille: cadre(dessiner(HAUTEUR, tourne < droit * 0.9 ? sens + 90 : sens)),
      avecAppuis,
    }
  }, [enCours, circuit, origine, cat, largeur, tunnel, decors, hauteur, caisse, sens])
}

/** Le même dessin sur fond blanc, sans numéros ni échelle : pour une feuille où l'enfant mesure lui-même. `hauteur` en millimètres. */
export function PlanBlanc({ circuit, origine, cat, largeur, hauteur }: Pick<Props, 'circuit' | 'origine' | 'cat' | 'largeur' | 'hauteur'>) {
  const caisse = useCaisseDesAppuis(cat)
  const sens = useSens(circuit, cat, largeur, false, origine)
  const plan = planNumerote(circuit, cat, caisse, largeur, composer({ circuit, cat, largeur, caisse, origine }), sens, { largeur: LARGEUR, hauteur }, false)
  return <Dessin plan={plan} titre={`Plan du circuit ${circuit.nom}`} barree={false} />
}

/** Comment lire les numéros. */
export function CleDesNumeros({ avecAppuis, ailleurs = false }: { avecAppuis: boolean; ailleurs?: boolean }) {
  return (
    <p className="cle-numeros">
      {ailleurs
        ? typo('Le plan numéroté, en grand, est sur la feuille suivante.')
        : typo(`Posez les pièces dans l’ordre des numéros, à partir du 1 noir.${avecAppuis ? ' Un numéro carré : un appui du pont, tunnel ou pilier, à mettre avant le rail suivant.' : ''}`)}
    </p>
  )
}
