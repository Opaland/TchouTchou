import type { CSSProperties } from 'react'
import { catalogue, COTES_DEFAUT } from '../domaine/pieces'
import { Arbre } from './Arbre'
import { BOIS, BORD_DESSIN, ENCRE, FEUTRE, HABITS } from './couleurs'
import { brancheAiguillage } from './formes'
import { Tunnel } from './Tunnel'
import '../styles/picto.css'

/**
 * L'aiguillage en Y vu de dessus : un trapèze, étroit à l'entrée, et deux voies droites dont les
 * rainures se croisent en X. Il est plus trapu que la vraie pièce, pour que les bouts se lisent :
 * les deux formes ne diffèrent que par eux. Un bouton rond qui dépasse, de la taille de ceux de la
 * mini-droite, ou un creux taillé dans le bord, qui laisse voir le tapis.
 */
function AiguillageY({ id }: { id: 'aiguillage-y' | 'aiguillage-y-boutons' }) {
  const [gauche, droite] = [11, 53]
  const [etroit, large, sortie] = [8, 17, 8.5]
  const bout = (genre: 'bouton' | 'creux', cote: 'etroit' | 'large', y: number) => {
    const x = cote === 'etroit' ? gauche : droite
    // Vers l'intérieur de la pièce : un bouton en sort, un creux y entre.
    const dedans = cote === 'etroit' ? 1 : -1
    const marque = { [`data-${genre}`]: cote, 'data-y': y }
    if (genre === 'bouton') {
      return (
        <g key={`${cote}${y}`}>
          <path d={`M${x} ${y}H${x - dedans * 3}`} stroke={BORD_DESSIN} strokeWidth={5} />
          <circle {...marque} cx={x - dedans * 4.5} cy={y} r={5} fill={BOIS} stroke={BORD_DESSIN} strokeWidth={2} />
        </g>
      )
    }
    const col = x + dedans * 1.5
    const d = `M${x - dedans} ${y - 2}H${col}A4 4 0 1 ${dedans === 1 ? 1 : 0} ${col} ${y + 2}H${x - dedans}`
    return <path key={`${cote}${y}`} {...marque} d={d} fill={FEUTRE} stroke={BORD_DESSIN} strokeWidth={1.5} />
  }
  const unBouton = id === 'aiguillage-y'
  return (
    <>
      <path d={`M${gauche} ${24 - etroit}L${droite} ${24 - large}V${24 + large}L${gauche} ${24 + etroit}Z`} fill={BOIS} stroke={BORD_DESSIN} strokeWidth={1.5} />
      {[-1, 1].flatMap((voie) =>
        [-1, 1].map((rainure) => {
          const y = 24 + rainure * 4
          return <path key={`${voie}${rainure}`} data-rainure d={`M${gauche} ${y}L${droite} ${y + voie * sortie}`} fill="none" stroke={BORD_DESSIN} strokeWidth={1.3} />
        }),
      )}
      {bout(unBouton ? 'bouton' : 'creux', 'etroit', 24)}
      {[-1, 1].map((s) => bout(unBouton ? 'creux' : 'bouton', 'large', 24 + s * sortie))}
    </>
  )
}

/** Un dessin tourné sur lui-même, réduit juste assez pour tenir dans le cadre de 64 sur 48. */
function tourner(degres: number): string {
  const a = (degres * Math.PI) / 180
  const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))]
  // La moitié d'un Y : 32 de long avec ses boutons, 18 de large.
  const taille = Math.min(1, 32 / (32 * c + 18 * s), 24 / (32 * s + 18 * c))
  return `translate(32 24) rotate(${degres.toFixed(1)}) scale(${taille.toFixed(3)}) translate(-32 -24)`
}

/** La longueur de chaque droite ordinaire, en millimètres : toutes sont dessinées à la même échelle. */
const LONGUEURS = new Map(catalogue(COTES_DEFAUT).map((p) => [p.id, p.longueur ?? 0]))
const LA_PLUS_GRANDE = LONGUEURS.get('droite-240')!

/**
 * Une droite à l'échelle des autres. Dans une liste, elle part du même bord que toutes, et la place de la plus grande se
 * voit en pointillé derrière elle : on compare d'un coup d'œil, sans lire (voir `picto.css`).
 */
function Droite({ longueur }: { longueur: number }) {
  const entiere = 60
  const l = (entiere * longueur) / LA_PLUS_GRANDE
  return (
    <>
      <path className="etalon" d={`M2 16.5H${2 + entiere}V31.5H2Z`} fill="none" stroke="#ffffff" strokeWidth={1.4} strokeDasharray="3 2.6" />
      <g className="droite" style={{ '--bord': `${((l - entiere) / 2).toFixed(2)}px` } as CSSProperties}>
        <path d={`M${32 - l / 2} 24H${32 + l / 2}`} fill="none" stroke={BORD_DESSIN} strokeWidth={15} />
        <path d={`M${32 - l / 2 + 1.5} 24H${32 + l / 2 - 1.5}`} fill="none" stroke={BOIS} strokeWidth={12} />
      </g>
    </>
  )
}

/** Petit dessin de chaque pièce, pour la reconnaître sans lire. `tour` : tourné d'autant de degrés, comme sur le plan. */
export function Picto({ id, sens, tour }: { id: string; sens?: 1 | -1; tour?: number }) {
  const bois = { fill: 'none', stroke: BOIS, strokeWidth: 12, strokeLinecap: 'butt' as const }
  const bord = { fill: 'none', stroke: BORD_DESSIN, strokeWidth: 15, strokeLinecap: 'butt' as const }
  const cerne = { stroke: ENCRE, strokeWidth: 1.8, strokeLinejoin: 'round' as const }
  const dessin = () => {
    switch (id) {
      case 'droite-240':
      case 'droite-longue':
      case 'droite-courte':
      case 'droite-108':
      case 'droite-72':
        return <Droite longueur={LONGUEURS.get(id)!} />
      case 'droite-54-trous':
        // Deux creux : un rond sombre à chaque bout.
        return (<><path d="M21 24H43" {...bord} strokeWidth={19} /><path d="M22 24H42" {...bois} strokeWidth={16} /><circle cx="26" cy="24" r="3.6" fill="#22302a" /><circle cx="38" cy="24" r="3.6" fill="#22302a" /></>)
      case 'droite-54-tenons':
        // Deux tenons : un bouton de bois qui dépasse à chaque bout.
        return (<><path d="M17 24H47" stroke={BORD_DESSIN} strokeWidth={5} /><circle cx="17" cy="24" r="5" fill="#e6c88f" stroke={BORD_DESSIN} strokeWidth={2} /><circle cx="47" cy="24" r="5" fill="#e6c88f" stroke={BORD_DESSIN} strokeWidth={2} /><path d="M24 24H40" {...bord} strokeWidth={19} /><path d="M25 24H39" {...bois} strokeWidth={16} /></>)
      case 'aiguillage-gauche':
      case 'aiguillage-droit': {
        // Vu de dessus, le train va vers la droite du dessin : « à gauche » part vers le haut.
        // La branche finit par une coupe d'équerre, fermée d'un liseré comme le bout d'un rail.
        const haut = id === 'aiguillage-gauche'
        const y = haut ? 35 : 13
        const b = brancheAiguillage(52, 40, 12, haut ? -1 : 1, 60)
        return (<><g data-branche transform={`translate(32 ${y})`}><path d={b.bord} {...bord} /><path d={b.bois} {...bois} /></g><path d={`M6 ${y}H58`} {...bord} /><path d={`M7 ${y}H57`} {...bois} /></>)
      }
      case 'aiguillage-y':
      case 'aiguillage-y-boutons':
        return <AiguillageY id={id} />
      case 'passage-a-niveau':
        // La route en travers, sa ligne blanche, le rail par-dessus, et une barrière de chaque côté.
        return (<><rect x="17" y="1" width="30" height="46" fill={HABITS.passage.fond} /><path d="M17 1V47M47 1V47" stroke={HABITS.passage.lisere} strokeWidth={2} /><path data-ligne-blanche d="M32 1V47" stroke="#fff" strokeWidth={2} strokeDasharray="4 3" /><path d="M8 24H56" {...bord} /><path d="M9 24H55" {...bois} />{[-1, 1].map((s) => { const d = `M${32 + s * 19.5} ${24 + s * 13}H32`; return (<g key={s}><path d={d} stroke="#d63a2f" strokeWidth={4.5} /><path d={d} stroke="#fff" strokeWidth={4.5} strokeDasharray="4 5" strokeDashoffset={-5} /><circle cx={32 + s * 19.5} cy={24 + s * 13} r="3.6" fill="#fff" stroke={ENCRE} strokeWidth={1.8} /></g>) })}</>)
      case 'clochette-brio':
        return (<><path d="M22 36H42" {...bord} /><path d="M23 36H41" {...bois} /><rect x="30.5" y="4" width="3" height="8" fill={ENCRE} /><path d="M23 22a9 10 0 0 1 18 0v3H23z" fill={HABITS.clochette.fond} stroke={HABITS.clochette.lisere} strokeWidth={2} strokeLinejoin="round" /><circle cx="32" cy="26.5" r="2.6" fill={ENCRE} /></>)
      case 'pont-arcs': {
        const arcs = 'M15 27a8.5 12 0 0 1 17 0a8.5 12 0 0 1 17 0'
        return (<><path d="M14 34H50" {...bord} /><path d="M15 34H49" {...bois} /><path d={arcs} fill="none" stroke={HABITS['pont-arcs'].lisere} strokeWidth={7.5} strokeLinecap="round" /><path d={arcs} fill="none" stroke={HABITS['pont-arcs'].fond} strokeWidth={4.5} strokeLinecap="round" /></>)
      }
      case 'grand-pont': {
        const arcs = 'M5 29a9 16 0 0 1 18 0a9 16 0 0 1 18 0a9 16 0 0 1 18 0'
        return (<><path d="M3 36H61" {...bord} stroke={BORD_DESSIN} /><path d="M4 36H60" {...bois} stroke="#f39a2b" /><path d={arcs} fill="none" stroke={HABITS['grand-pont'].lisere} strokeWidth={7.5} strokeLinecap="round" /><path d={arcs} fill="none" stroke={HABITS['grand-pont'].fond} strokeWidth={4.5} strokeLinecap="round" /></>)
      }
      case 'plaque-tournante':
        return (<><path d="M23.3 3h17.4L53 15.3v17.4L40.7 45H23.3L11 32.7V15.3z" fill="#7ccf9b" {...cerne} /><circle cx="32" cy="24" r="15" fill="#c9ecd6" stroke={ENCRE} strokeWidth={1.2} /><g transform="rotate(-22 32 24)"><path d="M17 24H47" {...bord} strokeWidth={12} /><path d="M18 24H46" {...bois} strokeWidth={9} /></g><circle cx="32" cy="24" r="2.5" fill="#22302a" /></>)
      case 'courbe-grande':
        return (<><path d="M54 45A44 44 0 0 0 41 13" {...bord} /><path d="M54 44A44 44 0 0 0 41.5 14" {...bois} /></>)
      case 'courbe-petite':
        return (<><path d="M40 45A60 60 0 0 0 35.4 21" {...bord} /><path d="M40 44A60 60 0 0 0 35.6 22" {...bois} /></>)
      case 'rampe':
        return (<><path d="M4 40C26 40 38 14 60 14" {...bord} stroke={BORD_DESSIN} /><path d="M5 40C26 40 38 14 59 14" {...bois} stroke="#f39a2b" /></>)
      case 'pilier':
        return <rect x="20" y="8" width="24" height="34" rx="3" fill="#2a5fb0" {...cerne} />
      case 'tunnel':
        // Vu de dessus, comme sur le plan : un bout de rail qui passe sous le toit violet.
        return (<><path d="M5 24H59" {...bord} /><path d="M6 24H58" {...bois} /><g transform="translate(32 24) scale(0.34)"><Tunnel longueur={100} largeur={38} /></g></>)
      case 'gare':
        return (<><rect x="14" y="22" width="36" height="20" fill="#f2b632" {...cerne} /><path d="M10 22 32 6l22 16z" fill="#d63a2f" {...cerne} /></>)
      case 'arbre':
        // Cerné de sombre, comme sur le plan : le feuillage seul se fondait dans le feutre (issue 878).
        return <g transform="translate(32 24) scale(0.48)"><Arbre /></g>
      // Les véhicules, vus de côté, l'avant à droite.
      // Cernés de sombre, comme l'arbre : le corps bleu ou rose se fondait dans le feutre (issue 325).
      case 'locomotive':
        return (<><path d="M10 9h19v11h25v15H10z" fill="#12a5a0" {...cerne} /><rect x="7.5" y="6" width="24" height="5" rx="2" fill="#ffffff" {...cerne} /><rect x="14" y="14" width="11" height="7" rx="1" fill="#bfe3f2" /><rect x="37" y="14" width="9" height="6" rx="2" fill="#f4dc3a" {...cerne} /><circle cx="49.5" cy="26" r="2.5" fill="#fff3b0" /><circle cx="19" cy="39" r="5" fill="#22302a" /><circle cx="19" cy="39" r="1.8" fill="#f2b632" /><circle cx="45" cy="39" r="5" fill="#22302a" /><circle cx="45" cy="39" r="1.8" fill="#f2b632" /></>)
      case 'wagon':
        // Un wagon peint chargé de caisses, comme derrière la locomotive de départ en relief (issue 329).
        return (<><path d="M16 11h13v11H16zM31 7h16v15H31z" fill="#c99a5b" {...cerne} /><path d="M19 16.5h7M34.5 14.5h9" stroke={BORD_DESSIN} strokeWidth={2} /><path data-bords d="M9 20h46v15H9z" fill="#f4dc3a" {...cerne} /><path d="M10.5 25h43" stroke={ENCRE} strokeOpacity={0.35} strokeWidth={1.5} /><circle cx="20" cy="39" r="5" fill="#22302a" /><circle cx="20" cy="39" r="1.8" fill="#f2b632" /><circle cx="44" cy="39" r="5" fill="#22302a" /><circle cx="44" cy="39" r="1.8" fill="#f2b632" /></>)
      case 'voiture':
        return (<><rect x="8" y="12" width="48" height="23" rx="3" fill="#e86aa6" {...cerne} /><rect x="6" y="8" width="52" height="6" rx="2.5" fill="#ffffff" {...cerne} /><rect x="13" y="19" width="9" height="8" rx="1" fill="#bfe3f2" /><rect x="27.5" y="19" width="9" height="8" rx="1" fill="#bfe3f2" /><rect x="42" y="19" width="9" height="8" rx="1" fill="#bfe3f2" /><circle cx="20" cy="39" r="5" fill="#22302a" /><circle cx="20" cy="39" r="1.8" fill="#f2b632" /><circle cx="44" cy="39" r="5" fill="#22302a" /><circle cx="44" cy="39" r="1.8" fill="#f2b632" /></>)
      default:
        return (<><path d="M20 30a12 12 0 0 1 24 0v6H20z" fill="#f2b632" /><circle cx="32" cy="40" r="4" fill="#a97f3f" /><rect x="29" y="8" width="6" height="12" fill="#22302a" /></>)
    }
  }
  return (
    <svg className="picto" viewBox="0 0 64 48" aria-hidden="true">
      {/* Les courbes se lisent du bas vers le haut, comme le train avance : la gauche part à gauche.
          Une courbe à droite ou une rampe qui descend : le même dessin, retourné. */}
      <g transform={tour !== undefined ? tourner(tour) : sens === -1 ? 'translate(64 0) scale(-1 1)' : undefined}>{dessin()}</g>
    </svg>
  )
}
