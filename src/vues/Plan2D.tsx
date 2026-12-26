import { useMemo } from 'react'
import { avancerPartiel, emprise, tracer, type Catalogue, type Circuit, type Element, type Pose } from '../domaine/circuit'
import { NIVEAUX, niveaux } from '../domaine/relief'

interface Props {
  circuit: Circuit
  cat: Catalogue
  largeur: number
  titre: string
  /** Guide de montage : indice de la pièce à poser ; les suivantes sont estompées. */
  etape?: number
}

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
export function Plan2D({ circuit, cat, largeur, titre, etape }: Props) {
  const dessin = useMemo(() => {
    const { poses } = tracer(circuit, cat)
    const niv = niveaux(circuit, cat)
    const e = emprise(circuit, cat, largeur)
    const pieces = circuit.elements
      .map((el, i) => ({ el, rang: i, depart: poses[i]!, niveau: niv[i]!, ordre: niv[i] === 'sol' ? 0 : niv[i] === 'pente' ? 1 : 2 }))
      .sort((a, b) => a.ordre - b.ordre)
    return { pieces, e, piliers: poses.filter((p) => p.z > 1) }
  }, [circuit, cat, largeur])

  const { e, pieces, piliers } = dessin
  const marge = 36
  const vue = `${e.minX - marge} ${-e.maxY - marge} ${e.largeur + 2 * marge} ${e.profondeur + 2 * marge}`

  return (
    <svg className="plan" viewBox={vue} role="img" aria-label={titre}>
      {piliers.map((p, i) => (
        <circle key={`o${i}`} cx={p.x + 16} cy={-p.y + 16} r={largeur * 0.75} fill="#0d3b2a" opacity={0.3} />
      ))}
      {pieces.map(({ el, depart, niveau, rang }, i) => {
        const n = NIVEAUX[niveau]
        const aVenir = etape !== undefined && rang > etape
        return (
          <g key={i} fill="none" opacity={aVenir ? 0.22 : 1} data-etat={etape === undefined ? undefined : aVenir ? 'a-venir' : rang === etape ? 'en-cours' : 'pose'}>
            {rang === etape && <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#fff" strokeWidth={largeur + 22} strokeLinecap="round" />}
            {niveau !== 'sol' && (
              <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#0d3b2a" strokeOpacity={0.3} strokeWidth={largeur + 4} transform="translate(14 14)" />
            )}
            <path d={ligne(depart, el, cat, 0, 1, 0)} stroke={n.bord} strokeWidth={largeur + 5} />
            <path d={ligne(depart, el, cat, 0.015, 0.985, 0)} stroke={n.couleur} strokeWidth={largeur} />
            <path d={ligne(depart, el, cat, 0.015, 0.985, largeur * 0.25)} stroke={n.bord} strokeOpacity={0.55} strokeWidth={largeur * 0.12} />
            <path d={ligne(depart, el, cat, 0.015, 0.985, -largeur * 0.25)} stroke={n.bord} strokeOpacity={0.55} strokeWidth={largeur * 0.12} />
          </g>
        )
      })}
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
            {v.nom}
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
