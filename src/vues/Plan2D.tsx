import { Fragment, useMemo, type ReactNode } from 'react'
import { avancerPartiel, emprise, ORIGINE, tracer, type Catalogue, type Circuit, type Element, type Pose } from '../domaine/circuit'
import { NIVEAUX, niveaux } from '../domaine/relief'
import { supports } from '../domaine/validation'
import { useTrainPlan } from './TrainPlan'
import { typo } from './typo'

interface Props {
  circuit: Circuit
  cat: Catalogue
  largeur: number
  titre: string
  /** Guide de montage : indice de la pièce à poser ; les suivantes sont estompées. */
  etape?: number
  /** Guide de montage : ne montrer que les abords de la pièce à poser. */
  dePres?: boolean
  /** Indices des pièces signalées introuvables. */
  absentes?: number[]
  /** Petite carte : le trait s'épaissit pour qu'un circuit de trois cents rails reste lisible. */
  vignette?: boolean
  /**
   * Atelier : marque le départ, garde un cadre assez large pour qu'une première
   * pièce ne remplisse pas tout l'écran, et entoure l'endroit `ici` où ça se chevauche.
   */
  atelier?: { ici?: { x: number; y: number } }
  /** Un petit train fait le tour du circuit ; `roule` faux, il attend sur la voie. */
  train?: { roule: boolean }
}

/** Demi-côté du cadre minimal de l'atelier, en millimètres. */
const CADRE_ATELIER = 330
/** Taille minimale du drapeau de départ, en part du plus grand côté du plan : une douzaine de pixels sur un téléphone. */
const PART_MARQUE = 0.05

function ligne(depart: Pose, e: Element, cat: Catalogue, de: number, a: number, decalage: number): string {
  const n = 8
  const pts: string[] = []
  for (let k = 0; k <= n; k++) {
    const p = avancerPartiel(depart, e, cat, de + ((a - de) * k) / n)
    const cap = (p.cap * Math.PI) / 180
    const x = p.x - Math.sin(cap) * decalage
    const y = p.y + Math.cos(cap) * decalage
    pts.push(`${x.toFixed(1)},${(-y).toFixed(1)}`)
  }
  return `M${pts.join('L')}`
}

/** Plan vu de dessus : rails colorés par hauteur, ombre portée sous les ponts. */
export function Plan2D(props: Props) {
  // Le train a son propre rythme d'images : il vit dans un composant à part, pour que les rails ne soient pas redessinés avec lui.
  return props.train ? <PlanAvecTrain {...props} train={props.train} /> : <Dessin {...props} />
}

function PlanAvecTrain(props: Props & { train: { roule: boolean } }) {
  const largeur = largeurDessinee(props.circuit, props.cat, props.largeur, props.vignette)
  const couches = useTrainPlan(props.circuit, props.cat, largeur, props.train.roule)
  return <Dessin {...props} couches={couches} />
}

/** Sur une vignette, la voie ne descend jamais sous un centième du dessin. */
function largeurDessinee(circuit: Circuit, cat: Catalogue, largeurVoie: number, vignette?: boolean): number {
  if (!vignette) return largeurVoie
  const e = emprise(circuit, cat, largeurVoie)
  return Math.max(largeurVoie, Math.max(e.largeur, e.profondeur) / 70)
}

function Dessin({ circuit, cat, largeur: largeurVoie, titre, etape, dePres, absentes, vignette, atelier, couches }: Props & { couches?: { bas: ReactNode; haut: ReactNode } }) {
  const dessin = useMemo(() => {
    const { poses } = tracer(circuit, cat)
    const niv = niveaux(circuit, cat)
    const e = emprise(circuit, cat, largeurVoie)
    const pieces = circuit.elements
      .map((el, i) => ({ el, rang: i, depart: poses[i]!, niveau: niv[i]!, ordre: niv[i] === 'sol' ? 0 : niv[i] === 'pente' ? 1 : 2 }))
      .sort((a, b) => a.ordre - b.ordre)
    const appuis = supports(circuit, cat, largeurVoie)
    return { pieces, e, poses, piliers: appuis.filter((p) => p.genre !== 'tunnel'), tunnels: appuis.filter((p) => p.genre === 'tunnel') }
  }, [circuit, cat, largeurVoie])

  const { e, pieces, piliers, tunnels, poses } = dessin
  const largeur = vignette ? Math.max(largeurVoie, Math.max(e.largeur, e.profondeur) / 70) : largeurVoie
  // Le train au sol se glisse après la dernière pièce posée au sol : les rampes et les ponts passent par-dessus lui.
  const dernierAuSol = pieces.reduce((dernier, p, i) => (p.ordre === 0 ? i : dernier), -1)
  const marge = 36
  const courante = etape !== undefined ? circuit.elements[etape] : undefined
  const depart = etape !== undefined ? poses[etape] : undefined
  const milieu = courante && depart ? avancerPartiel(depart, courante, cat, 0.5) : undefined
  // Dans l'atelier vide, la flèche part du départ : elle dit dans quel sens ira la première pièce.
  // Le cadre minimal de l'atelier est centré sur le circuit, comme sur la fiche : la boucle reste au milieu du tapis.
  const mx = (e.minX + e.maxX) / 2
  const my = (e.minY + e.maxY) / 2
  const demiX = Math.max((e.maxX - e.minX) / 2, CADRE_ATELIER)
  const demiY = Math.max((e.maxY - e.minY) / 2, CADRE_ATELIER)
  const cadre = atelier ? { minX: mx - demiX, maxX: mx + demiX, minY: my - demiY, maxY: my + demiY } : e
  // Le drapeau et la flèche gardent une taille lisible : ils grossissent avec le cadre sur un grand circuit, et à vide.
  const vide = circuit.elements.length === 0
  const grossi = atelier ? Math.max(vide ? 1.8 : 1, (PART_MARQUE * (2 * Math.max(demiX, demiY) + 2 * marge)) / (largeur * 1.24)) : 1
  const bout = courante && depart ? avancerPartiel(depart, courante, cat, 1) : atelier && vide ? { ...ORIGINE, x: largeur * 1.6 * grossi } : undefined
  const RAYON_PROCHE = 420
  const vue =
    dePres && milieu
      ? `${milieu.x - RAYON_PROCHE} ${-milieu.y - RAYON_PROCHE} ${2 * RAYON_PROCHE} ${2 * RAYON_PROCHE}`
      : `${cadre.minX - marge} ${-cadre.maxY - marge} ${cadre.maxX - cadre.minX + 2 * marge} ${cadre.maxY - cadre.minY + 2 * marge}`

  return (
    <svg className="plan" viewBox={vue} role="img" aria-label={titre}>
      {piliers.map((p, i) => (
        <circle key={`o${i}`} cx={p.x + 16} cy={-p.y + 16} r={largeur * 0.75} fill="#0d3b2a" opacity={0.3} />
      ))}
      {tunnels.map((p, i) => (
        // Le tunnel du coffret porte le pont : deux joues rouges de part et d'autre de la voie du dessous.
        <g key={`t${i}`} data-appui="tunnel" transform={`translate(${p.x} ${-p.y}) rotate(${-(p.capDessous ?? 0)})`} fill="#d64533" stroke="#fff" strokeWidth={3}>
          <rect x={-55} y={-largeur / 2 - 20} width={110} height={14} rx={4} />
          <rect x={-55} y={largeur / 2 + 8} width={110} height={14} rx={4} />
        </g>
      ))}
      {pieces.map(({ el, depart, niveau, rang }, i) => {
        const n = NIVEAUX[niveau]
        const aVenir = etape !== undefined && rang > etape
        return (
          <Fragment key={i}>
            <g fill="none" opacity={aVenir ? 0.4 : 1} data-etat={etape === undefined ? undefined : aVenir ? 'a-venir' : rang === etape ? 'en-cours' : 'pose'}>
              {rang === etape && <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#fff" strokeWidth={largeur + 22} strokeLinecap="round" />}
              {absentes?.includes(rang) && (
                <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#fff" strokeWidth={largeur + 26} strokeDasharray="18 14" data-etat="absente" />
              )}
              {niveau !== 'sol' && (
                <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#0d3b2a" strokeOpacity={0.3} strokeWidth={largeur + 4} transform="translate(14 14)" />
              )}
              <path d={ligne(depart, el, cat, 0, 1, 0)} stroke={n.bord} strokeWidth={largeur + 5} />
              <path d={ligne(depart, el, cat, 0.015, 0.985, 0)} stroke={n.couleur} strokeWidth={largeur} />
              <path d={ligne(depart, el, cat, 0.015, 0.985, largeur * 0.25)} stroke={n.bord} strokeOpacity={0.55} strokeWidth={largeur * 0.12} />
              <path d={ligne(depart, el, cat, 0.015, 0.985, -largeur * 0.25)} stroke={n.bord} strokeOpacity={0.55} strokeWidth={largeur * 0.12} />
              {niveau === 'haut' && <path d={ligne(depart, el, cat, 0.06, 0.94, 0)} stroke="#fff" strokeWidth={largeur * 0.16} strokeDasharray="26 16" />}
              {niveau === 'pente' &&
                [0.25, 0.5, 0.75].map((t) => {
                  // Chevrons pointés vers le haut de la rampe.
                  const p = avancerPartiel(depart, el, cat, t)
                  const versLeHaut = (el.sens ?? 1) === 1 ? 0 : 180
                  return (
                    <path
                      key={t}
                      d="M-9 -13L9 0L-9 13"
                      stroke="#fff"
                      strokeWidth={6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      transform={`translate(${p.x} ${-p.y}) rotate(${-p.cap + versLeHaut})`}
                    />
                  )
                })}
            </g>
            {i === dernierAuSol && couches?.bas}
          </Fragment>
        )
      })}
      {dernierAuSol < 0 && couches?.bas}
      {atelier && (
        // Le départ : un rond blanc et son drapeau, là où la boucle doit revenir.
        <g data-depart transform={`scale(${grossi.toFixed(2)})`}>
          <circle r={largeur * 0.62} fill="#fff" stroke="#17251f" strokeWidth={6} />
          <path d="M-7 14V-15L13 -7L-7 1" fill="#d63a2f" stroke="#17251f" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
        </g>
      )}
      {bout && (
        // Le sens de marche du train sur la pièce à poser.
        <path
          d="M-30 -24L14 0L-30 24Z"
          fill="#17251f"
          stroke="#fff"
          strokeWidth={6}
          strokeLinejoin="round"
          transform={`translate(${bout.x} ${-bout.y}) rotate(${-bout.cap}) scale(${grossi.toFixed(2)})`}
          data-fleche
        />
      )}
      {atelier?.ici && (
        <g data-chevauchement fill="none">
          <circle cx={atelier.ici.x} cy={-atelier.ici.y} r={largeur * 1.5} stroke="#fff" strokeWidth={16} />
          <circle cx={atelier.ici.x} cy={-atelier.ici.y} r={largeur * 1.5} stroke="#d63a2f" strokeWidth={9} strokeDasharray="20 12" />
        </g>
      )}
      {piliers.map((p, i) => (
        <circle key={`p${i}`} cx={p.x} cy={-p.y} r={largeur * 0.22} fill="#2a5fb0" stroke="#fff" strokeWidth={3} />
      ))}
      {couches?.haut}
    </svg>
  )
}

export function Legende({ presents }: { presents: Set<string> }) {
  return (
    <ul className="legende" aria-label="Code couleur des hauteurs">
      {Object.entries(NIVEAUX)
        .filter(([k]) => presents.has(k))
        .map(([k, v]) => (
          <li key={k}>
            <span className="pastille" style={{ background: v.couleur, borderColor: v.bord }} />
            {typo(v.nom)}
          </li>
        ))}
      {presents.has('haut') || presents.has('pente') ? (
        <li>
          <span className="pastille ronde" style={{ background: '#2a5fb0', borderColor: '#fff' }} />
          Pilier
        </li>
      ) : null}
    </ul>
  )
}
