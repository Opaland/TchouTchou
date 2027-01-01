import { Fragment, useMemo } from 'react'
import { avancerPartiel, echantillonner, emprise, enBiais, milieu as milieuDe, ORIGINE, longueurElement, tracer, type Catalogue, type Circuit, type Point } from '../domaine/circuit'
import { DEPASSEMENT_ROUTE, type Habit } from '../domaine/pieces'
import { composer } from './composition'
import { NIVEAUX, PREMIER_ETAGE, TRAITS } from '../domaine/relief'
import { BOIS, BORD_BOIS, ENCRE, HABITS } from './couleurs'
import { brancheAiguillage, ligne } from './formes'
import { Picto } from './Picto'
import type { Speciale } from './speciales'
import { Tunnel } from './Tunnel'
import type { Inventaire } from '../domaine/pieces'
import { poser } from '../domaine/piece'
import { useCaisseDesAppuis } from './caisse'
import { BORD_POSE, type DecorPose } from '../domaine/decor-pose'
import { Figure } from './DessinDecor'
import { useTrainPlan, type CouchesDuTrain } from './TrainPlan'
import { cadreTourne, useSens } from './pose'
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
  /** Guide de montage : c'est l'appui de la pièce `etape + 1` qu'on met en place, pas encore le rail de l'étape. */
  surAppui?: boolean
  /** Guide de montage : les jonctions dont l'appui n'a pas été trouvé ; on n'en montre que la place. */
  sansAppuis?: number[]
  /** Guide de montage : le rang du rail déjà posé qu'un échange demande de reprendre ; on l'entoure. */
  aReprendre?: number
  /** Petite carte : le trait s'épaissit pour qu'un circuit de trois cents rails reste lisible. */
  vignette?: boolean
  /**
   * Atelier : marque le départ, garde un cadre assez large pour qu'une première
   * pièce ne remplisse pas tout l'écran, et entoure l'endroit `ici` où ça se chevauche.
   * `sansTunnel` : le tunnel qu'il y faudrait manque à la caisse, on n'en montre que la place.
   */
  atelier?: {
    ici?: { x: number; y: number }
    sansTunnel?: boolean
    /** Retouche au milieu : les rails `debut` à `rang` sont entourés, la flèche est au bout de `rang` (-1 : au départ). */
    choisi?: { debut: number; rang: number }
    /** Voie ouverte sans rail choisi : la flèche est au bout, et dit dans quel sens posera le rail suivant. */
    fleche?: boolean
    /** Un rail se touche sur le plan : où, en millimètres, et ce que vaut un pixel. */
    toucher?: (ou: { x: number; y: number }, mmParPx: number) => void
  }
  /** Les rails, du premier au dernier, qu'on est en train de tirer hors du plan : ils pâlissent, le doigt tient le vrai. */
  tire?: [number, number]
  /** Un petit train fait le tour du circuit ; `roule` faux, il attend sur la voie. */
  train?: { roule: boolean; gabarit?: number; depuis?: number }
  /** Les tunnels à poser par-dessus une droite, sans ceux qui portent le pont : `true` pour un seul, ou leur nombre. */
  tunnel?: boolean | number
  /** La caisse qui tient les ponts, si ce n'est pas celle de la famille. */
  caisse?: Inventaire
  /** Les décors posés à la main. */
  decors?: DecorPose[]
  /** Le circuit sous lequel ils sont gardés, quand des rails ont été échangés. */
  origine?: Circuit
  /**
   * « Décorer » : le cadre laisse de la place autour de la voie, `places` montre où un tunnel ou un passage
   * peut aller, et `toucher` reçoit l'endroit touché et ce que vaut un pixel, en millimètres.
   */
  pose?: { places: { x: number; y: number }[]; saisi?: { x: number; y: number }; toucher: (ou: { x: number; y: number }, mmParPx: number) => void }
}

/** La gare, les arbres et les bêtes posés restent lisibles : au moins ce dixième du dessin, et jamais plus petits que ça. */
const PART_FIGURE = 0.1
const FIGURE_MIN = 80

/**
 * Sur une carte, ce qui dépasse du rail est dessiné comme si le circuit ne mesurait jamais plus
 * que cela, en millimètres : une clochette y garde une dizaine de pixels de large, même quand les cartes vont par deux.
 */
const PART_HABIT = 470

/** Des arcs le long d'un bord de la voie : `s` vaut -1 à gauche du train, 1 à droite. */
function festons(longueur: number, nombre: number, s: number, bord: number): string {
  const pas = longueur / nombre
  let d = `M${-longueur / 2} ${s * bord}`
  for (let i = 0; i < nombre; i++) d += `q${pas / 2} ${s * pas * 0.42} ${pas} 0`
  return d
}

interface Habille {
  habit: Habit
  longueur: number
  largeur: number
  /** Grossissement de ce qui dépasse du rail : 1 sur la fiche, davantage sur une petite carte. */
  k: number
}

/** Demi-largeur de la clochette du plan : la voie en fait deux fois et demie. */
const rayonCloche = (largeur: number, k: number) => largeur * 0.56 * k

/** Sur une carte, une clochette grossit moins que le reste au-delà de cela : sur un géant, son pied couvrait un mètre de voie. */
const K_CLOCHE = 6

/**
 * De combien grossir une clochette posée à côté du rail `rang` : autant que la carte le demande, mais jamais au point
 * de mordre sur une autre voie. `points` : toute la voie, en millimètres ;
 * `trait` : la largeur dessinée du bois, plus gros que nature sur la carte d'un géant.
 */
export function grossirCloche(m: { x: number; y: number; cap: number }, rang: number, points: readonly Point[], n: number, largeur: number, k: number, trait = largeur): number {
  const cap = (m.cap * Math.PI) / 180
  const voisins = new Set([rang, (rang + 1) % n, (rang + n - 1) % n])
  // Les autres rails du côté de la clochette (la droite du train), dans le repère de sa pièce.
  const autres = points.flatMap((p) => {
    if (voisins.has(p.element % n)) return []
    const [dx, dy] = [p.x - m.x, p.y - m.y]
    const y = dx * Math.sin(cap) - dy * Math.cos(cap)
    return y > 0 ? [{ x: Math.abs(dx * Math.cos(cap) + dy * Math.sin(cap)), y }] : []
  })
  const libre = (k: number) => {
    const r = rayonCloche(largeur, k)
    // Le pied, le bois de la voie d'à côté, et un filet de tapis entre les deux.
    const air = trait / 2 + 4
    return autres.every((p) => p.x > 1.3 * r + air || p.y > trait / 2 + 2.5 * r + air)
  }
  let la = Math.min(k, K_CLOCHE)
  while (la > 1 && !libre(la)) la = Math.max(1, la - 0.05)
  return la
}

/**
 * Ce qui passe sous le rail d'une pièce particulière : la route du passage à niveau,
 * la branche de l'aiguillage. Repère : x dans le sens de la marche, y vers la droite du train.
 */
function Dessous({ habit, longueur, largeur, k, couleur, bord, rayon }: Habille & { couleur: string; bord: string; rayon: number }) {
  if (habit === 'passage') {
    // La route garde sa taille, déjà large : seuls ses traits s'épaississent sur une carte. Le rail la recouvre.
    const bout = longueur / 2 + DEPASSEMENT_ROUTE
    const large = longueur - 8
    return (
      <>
        {/* Cerné sur ses deux bords seulement : aux bouts, la rue continue. */}
        <rect x={-large / 2} y={-bout} width={large} height={2 * bout} fill={HABITS.passage.fond} stroke={HABITS.passage.lisere} strokeWidth={largeur * 0.13 * k} strokeDasharray={`0 ${large} ${2 * bout} ${large} ${2 * bout} 0`} />
        <path data-ligne-blanche d={`M0 ${-bout}V${bout}`} stroke="#fff" strokeWidth={largeur * 0.12 * Math.min(k, 2.5)} strokeDasharray="14 9" />
      </>
    )
  }
  if (habit === 'aiguillage-gauche' || habit === 'aiguillage-droit') {
    const b = brancheAiguillage(longueur, rayon, largeur, habit === 'aiguillage-gauche' ? -1 : 1)
    return (
      <>
        <path d={b.bord} stroke={bord} strokeWidth={largeur + 5} />
        <path d={b.bois} stroke={couleur} strokeWidth={largeur} />
        {b.rainures.map((d) => (
          <path key={d} d={d} stroke={bord} strokeOpacity={0.55} strokeWidth={largeur * 0.12} />
        ))}
      </>
    )
  }
  if (habit === 'plaque') {
    // L'octogone de la plaque, à huit côtés : le rail du milieu est peint par-dessus.
    const r = longueur / 2 / Math.cos(Math.PI / 8)
    const coins = Array.from({ length: 8 }, (_, i) => {
      const a = ((2 * i + 1) * Math.PI) / 8
      return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`
    })
    return (
      <>
        <polygon points={coins.join(' ')} fill={HABITS.plaque.fond} stroke={HABITS.plaque.lisere} strokeWidth={largeur * 0.13 * k} />
        {/* Le rond qui tourne, plus clair : sur le tapis vert, l'octogone seul se perdrait. */}
        <circle r={longueur * 0.42} fill="#9fd8b4" />
      </>
    )
  }
  if (habit === 'clochette') {
    // Le pied de la clochette, dans le bois du rail et d'un seul tenant avec lui : sans ce pied, la
    // cloche posée à côté de la voie se lisait comme un repère sur la carte.
    const r = rayonCloche(largeur, k)
    return <rect data-pied x={-1.3 * r} y={0} width={2.6 * r} height={largeur / 2 + 2.5 * r} rx={r * 0.35} fill={couleur} stroke={bord} strokeWidth={5} />
  }
  return null
}

/** Le trapèze d'un Y, étroit d'un côté : le Y à deux boutons s'ouvre, l'autre se referme. */
function trapeze(habit: Habit | undefined, longueur: number, largeur: number): string {
  const x = longueur / 2
  const [debut, fin] = habit === 'y-deux' ? [largeur / 2, largeur] : [largeur, largeur / 2]
  return `M${-x} ${-debut}L${x} ${-fin}V${fin}L${-x} ${debut}Z`
}

/** Ce qui se voit par-dessus : la barrière, la clochette, les arcs d'un pont. Chacun est cerné d'un trait sombre. */
function Dessus({ habit, longueur, largeur, k, cap = 0, croise }: Habille & { cap?: number; croise?: boolean }) {
  const cote = largeur / 2
  if (habit === 'y-un' || habit === 'y-deux') {
    // Le trapèze de bois, étroit d'un côté, et ses deux rainures : le Y à deux boutons s'ouvre, l'autre se referme.
    const x = longueur / 2
    const [debut, fin] = habit === 'y-deux' ? [cote, largeur] : [largeur, cote]
    const voie = (y: number) => Math.max(0, y - cote)
    return (
      <g data-y-pose={habit}>
        <path d={trapeze(habit, longueur, largeur)} fill={BOIS} stroke={BORD_BOIS} strokeWidth={largeur * 0.1 * Math.min(k, 2)} />
        {/* Dans un croisement, les roues passent d'une voie à l'autre : deux rainures par voie, qui se coupent. */}
        {[-1, 1].flatMap((s) =>
          (croise ? [-0.25, 0.25] : [0]).map((r) => (
            <path key={`${s}${r}`} data-rainure d={`M${-x} ${s * voie(debut) + r * largeur}L${x} ${s * voie(fin) + r * largeur}`} stroke={BORD_BOIS} strokeWidth={largeur * (croise ? 0.12 : 0.18 * Math.min(k, 2))} />
          )),
        )}
      </g>
    )
  }
  if (habit === 'passage') {
    // Une demi-barrière de chaque côté de la voie, en symétrie autour du milieu : son poteau est hors de la
    // chaussée, à droite de qui arrive par la route, et elle ferme sa moitié jusqu'à la ligne blanche.
    // Grossies sur une carte, mais deux fois au plus.
    const ka = Math.min(k, 2)
    const r = largeur * 0.24 * ka
    const trait = largeur * 0.1 * ka
    const x = (longueur - 8) / 2 + r + trait / 2
    return (
      <>
        {[-1, 1].map((s) => {
          const y = s * (cote + longueur * 0.16)
          const d = `M${s * x} ${y}H0`
          return (
            <g key={s} data-barriere>
              <path d={d} stroke="#d63a2f" strokeWidth={largeur * 0.3 * ka} />
              <path d={d} stroke="#fff" strokeWidth={largeur * 0.3 * ka} strokeDasharray={`${longueur / 8} ${longueur / 8}`} strokeDashoffset={-longueur / 8} />
              <circle cx={s * x} cy={y} r={r} fill="#fff" stroke={ENCRE} strokeWidth={trait} />
            </g>
          )
        })}
      </>
    )
  }
  if (habit === 'clochette') {
    // La même cloche que dans « Mes rails », toujours debout quel que soit le sens de la voie.
    const r = rayonCloche(largeur, k)
    const { fond, lisere } = HABITS.clochette
    return (
      <g transform={`translate(0 ${cote + 1.35 * r}) rotate(${cap.toFixed(1)})`}>
        <path d={`M0 ${-1.05 * r}V${-1.3 * r}`} stroke={lisere} strokeWidth={r * 0.4} strokeLinecap="round" />
        <path data-cloche d={`M${-r} ${0.45 * r}V${0.2 * r}C${-r} ${-1.5 * r} ${r} ${-1.5 * r} ${r} ${0.2 * r}V${0.45 * r}Z`} fill={fond} stroke={lisere} strokeWidth={r * 0.24} strokeLinejoin="round" />
        <circle cy={0.78 * r} r={r * 0.3} fill={lisere} />
      </g>
    )
  }
  if (habit === 'pont-arcs' || habit === 'grand-pont') {
    const nombre = habit === 'pont-arcs' ? 2 : 3
    const teinte = HABITS[habit]
    // Sur une carte, les arcs grandissent en entier, longueur comprise : épaissis seuls, ils feraient une tache.
    const ka = Math.min(k, 2.7)
    const trait = largeur * 0.3 * ka
    return (
      <>
        {[-1, 1].flatMap((s) => {
          const d = festons((longueur - 8) * ka, nombre, s, cote + trait / 2)
          return [
            <path key={`l${s}`} d={d} stroke={teinte.lisere} strokeWidth={trait + largeur * 0.2 * ka} strokeLinecap="round" strokeLinejoin="round" />,
            <path key={`c${s}`} d={d} stroke={teinte.fond} strokeWidth={trait} strokeLinecap="round" strokeLinejoin="round" />,
          ]
        })}
      </>
    )
  }
  return null
}

/** Demi-côté du cadre minimal de l'atelier, en millimètres. */
const CADRE_ATELIER = 330
/** Taille minimale du drapeau de départ, en part du plus grand côté du plan : une douzaine de pixels sur un téléphone. */
const PART_MARQUE = 0.05
/** Rayon minimal du rond « ici », en part du plus grand côté du plan. */
const PART_ICI = 0.04
/** Rayon minimal du rond d'une pile, en part du dessin : son chiffre reste lisible sur un téléphone (issue 1061). */
const PART_PILE = 0.022

/** Plan vu de dessus : rails colorés par hauteur, ombre portée sous les ponts. */
export function Plan2D(props: Props) {
  // Le train a son propre rythme d'images : il vit dans un composant à part, pour que les rails ne soient pas redessinés avec lui.
  return props.train ? <PlanAvecTrain {...props} train={props.train} /> : <Dessin {...props} />
}

function PlanAvecTrain(props: Props & { train: NonNullable<Props['train']> }) {
  const largeur = largeurDessinee(props.circuit, props.cat, props.largeur, props.vignette)
  const couches = useTrainPlan(props.circuit, props.cat, largeur, props.train.roule, props.train.gabarit, props.train.depuis)
  return <Dessin {...props} couches={couches} />
}

/** Sur une vignette, la voie ne descend jamais sous un soixante-dixième du dessin. */
function largeurDessinee(circuit: Circuit, cat: Catalogue, largeurVoie: number, vignette?: boolean): number {
  if (!vignette) return largeurVoie
  const e = emprise(circuit, cat, largeurVoie)
  return Math.max(largeurVoie, Math.max(e.largeur, e.profondeur) / 70)
}

/** En deçà, en millimètres, la flèche du sens de marche recouvrirait la pièce à poser. */
const PIECE_COURTE = 100
/** Au-delà, en millimètres, les rails sont trop petits pour le doigt : la retouche regarde de près. */
const GRAND_CIRCUIT = 1800
const RAYON_RETOUCHE = 650

/** Le dessin, tourné comme le circuit l'est dans la pièce. */
function Dessin({ circuit, cat, largeur: largeurVoie, titre, etape, dePres, absentes, surAppui, sansAppuis, aReprendre, vignette, atelier, tunnel, caisse: autreCaisse, couches, decors, origine = circuit, pose, tire }: Props & { couches?: CouchesDuTrain }) {
  const sienne = useCaisseDesAppuis(cat)
  const caisse = autreCaisse ?? sienne
  const dessin = useMemo(() => composer({ circuit, cat, largeur: largeurVoie, tunnel, caisse, decors, origine }), [circuit, cat, largeurVoie, tunnel, caisse, decors, origine])
  const absent = (p: { x: number; y: number; rang: number }) => sansAppuis?.includes(p.rang) || (atelier?.sansTunnel === true && atelier.ici?.x === p.x && atelier.ici.y === p.y)
  /** L'appui à mettre en place maintenant. */
  const aPoser = (p: { rang: number }) => surAppui === true && etape !== undefined && p.rang === etape + 1
  /** Dans le guide, un appui reste pâle tant qu'on n'en est pas à la pièce qui va s'y poser. */
  const present = (p: { rang: number }) => (etape !== undefined && p.rang > etape + 1 ? 0.25 : 1)

  const sens = useSens(circuit, cat, largeurVoie, Boolean(pose || atelier), origine)
  const cadreSens = useMemo(() => (sens === 0 ? null : cadreTourne(circuit, cat, largeurVoie, sens)), [circuit, cat, largeurVoie, sens])
  /** Un point du dessin (y vers le bas), là où le plan tourné le montre. */
  const vu = (x: number, y: number) => poser({ x, y: -y }, { x: 0, y: 0, rotation: sens })

  const { e, pieces, piliers, portent, poses, abris, passages, figures } = dessin
  const longueurTunnel = cat.get('tunnel')?.longueur ?? 100
  // Sur une vignette, la voie ne descend jamais sous un soixante-dixième du dessin.
  const largeur = vignette ? Math.max(largeurVoie, Math.max(e.largeur, e.profondeur) / 70) : largeurVoie
  // La route d'un passage à niveau, une branche d'aiguillage ou un tunnel dépassent du rail : le cadre leur fait de la place.
  // Sur une carte, ce qui dépasse du rail (clochette, arcs, barrières) ne devient jamais un point : il grossit avec le circuit.
  const k = vignette ? Math.max(1, largeur / largeurVoie, Math.max(e.largeur, e.profondeur) / PART_HABIT) : 1
  const rayonBranche = cat.get('courbe-grande')?.rayon ?? 182
  const habillee = !pose && (abris.length > 0 || passages.length > 0 || pieces.some(({ el }) => cat.get(el.piece)?.habit)) ? Math.max(84, 30 + 36 * k) : 36
  const cloches = new Map<number, number>()
  if (k > 1) {
    const points = echantillonner(circuit, cat, 20)
    for (const { el, depart, rang } of pieces) if (cat.get(el.piece)?.habit === 'clochette') cloches.set(rang, grossirCloche(milieuDe(depart, el, cat), rang, points, circuit.elements.length, largeurVoie, k, largeur))
  }
  const kDe = (habit: Habit, rang: number) => (habit === 'clochette' ? (cloches.get(rang) ?? k) * (largeurVoie / largeur) : k)
  // La clochette et son pied dépassent plus loin que le reste sur une grande carte : le cadre ne les coupe pas.
  const sonne = pieces.some(({ el }) => cat.get(el.piece)?.habit === 'clochette')
  const marge = sonne ? Math.max(habillee, 2.5 * rayonCloche(largeurVoie, Math.max(...cloches.values(), 1)) + largeur / 2 + 8) : habillee
  // « Décorer » : de la place autour de la voie pour poser. Sinon, le cadre s'ouvre juste assez pour ce qui est posé.
  const autour = pose ? BORD_POSE : 0
  const taille = Math.max(FIGURE_MIN, PART_FIGURE * (Math.max(e.largeur, e.profondeur) + 2 * autour))
  const boite = figures.reduce(
    (b, f) => ({ minX: Math.min(b.minX, f.x - taille / 2), maxX: Math.max(b.maxX, f.x + taille / 2), minY: Math.min(b.minY, f.y - taille / 2), maxY: Math.max(b.maxY, f.y + taille / 2) }),
    { minX: e.minX - autour, maxX: e.maxX + autour, minY: e.minY - autour, maxY: e.maxY + autour },
  )
  // Le train au sol se glisse après la dernière pièce posée au sol : les rampes et les ponts passent par-dessus lui.
  const dernierAuSol = pieces.reduce((dernier, p, i) => (p.ordre === 0 ? i : dernier), -1)
  const choisi = atelier?.choisi
  const marque = etape ?? (choisi && choisi.rang >= 0 ? choisi.rang : undefined)
  const courante = marque !== undefined ? circuit.elements[marque] : undefined
  const depart = marque !== undefined ? poses[marque] : undefined
  const milieu = courante && depart ? avancerPartiel(depart, courante, cat, 0.5) : undefined
  const reprendre = aReprendre !== undefined ? circuit.elements[aReprendre] : undefined
  const aRendre = reprendre && avancerPartiel(poses[aReprendre!]!, reprendre, cat, 0.5)
  // Dans l'atelier vide, la flèche part du départ : elle dit dans quel sens ira la première pièce.
  // Le cadre minimal de l'atelier est centré sur le circuit, comme sur la fiche : la boucle reste au milieu du tapis.
  const mx = (e.minX + e.maxX) / 2
  const my = (e.minY + e.maxY) / 2
  const demiX = Math.max((e.maxX - e.minX) / 2, CADRE_ATELIER)
  const demiY = Math.max((e.maxY - e.minY) / 2, CADRE_ATELIER)
  // Les décors qui suivent la boucle finie peuvent dépasser de ce cadre : il s'ouvre pour eux.
  const justeCadre = atelier
    ? { minX: Math.min(mx - demiX, boite.minX), maxX: Math.max(mx + demiX, boite.maxX), minY: Math.min(my - demiY, boite.minY), maxY: Math.max(my + demiY, boite.maxY) }
    : boite
  // Le drapeau et la flèche gardent une taille lisible : ils grossissent avec le cadre sur un grand circuit, et à vide.
  const vide = circuit.elements.length === 0 || choisi?.rang === -1
  // Retoucher un grand circuit : le plan s'approche du rail choisi, assez large pour toucher ses voisins.
  const loupe = choisi && Math.max(e.largeur, e.profondeur) > GRAND_CIRCUIT ? (milieu ?? ORIGINE) : undefined
  const montre = loupe ? 2 * RAYON_RETOUCHE : 2 * Math.max(demiX, demiY) + 2 * marge
  const grossi = atelier ? Math.max(vide ? 1.8 : 1, (PART_MARQUE * montre) / (largeur * 1.24)) : 1
  const bout = courante && depart ? avancerPartiel(depart, courante, cat, 1) : atelier && vide ? { ...ORIGINE, x: circuit.elements.length === 0 ? longueurElement({ piece: 'droite-longue' }, cat) + 24 * grossi : largeur * 1.6 * grossi } : atelier?.fleche ? tracer(circuit, cat).fin : undefined
  // Grossis, le drapeau et la flèche d'un grand circuit dépassent de la marge : le cadre s'ouvre pour eux (issue 165).
  const marques = atelier && !loupe && grossi > 1 ? [{ x: 0, y: 0, r: 30 * grossi }, ...(bout ? [{ x: bout.x, y: bout.y, r: 36 * grossi }] : [])] : []
  const cadre = marques.reduce(
    (c, m) => ({ minX: Math.min(c.minX, m.x - m.r + marge), maxX: Math.max(c.maxX, m.x + m.r - marge), minY: Math.min(c.minY, m.y - m.r + marge), maxY: Math.max(c.maxY, m.y + m.r - marge) }),
    justeCadre,
  )
  const RAYON_PROCHE = 420
  const proche = dePres && milieu ? { ...milieu, rayon: RAYON_PROCHE } : loupe && { ...loupe, rayon: RAYON_RETOUCHE }
  const centre = proche && vu(proche.x, -proche.y)
  const tournee =
    cadreSens &&
    figures.reduce((b, f) => {
      const p = vu(f.x, -f.y)
      return { minX: Math.min(b.minX, p.x - taille / 2), maxX: Math.max(b.maxX, p.x + taille / 2), haut: Math.min(b.haut, p.y - taille / 2), bas: Math.max(b.bas, p.y + taille / 2) }
    }, cadreSens)
  const vue =
    proche && centre
      ? `${centre.x - proche.rayon} ${centre.y - proche.rayon} ${2 * proche.rayon} ${2 * proche.rayon}`
      : tournee
      ? `${tournee.minX - marge} ${tournee.haut - marge} ${tournee.maxX - tournee.minX + 2 * marge} ${tournee.bas - tournee.haut + 2 * marge}`
      : `${cadre.minX - marge} ${-cadre.maxY - marge} ${cadre.maxX - cadre.minX + 2 * marge} ${cadre.maxY - cadre.minY + 2 * marge}`

  // Autour d'un tunnel absent, le cercle s'écarte : il entoure sa place sans la couvrir.
  // Sur un grand circuit, le rond garde une part du dessin : 24 pixels au moins sur un téléphone (issue 165).
  const rayonIci = Math.max(largeur * (atelier?.sansTunnel ? 2.3 : 1.5), montre * PART_ICI)

  // Une vignette est trop petite pour qu'on y lise un chiffre : son rond n'y grossit pas.
  const rayonPile = Math.max(largeur * 0.4, vignette ? 0 : montre * PART_PILE)

  // Le tunnel qui porte le pont se peint après le train du sol et avant les rampes : le petit train y entre,
  // puis passe par-dessus. Absent de la caisse, on n'en montre que la place : deux joues en pointillés.
  const porteurs = portent.map((p, i) => (
    <g key={`a${i}`} data-appui={absent(p) ? 'tunnel-absent' : 'tunnel'} transform={`translate(${p.x} ${-p.y}) rotate(${-p.axe})`} opacity={present(p)}>
      {absent(p) ? (
        <g fill="none" stroke={HABITS.tunnel.lisere} strokeWidth={5} strokeDasharray="14 10">
          <rect x={-55} y={-largeur / 2 - 28} width={110} height={22} rx={5} />
          <rect x={-55} y={largeur / 2 + 6} width={110} height={22} rx={5} />
        </g>
      ) : (
        <>
          {aPoser(p) && <rect data-halo-appui x={-longueurTunnel / 2 - 14} y={-largeur / 2 - 42} width={longueurTunnel + 28} height={largeur + 84} rx={14} fill="none" stroke="#fff" strokeWidth={16} />}
          <Tunnel longueur={longueurTunnel} largeur={largeur} />
        </>
      )}
    </g>
  ))

  const pilier = (p: (typeof piliers)[number], i: number) => (
    <Fragment key={`p${i}`}>
      {aPoser(p) && <circle data-halo-appui cx={p.x} cy={-p.y} r={p.etages > 1 ? rayonPile * 1.5 : largeur * 0.6} fill="#fff" stroke="#2a5fb0" strokeWidth={6} />}
      {absent(p) ? (
        <circle data-appui="pilier-absent" cx={p.x} cy={-p.y} r={largeur * 0.42} fill="none" stroke="#2a5fb0" strokeWidth={6} strokeDasharray="8 7" />
      ) : p.etages > 1 ? (
        // Une pile : le rond dit combien de piliers l'un sur l'autre.
        <g data-appui="pilier" data-pile={p.etages} transform={`translate(${p.x} ${-p.y})`} opacity={present(p)}>
          <circle r={rayonPile} fill="#2a5fb0" stroke="#fff" strokeWidth={3} />
          <text transform={`rotate(${-sens})`} y={rayonPile * 0.525} textAnchor="middle" fontSize={rayonPile * 1.5} fontWeight={700} fill="#fff">
            {p.etages}
          </text>
        </g>
      ) : (
        <circle data-appui="pilier" cx={p.x} cy={-p.y} r={largeur * (aPoser(p) ? 0.36 : 0.22)} fill="#2a5fb0" stroke="#fff" strokeWidth={3} opacity={present(p)} />
      )}
    </Fragment>
  )
  // Le train d'un étage passe sous les voies de ceux du dessus : il se glisse après la dernière pièce de son étage,
  // avec les piliers qui l'ont porté jusque-là, qui ne doivent pas le couvrir (issue 1062).
  const etagesDuTrain = couches?.etages.length ?? 0
  const apresEtage = (i: number) =>
    couches?.etages.map((train, k) => {
      const haut = 2 * (k + 1)
      // Les pièces sont rangées du sol vers le haut.
      if (pieces[i]!.ordre > haut || (pieces[i + 1]?.ordre ?? Infinity) <= haut) return null
      return (
        <Fragment key={`e${k}`}>
          {piliers.map((p, j) => (p.etages === k + 1 ? pilier(p, j) : null))}
          {train}
        </Fragment>
      )
    })

  const toucher = pose?.toucher ?? atelier?.toucher
  const dedans = (
    <>
      {piliers.map((p, i) => (
        absent(p) ? null : <circle key={`o${i}`} cx={p.x + 16} cy={-p.y + 16} r={largeur * 0.75} fill="#0d3b2a" opacity={0.3 * present(p)} />
      ))}
      {/* Les figures passent sous les rails : grossies pour se voir, elles ne doivent jamais cacher la voie. */}
      {figures.map((f, i) => (
        <g key={`f${i}`} data-decor={f.genre} transform={`translate(${f.x.toFixed(1)} ${(-f.y).toFixed(1)}) rotate(${-sens}) scale(${(taille / 100).toFixed(3)})`}>
          <ellipse cy={42} rx={40} ry={12} fill="#0d3b2a" opacity={0.3} />
          {/* La bête tournée penche la tête du même huitième de tour qu'en relief ; son ombre reste au sol. */}
          {f.tour ? (
            <g transform={`rotate(${-45 * f.tour})`}>
              <Figure genre={f.genre} />
            </g>
          ) : (
            <Figure genre={f.genre} />
          )}
        </g>
      ))}
      {pieces.map(({ el, depart, niveau, rang }, i) => {
        const n = NIVEAUX[niveau]
        const aVenir = etape !== undefined && (surAppui ? rang >= etape : rang > etape)
        const enCours = rang === etape && !surAppui
        const type = cat.get(el.piece)
        const repereDe = (m: { x: number; y: number; cap: number }) => `translate(${m.x.toFixed(1)} ${(-m.y).toFixed(1)}) rotate(${(-m.cap).toFixed(1)})`
        const milieuDuRail = type?.habit ? milieuDe(depart, el, cat) : undefined
        const repere = milieuDuRail && repereDe(milieuDuRail)
        const long = type?.longueur ?? 0
        // Les passages posés à la main sont à leur endroit, pas au milieu du rail : après un échange, il peut y
        // avoir un joint dessous. Leur route garde la taille de celle de la caisse.
        const poses = passages.filter((p) => p.rang === rang)
        const longPose = cat.get('passage-a-niveau')?.longueur ?? 100
        return (
          <Fragment key={i}>
          <g data-rail fill="none" opacity={tire && rang >= tire[0] && rang <= tire[1] ? 0.35 : aVenir ? 0.4 : 1} data-etat={etape === undefined ? undefined : aVenir ? 'a-venir' : enCours ? 'en-cours' : 'pose'}>
            {enCours && enBiais(el) && (
              <path data-halo-y transform={repere} d={trapeze(type?.habit, long, largeur)} fill="#fff" stroke="#fff" strokeWidth={26} strokeLinejoin="round" />
            )}
            {enCours && !enBiais(el) && <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#fff" strokeWidth={largeur + 22} strokeLinecap="round" />}
            {choisi && rang >= choisi.debut && rang <= choisi.rang && (
              <path data-choisi d={ligne(depart, el, cat, 0, 1, 0)} stroke="#fff" strokeWidth={largeur + 26} strokeLinecap="round" />
            )}
            {absentes?.includes(rang) && (
              <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#fff" strokeWidth={largeur + 26} strokeDasharray="18 14" data-etat="absente" />
            )}
            {niveau !== 'sol' && (
              <path d={ligne(depart, el, cat, 0, 1, 0)} stroke="#0d3b2a" strokeOpacity={0.3} strokeWidth={largeur + 4} transform="translate(14 14)" />
            )}
            {type?.habit && (
              <g transform={repere} data-dessous={type.habit}>
                <Dessous habit={type.habit} longueur={long} largeur={largeur} k={kDe(type.habit, rang)} couleur={n.couleur} bord={n.bord} rayon={rayonBranche} />
              </g>
            )}
            {poses.map((p, j) => (
              <g key={j} transform={repereDe(p)} data-dessous="passage">
                <Dessous habit="passage" longueur={longPose} largeur={largeur} k={k} couleur={n.couleur} bord={n.bord} rayon={rayonBranche} />
              </g>
            ))}
            {!enBiais(el) && (
              <>
                <path d={ligne(depart, el, cat, 0, 1, 0)} stroke={n.bord} strokeWidth={largeur + 5} />
                <path d={ligne(depart, el, cat, 0.015, 0.985, 0)} stroke={n.couleur} strokeWidth={largeur} />
                <path d={ligne(depart, el, cat, 0.015, 0.985, largeur * 0.25)} stroke={n.bord} strokeOpacity={0.55} strokeWidth={largeur * 0.12} />
                <path d={ligne(depart, el, cat, 0.015, 0.985, -largeur * 0.25)} stroke={n.bord} strokeOpacity={0.55} strokeWidth={largeur * 0.12} />
              </>
            )}
            {TRAITS[niveau]?.map((place) => (
              <path key={place} d={ligne(depart, el, cat, 0.06, 0.94, place * largeur)} stroke="#fff" strokeWidth={largeur * (niveau === 'haut' ? 0.16 : 0.11)} strokeDasharray="26 16" />
            ))}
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
                <Dessus habit={type.habit} longueur={long} largeur={largeur} k={kDe(type.habit, rang)} cap={milieuDuRail && milieuDuRail.cap - sens} croise={enBiais(el)} />
              </g>
            )}
            {poses.map((p, j) => (
              <g key={j} transform={repereDe(p)} data-habit="passage">
                <Dessus habit="passage" longueur={longPose} largeur={largeur} k={k} />
              </g>
            ))}
          </g>
          {i === dernierAuSol && couches?.bas}
          {i === dernierAuSol && porteurs}
          {apresEtage(i)}
          </Fragment>
        )
      })}
      {dernierAuSol < 0 && couches?.bas}
      {dernierAuSol < 0 && porteurs}
      {abris.map((abri, i) => (
        // Les tunnels de la caisse, posés par-dessus une droite : le même dessin que dans la liste des pièces.
        <g key={`t${i}`} data-habit="tunnel" transform={`translate(${abri.x.toFixed(1)} ${(-abri.y).toFixed(1)}) rotate(${(-abri.cap).toFixed(1)})`}>
          <Tunnel longueur={longueurTunnel} largeur={largeur} />
        </g>
      ))}
      {atelier && circuit.elements.length === 0 && (
        // Rien n'est posé : la première droite, en pointillé, invite au premier geste.
        <rect data-premiere x={0} y={-largeur / 2} width={longueurElement({ piece: 'droite-longue' }, cat)} height={largeur} rx={3} fill="#fff" fillOpacity={0.25} stroke="#fff" strokeWidth={4} strokeDasharray="12 8" />
      )}
      {atelier && (
        // Le départ : un rond blanc et son drapeau, là où la boucle doit revenir.
        <g data-depart transform={`scale(${grossi.toFixed(2)})`}>
          <circle r={largeur * 0.62} fill="#fff" stroke="#17251f" strokeWidth={6} />
          <path d="M-7 14V-15L13 -7L-7 1" fill="#d63a2f" stroke="#17251f" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
        </g>
      )}
      {bout && !surAppui && (
        // Le sens de marche du train sur la pièce à poser.
        <path
          d="M-30 -24L14 0L-30 24Z"
          fill="#17251f"
          stroke="#fff"
          strokeWidth={6}
          strokeLinejoin="round"
          transform={`translate(${bout.x} ${-bout.y}) rotate(${-bout.cap}) scale(${grossi.toFixed(2)}) translate(${courante && longueurElement(courante, cat) < PIECE_COURTE ? 33 : 0} 0)`}
          data-fleche
        />
      )}
      {aRendre && (
        // Le rail d'avant, à reprendre : entouré, comme l'appui qu'on met en place (issue 1057).
        <g data-a-reprendre fill="none">
          <circle cx={aRendre.x} cy={-aRendre.y} r={largeur * 1.1} stroke="#fff" strokeWidth={18} />
          <circle cx={aRendre.x} cy={-aRendre.y} r={largeur * 1.1} stroke={ENCRE} strokeWidth={8} strokeDasharray="20 12" />
        </g>
      )}
      {atelier?.ici && (
        <g data-chevauchement fill="none">
          <circle cx={atelier.ici.x} cy={-atelier.ici.y} r={rayonIci} stroke="#fff" strokeWidth={16} />
          <circle cx={atelier.ici.x} cy={-atelier.ici.y} r={rayonIci} stroke="#d63a2f" strokeWidth={9} strokeDasharray="20 12" />
        </g>
      )}
      {piliers.map((p, i) => (p.etages <= etagesDuTrain ? null : pilier(p, i)))}
      {pose?.places.map((p, i) => (
        // « Ici » : les droites qui peuvent porter le tunnel ou le passage qu'on tient.
        <g key={`ici${i}`} data-place fill="none" transform={`translate(${p.x} ${-p.y})`}>
          <circle className="ici" r={largeur * 1.6} stroke={ENCRE} strokeWidth={24} />
          <circle className="ici" r={largeur * 1.6} stroke="#fff" strokeWidth={15} fill="#ffe7a3" fillOpacity={0.6} />
        </g>
      ))}
      {/* Ce qu'on tient, avec « Déplacer » : un anneau jaune autour. */}
      {pose?.saisi && (
        <g data-saisi fill="none" transform={`translate(${pose.saisi.x} ${-pose.saisi.y})`}>
          <circle r={taille * 0.56} stroke={ENCRE} strokeWidth={18} />
          <circle className="ici" r={taille * 0.56} stroke="#ffe7a3" strokeWidth={10} />
        </g>
      )}
      {couches?.haut}
    </>
  )
  return (
    <svg
      className="plan"
      viewBox={vue}
      role="img"
      aria-label={titre}
      data-sens={sens}
      data-pose={pose ? '' : undefined}
      data-toucher={atelier?.toucher ? '' : undefined}
      onClick={
        toucher &&
        ((ev) => {
          const repere = ev.currentTarget.getScreenCTM()
          if (!repere || ev.detail === 0) return
          const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(repere.inverse())
          toucher({ x: p.x, y: -p.y }, 1 / repere.a)
        })
      }
    >
      {sens === 0 ? dedans : <g transform={`rotate(${sens})`}>{dedans}</g>}
    </svg>
  )
}

/** `relief` : la légende d'une vue en relief. La feuille imprimée porte toujours le plan : elle garde celle du plan. */
export function Legende({ presents, pieces = [], relief = false }: { presents: Set<string>; pieces?: readonly Speciale[]; relief?: boolean }) {
  return (
    <ul className="legende" aria-label="Code couleur des hauteurs">
      {Object.entries(NIVEAUX)
        .filter(([k]) => presents.has(k))
        .map(([k, v]) => (
          <li key={k}>
            <span className="pastille" style={{ background: v.couleur, borderColor: v.bord }} />
            {(() => {
              // Avec d'autres étages, « tout en haut » ne serait plus vrai.
              const n = k === 'haut' && (presents.has('haut2') || presents.has('haut3')) ? PREMIER_ETAGE : v
              return relief && n.enRelief !== n.nom ? (
                <>
                  <span className="legende-relief">{n.enRelief}</span>
                  <span className="legende-papier">{typo(n.nom)}</span>
                </>
              ) : (
                typo(n.nom)
              )
            })()}
          </li>
        ))}
      {presents.has('appui-pilier') ? (
        <li>
          <span className="pastille ronde" style={{ background: '#2a5fb0', borderColor: '#fff' }} />
          Pilier
        </li>
      ) : null}
      {presents.has('appui-tunnel') ? (
        <li>
          <span className="pastille" style={{ background: HABITS.tunnel.fond, borderColor: HABITS.tunnel.lisere }} />
          Tunnel, sous le pont
        </li>
      ) : null}
      {pieces.map((p) => (
        <li key={p.id} className="piece-speciale">
          <Picto id={p.id} />
          {typo(p.nom)}
        </li>
      ))}
    </ul>
  )
}
