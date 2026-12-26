import { useMemo } from 'react'
import { avancerPartiel, emprise, ORIGINE, tracer, type Catalogue, type Circuit, type Element, type Pose } from '../domaine/circuit'
import { ouPoserLeTunnel } from '../domaine/decor'
import type { Habit } from '../domaine/pieces'
import { NIVEAUX, niveaux } from '../domaine/relief'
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
  /** La caisse a un tunnel : on montre sur quelle droite il se pose. */
  tunnel?: boolean
}

const GRIS = '#8d939b'
const GRIS_FONCE = '#5d646d'

/** Des arcs le long d'un bord de la voie : `s` vaut -1 à gauche du train, 1 à droite. */
function festons(longueur: number, nombre: number, s: number, bord: number): string {
  const pas = longueur / nombre
  let d = `M${-longueur / 2} ${s * bord}`
  for (let i = 0; i < nombre; i++) d += `q${pas / 2} ${s * pas * 0.42} ${pas} 0`
  return d
}

/**
 * Ce qui passe sous le rail d'une pièce particulière : la plaque du passage à niveau,
 * la branche de l'aiguillage. Repère : x dans le sens de la marche, y vers la droite du train.
 */
function Dessous({ habit, longueur, largeur, couleur, bord }: { habit: Habit; longueur: number; largeur: number; couleur: string; bord: string }) {
  if (habit === 'passage') return <rect x={-longueur / 2 + 4} y={-longueur / 2} width={longueur - 8} height={longueur} rx={10} fill={GRIS} stroke={GRIS_FONCE} strokeWidth={5} />
  if (habit === 'aiguillage-gauche' || habit === 'aiguillage-droit') {
    const s = habit === 'aiguillage-gauche' ? -1 : 1
    const d = `M${-longueur / 2} 0C${-longueur / 8} 0 ${longueur / 6} ${s * longueur * 0.1} ${longueur / 2} ${s * longueur * 0.36}`
    return (
      <>
        <path d={d} stroke={bord} strokeWidth={largeur + 5} />
        <path d={d} stroke={couleur} strokeWidth={largeur} />
      </>
    )
  }
  return null
}

/** Ce qui se voit par-dessus : la barrière, la clochette, les arcs d'un pont. */
function Dessus({ habit, longueur, largeur }: { habit: Habit; longueur: number; largeur: number }) {
  const cote = largeur / 2
  if (habit === 'passage') {
    const y = cote + longueur * 0.16
    return (
      <>
        <path d={`M${-longueur * 0.32} ${y}H${longueur * 0.32}`} stroke="#d63a2f" strokeWidth={largeur * 0.3} />
        <path d={`M${-longueur * 0.32} ${y}H${longueur * 0.32}`} stroke="#fff" strokeWidth={largeur * 0.3} strokeDasharray={`${longueur * 0.08} ${longueur * 0.08}`} strokeDashoffset={-longueur * 0.08} />
        <circle cx={-longueur * 0.32} cy={y} r={largeur * 0.24} fill="#fff" stroke="#17251f" strokeWidth={4} />
      </>
    )
  }
  if (habit === 'clochette') {
    return (
      <>
        <circle cy={cote + largeur * 0.42} r={largeur * 0.4} fill="#f2b632" stroke="#8a6a12" strokeWidth={5} />
        <circle cy={cote + largeur * 0.42} r={largeur * 0.12} fill="#8a6a12" />
      </>
    )
  }
  if (habit === 'pont-arcs' || habit === 'grand-pont') {
    const nombre = habit === 'pont-arcs' ? 2 : 3
    return (
      <>
        {[-1, 1].map((s) => (
          <path key={s} d={festons(longueur - 8, nombre, s, cote + 2)} stroke={habit === 'pont-arcs' ? '#d63a2f' : '#f07a1c'} strokeWidth={largeur * 0.24} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </>
    )
  }
  return null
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
export function Plan2D({ circuit, cat, largeur: largeurVoie, titre, etape, dePres, absentes, vignette, atelier, tunnel }: Props) {
  const dessin = useMemo(() => {
    const { poses } = tracer(circuit, cat)
    const niv = niveaux(circuit, cat)
    const e = emprise(circuit, cat, largeurVoie)
    const pieces = circuit.elements
      .map((el, i) => ({ el, rang: i, depart: poses[i]!, niveau: niv[i]!, ordre: niv[i] === 'sol' ? 0 : niv[i] === 'pente' ? 1 : 2 }))
      .sort((a, b) => a.ordre - b.ordre)
    return { pieces, e, poses, piliers: poses.filter((p) => p.z > 1), abri: tunnel ? ouPoserLeTunnel(circuit, cat) : null }
  }, [circuit, cat, largeurVoie, tunnel])

  const { e, pieces, piliers, poses, abri } = dessin
  const longueurTunnel = cat.get('tunnel')?.longueur ?? 100
  // Sur une vignette, la voie ne descend jamais sous un centième du dessin.
  const largeur = vignette ? Math.max(largeurVoie, Math.max(e.largeur, e.profondeur) / 70) : largeurVoie
  // Une plaque de passage à niveau, une branche d'aiguillage ou un tunnel dépassent du rail : le cadre leur fait de la place.
  const marge = abri || pieces.some(({ el }) => cat.get(el.piece)?.habit) ? 84 : 36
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
      {pieces.map(({ el, depart, niveau, rang }, i) => {
        const n = NIVEAUX[niveau]
        const aVenir = etape !== undefined && rang > etape
        const type = cat.get(el.piece)
        const milieu = type?.habit ? avancerPartiel(depart, el, cat, 0.5) : null
        const repere = milieu ? `translate(${milieu.x.toFixed(1)} ${(-milieu.y).toFixed(1)}) rotate(${(-milieu.cap).toFixed(1)})` : undefined
        return (
          <g key={i} fill="none" opacity={aVenir ? 0.4 : 1} data-etat={etape === undefined ? undefined : aVenir ? 'a-venir' : rang === etape ? 'en-cours' : 'pose'}>
            {rang === etape && <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#fff" strokeWidth={largeur + 22} strokeLinecap="round" />}
            {absentes?.includes(rang) && (
              <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#fff" strokeWidth={largeur + 26} strokeDasharray="18 14" data-etat="absente" />
            )}
            {niveau !== 'sol' && (
              <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#0d3b2a" strokeOpacity={0.3} strokeWidth={largeur + 4} transform="translate(14 14)" />
            )}
            {type?.habit && (
              <g transform={repere} data-dessous={type.habit}>
                <Dessous habit={type.habit} longueur={type.longueur ?? 0} largeur={largeur} couleur={n.couleur} bord={n.bord} />
              </g>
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
            {type?.habit && (
              <g transform={repere} data-habit={type.habit}>
                <Dessus habit={type.habit} longueur={type.longueur ?? 0} largeur={largeur} />
              </g>
            )}
          </g>
        )
      })}
      {abri && (
        // Le tunnel de la caisse, posé par-dessus une droite : un toit gris, plus sombre à ses deux bouches.
        <g data-habit="tunnel" transform={`translate(${abri.x.toFixed(1)} ${(-abri.y).toFixed(1)}) rotate(${(-abri.cap).toFixed(1)})`}>
          <rect x={-longueurTunnel / 2} y={-largeur / 2 - 16} width={longueurTunnel} height={largeur + 32} rx={12} fill="#aab0b7" stroke={GRIS_FONCE} strokeWidth={5} />
          <rect x={-longueurTunnel / 2 + 2} y={-largeur / 2 - 6} width={12} height={largeur + 12} rx={5} fill={GRIS_FONCE} />
          <rect x={longueurTunnel / 2 - 14} y={-largeur / 2 - 6} width={12} height={largeur + 12} rx={5} fill={GRIS_FONCE} />
          <path d={`M${-longueurTunnel / 2 + 22} 0H${longueurTunnel / 2 - 22}`} stroke="#fff" strokeOpacity={0.6} strokeWidth={6} strokeLinecap="round" />
        </g>
      )}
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
