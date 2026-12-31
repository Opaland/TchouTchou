import { useMemo } from 'react'
import { avancerPartiel, enBiais, milieu, tracer, type Catalogue, type Circuit, type Pose } from '../domaine/circuit'
import { poser } from '../domaine/piece'
import type { Transformation } from '../domaine/transforme'
import type { Appui } from '../domaine/validation'
import { BOIS, BORD_BOIS, ENCRE } from './couleurs'
import { brancheAiguillage } from './formes'
import { useSens } from './pose'

interface Dessin {
  trait: Trait
  etat: Etat
  genre?: 'enlever' | 'poser'
}

/** Ce qu'un rail ou un appui a l'air d'être à ce moment du guide. */
type Etat = 'reste' | 'present' | 'ici' | 'futur' | 'parti'

interface Trait {
  cle: string
  /** La voie, dans le repère du circuit monté, y vers le haut. */
  points: Array<{ x: number; y: number }>
  milieu: { x: number; y: number }
  z: number
  /** Un aiguillage : sa branche libre, qui dit de quel côté le poser. */
  branche?: { d: string; repere: string }
}

function traits(prefixe: string, c: Circuit, cat: Catalogue, largeur: number, origine?: Pose): Trait[] {
  const { poses } = tracer(c, cat, origine)
  return c.elements.map((e, i) => {
    const depart = poses[i]!
    const n = cat.get(e.piece)?.genre === 'courbe' || enBiais(e) ? 8 : 1
    const points = Array.from({ length: n + 1 }, (_, k) => avancerPartiel(depart, e, cat, k / n))
    const m = milieu(depart, e, cat)
    const p = cat.get(e.piece)
    const habit = p?.habit
    const branche =
      habit === 'aiguillage-gauche' || habit === 'aiguillage-droit'
        ? {
            d: brancheAiguillage(p?.longueur ?? 0, cat.get('courbe-grande')?.rayon ?? 182, largeur, habit === 'aiguillage-gauche' ? -1 : 1).bois,
            repere: `translate(${m.x.toFixed(1)} ${(-m.y).toFixed(1)}) rotate(${(-depart.cap).toFixed(1)})`,
          }
        : undefined
    return { cle: `${prefixe}${i}`, points, milieu: m, z: m.z, branche }
  })
}

/**
 * Le tapis pendant une transformation : gris, ce qu'on laisse ; une croix, le rail à enlever ; un plus, celui qu'on pose.
 * `geste` : le geste en cours ; -1 : l'aperçu, avant de commencer ; le nombre de gestes : c'est fini.
 */
export function PlanTransforme({ monte, transformation: t, geste, cat, largeur, appuis, titre }: {
  monte: Circuit
  transformation: Transformation
  geste: number
  cat: Catalogue
  largeur: number
  /** Les appuis en place au départ. */
  appuis: Appui[]
  titre: string
}) {
  const sens = useSens(monte, cat, largeur, false)
  const avant = useMemo(() => traits('a', monte, cat, largeur), [monte, cat, largeur])
  const apres = useMemo(() => traits('n', t.circuit, cat, largeur, t.origine), [t, cat, largeur])
  // Le cadre tient les deux circuits du début à la fin : le dessin ne saute pas d'un geste à l'autre.
  const cadre = useMemo(() => {
    const pts = [...avant, ...apres].flatMap((r) => r.points).map((p) => poser(p, { x: 0, y: 0, rotation: sens }))
    const m = largeur * 1.6
    const x = Math.min(...pts.map((p) => p.x)) - m
    const y = Math.min(...pts.map((p) => p.y)) - m
    return `${x} ${y} ${Math.max(...pts.map((p) => p.x)) + m - x} ${Math.max(...pts.map((p) => p.y)) + m - y}`
  }, [avant, apres, sens, largeur])

  const rang = (genre: 'enlever' | 'poser', i: number) => t.pas.findIndex((p) => !p.appui && p.genre === genre && p.rang === i)
  const etatDe = (k: number, genre: 'enlever' | 'poser'): Etat =>
    k === geste ? 'ici' : genre === 'enlever' ? (k > geste || geste < 0 ? 'present' : 'parti') : k < geste && geste >= 0 ? 'present' : 'futur'
  const dessines: Dessin[] = [
    ...avant.flatMap((trait, i): Dessin[] => {
      if (t.gardes.includes(i)) return [{ trait, etat: 'reste' }]
      return t.enlever.includes(i) ? [{ trait, etat: etatDe(rang('enlever', i), 'enlever'), genre: 'enlever' }] : []
    }),
    ...apres.flatMap((trait, j): Dessin[] => (t.poser.includes(j) ? [{ trait, etat: etatDe(rang('poser', j), 'poser'), genre: 'poser' }] : [])),
  ]
  // D'abord les emplacements à venir, puis le sol, les rails en hauteur, et le rail du geste par-dessus tout.
  const ordre = (d: Dessin) => (d.etat === 'ici' ? 1e6 : d.etat === 'futur' ? -1e6 : d.trait.z)
  const chemin = (r: Trait) => r.points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${(-p.y).toFixed(1)}`).join('')
  const e = largeur

  // Les appuis : ceux du départ, moins ceux enlevés, plus ceux posés.
  const otes = (a: Appui) => t.pas.findIndex((p) => p.appui && p.genre === 'enlever' && p.rang === a.rang)
  const supports = [
    ...appuis.map((a) => ({ cle: `a${a.rang}`, x: a.x, y: a.y, etat: otes(a) < 0 ? ('reste' as const) : etatDe(otes(a), 'enlever'), genre: 'enlever' as const })),
    ...t.pas.flatMap((p, k) => (p.appui && p.genre === 'poser' ? [{ cle: `n${p.rang}`, x: p.appui.x, y: p.appui.y, etat: etatDe(k, 'poser'), genre: 'poser' as const }] : [])),
  ]
  const marque = (x: number, y: number, genre: 'enlever' | 'poser') => (
    <g transform={`translate(${x.toFixed(1)} ${(-y).toFixed(1)}) rotate(${(genre === 'enlever' ? 45 : 0) - sens})`}>
      <circle r={e * 0.65} fill="#fff" stroke={ENCRE} strokeWidth={e * 0.14} />
      <path d={`M${-e * 0.38} 0H${e * 0.38}M0 ${-e * 0.38}V${e * 0.38}`} stroke={genre === 'enlever' ? '#b3261e' : ENCRE} strokeWidth={e * 0.22} strokeLinecap="round" />
    </g>
  )

  return (
    <svg className="plan-transforme" viewBox={cadre} role="img" aria-label={titre} preserveAspectRatio="xMidYMid meet">
      <g transform={sens ? `rotate(${sens})` : undefined}>
        {dessines
          .filter((d) => d.etat !== 'parti')
          .sort((a, b) => ordre(a) - ordre(b))
          .map(({ trait, etat, genre }) => (
            <g key={trait.cle} data-rail={etat} data-geste={genre} fill="none" strokeLinecap="butt" strokeLinejoin="round">
              {trait.branche && (
                <path data-branche d={trait.branche.d} transform={trait.branche.repere} stroke={etat === 'reste' ? '#c3ccc7' : etat === 'futur' ? ENCRE : BOIS} strokeOpacity={etat === 'futur' ? 0.55 : 1} strokeWidth={etat === 'futur' ? e * 0.18 : e * 0.86} strokeDasharray={etat === 'futur' ? `${e * 0.4} ${e * 0.3}` : undefined} />
              )}
              {etat === 'futur' ? (
                <path d={chemin(trait)} stroke={ENCRE} strokeOpacity={0.55} strokeWidth={e * 0.18} strokeDasharray={`${e * 0.4} ${e * 0.3}`} />
              ) : (
                <>
                  {etat === 'ici' && <path d={chemin(trait)} stroke="#fff" strokeWidth={e * 2} strokeLinecap="round" />}
                  <path d={chemin(trait)} stroke={etat === 'reste' ? '#6f7d76' : etat === 'ici' ? ENCRE : BORD_BOIS} strokeWidth={e * 1.12} />
                  <path d={chemin(trait)} stroke={etat === 'reste' ? '#c3ccc7' : BOIS} strokeWidth={e * 0.86} />
                  {/* La jointure entre deux rails : on les compte. */}
                  <path d={chemin(trait)} stroke={etat === 'reste' ? '#8d9a94' : BORD_BOIS} strokeWidth={e * 0.1} />
                </>
              )}
            </g>
          ))}
        {supports
          .filter((s) => s.etat !== 'parti')
          .map((s) => (
            <g key={s.cle} data-support={s.etat}>
              <circle cx={s.x} cy={-s.y} r={e * 0.4} fill={s.etat === 'reste' ? '#8d9a94' : s.etat === 'futur' ? 'none' : '#2a5fb0'} stroke={s.etat === 'futur' ? ENCRE : '#fff'} strokeWidth={e * 0.1} />
              {s.etat === 'ici' && marque(s.x, s.y, s.genre)}
            </g>
          ))}
        {dessines.map((d) => d.etat === 'ici' && <g key="marque">{marque(d.trait.milieu.x, d.trait.milieu.y, d.genre!)}</g>)}
      </g>
    </svg>
  )
}
