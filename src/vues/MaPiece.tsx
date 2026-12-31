import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import {
  ajouterMeuble, amenerMeuble, dimensionValide, GENRES_MEUBLE, lireCm, MEUBLE_MIN, MEUBLES_MAX, NOMS_MEUBLE, nomMeuble, PIECE_MAX, PIECE_MIN,
  rangMeuble, recouvreUnAutre, redimensionner, reglerMeuble, retirerMeuble, TAILLES_MEUBLE, tournerMeuble, type Meuble, type Piece,
} from '../domaine/piece'
import { useMagasin } from '../etat/magasin'
import { delaiDappui, MEME_ENDROIT, sansRepetition, useDeuxGestes, useSansDoubleAppui } from './appui'
import { Icone } from './Icone'
import { PictoMeuble } from './PictoMeuble'
import { direCollee, suivreBarre } from './barreCollee'
import { cadrage, cmEntier, DessinMeuble, PieceFantome, Recouvrements, Sol, taille } from './PlanPiece'
import '../styles/ma-piece-bas.css'
import { typo } from './typo'

function ecrire(mm: number): string {
  return String(Math.round(mm) / 10).replace('.', ',')
}

/**
 * Champ en centimètres. Il garde le texte tel qu'il est tapé : un chiffre isolé
 * (« 2 » avant « 200 ») n'est pas encore une mesure, il ne doit pas être effacé.
 * Seule une valeur entre `min` et `max` est retenue. Tant que le texte n'en est
 * pas une, la mesure revient à ce qu'elle était avant la saisie : le début d'un
 * nombre trop grand (« 4 » de « 41 ») n'est jamais pris pour la mesure voulue.
 */
function ChampCm({ nom, valeur, min, max, definir }: { nom: string; valeur: number; min: number; max: number; definir: (mm: number) => void }) {
  const id = useId()
  const [texte, setTexte] = useState(ecrire(valeur))
  const [suivie, setSuivie] = useState(valeur)
  const [actif, setActif] = useState(false)
  const avant = useRef(valeur)
  // La valeur a changé ailleurs (glissé sur le plan, flèches) : le champ la reprend, sauf pendant qu'on y tape.
  if (valeur !== suivie) {
    setSuivie(valeur)
    if (!actif && lireCm(texte) !== valeur) setTexte(ecrire(valeur))
  }
  const lu = lireCm(texte)
  const faux = lu === null || lu < min || lu > max
  return (
    <div className="champ-cm">
      <label htmlFor={id}>{nom}</label>
      <span className="saisie">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={texte}
          aria-invalid={faux || undefined}
          aria-describedby={faux ? `${id}-aide` : undefined}
          onFocus={() => {
            avant.current = valeur
            setActif(true)
          }}
          onBlur={() => setActif(false)}
          onChange={(e) => {
            setTexte(e.target.value)
            const v = lireCm(e.target.value)
            definir(v !== null && v >= min && v <= max ? v : avant.current)
          }}
        />
        cm
      </span>
      {faux && (
        <small id={`${id}-aide`} role="status">
          {typo(`${nom} : entre ${ecrire(min)} et ${ecrire(max)} cm. En attendant, ${ecrire(valeur)} cm.`)}
        </small>
      )}
    </div>
  )
}

/** À dire quand un meuble en recouvre un autre : le plan le hachure, la voix le dit. */
const direRecouvre = (p: Piece, id: string) => (recouvreUnAutre(p, id) ? ' Il recouvre un autre meuble : il faut le déplacer.' : '')

/** Le plus petit côté de la zone où un meuble s'attrape, en pixels (issues 184 et 291) ; un demi-pixel de plus, pour l'arrondi. */
const CIBLE = 48.5

/** Un doigt qui tremble n'a pas glissé : en deçà, un appui reste un appui. En pixels. */
const TREMBLE = { doigt: 12, souris: 3 }
/** Un doigt qui arrête la page lancée ne vise rien : juste après un défilement, un appui sur le sol ne compte pas. En millisecondes. */
const APRES_DEFILEMENT = 150

/** Où le meuble est arrivé. Au téléphone, la place exacte n'est que lue à voix haute (`en-toutes-lettres`) : on la voit sur le plan, et la phrase reste courte. */
const direDeplace = (p: Piece, m: Meuble) => (
  <>
    {typo(`Déplacé : ${nomMeuble(p, m)}`)}
    <span className="en-toutes-lettres">{typo(`, à ${cmEntier(m.x)} cm du mur de gauche et ${cmEntier(m.y)} cm du mur du haut`)}</span>
    {typo(`.${direRecouvre(p, m.id)}`)}
  </>
)

const TOUCHER_DABORD = 'Touche d’abord le meuble à déplacer.'
/** « Canapé choisi. », « Table choisie. » : et ce qu'il reste à faire. */
function direChoisi(p: Piece, m: Meuble, deja = false): string {
  const [e, il] = m.genre === 'table' ? ['e', 'elle'] : ['', 'il']
  return deja ? `${nomMeuble(p, m)} est déjà choisi${e}. Touche le sol, là où ${il} va.` : `${nomMeuble(p, m)} choisi${e}. Touche l’endroit où ${il} va.`
}

/** Le plan à l'échelle : un meuble choisi va là où l'on touche ; on y fait aussi glisser les meubles, au doigt ou à la souris, ou avec les flèches. */
function PlanMeubles({ piece, choisi, choisir, definir, amener }: { piece: Piece; choisi: string | null; choisir: (id: string, dit?: string) => void; definir: (p: Piece, dit?: ReactNode) => void; amener: (ou: { x: number; y: number }) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const glisse = useRef<{ id: string; dx: number; dy: number; depart: Piece; pose: { x: number; y: number } | null; dit?: string } | null>(null)
  // Un appui sur le sol : où le doigt s'est posé, et le dernier appui sur le plan, pour ne pas compter deux fois le même geste.
  const vise = useRef<{ doigt: number; x: number; y: number } | null>(null)
  const dernier = useRef({ x: 0, y: 0, instant: -Infinity })
  const defile = useRef(-Infinity)
  const [pxParMm, setPxParMm] = useState(0.1)
  const { largeur: W, profondeur: H } = piece
  const marge = Math.max(W, H) / 60

  useEffect(() => {
    const el = svg.current
    if (!el) return
    const mesurer = () => {
      const m = el.getScreenCTM()
      if (m && m.a > 0) setPxParMm(m.a)
    }
    mesurer()
    const o = new ResizeObserver(mesurer)
    o.observe(el)
    return () => o.disconnect()
  }, [W, H])

  // Chrome ignore `touch-action` sur un élément intérieur d'un SVG : sans ceci, le doigt posé sur un
  // meuble ferait défiler la page et le glissé serait annulé. Ailleurs sur le plan, la page défile.
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const retenir = (e: TouchEvent) => {
      if (e.target instanceof Element && e.target.closest('.meuble')) e.preventDefault()
    }
    el.addEventListener('touchstart', retenir, { passive: false })
    return () => el.removeEventListener('touchstart', retenir)
  }, [])

  useEffect(() => {
    const noter = () => {
      defile.current = performance.now()
      vise.current = null
    }
    window.addEventListener('scroll', noter, { passive: true })
    return () => window.removeEventListener('scroll', noter)
  }, [])

  const tremble = (e: React.PointerEvent, d: { x: number; y: number }) => Math.hypot(e.clientX - d.x, e.clientY - d.y) <= (e.pointerType === 'touch' ? TREMBLE.doigt : TREMBLE.souris)
  /** Le second appui d'un double appui, presque au même endroit : il ne déplace rien. */
  const enDouble = (e: React.PointerEvent) => {
    const d = dernier.current
    return e.timeStamp - d.instant < delaiDappui() && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= MEME_ENDROIT
  }
  const memeAppui = (e: React.PointerEvent) => {
    const double = enDouble(e)
    dernier.current = { x: e.clientX, y: e.clientY, instant: e.timeStamp }
    return double
  }

  const versPlan = (e: React.PointerEvent) => {
    const m = svg.current?.getScreenCTM()
    return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : null
  }
  /**
   * Le meuble qu'on touche. Les zones de deux petits voisins se recouvrent : c'est le dessin sous le doigt qui
   * compte (le meuble choisi d'abord, sinon celui du dessus), et à défaut le plus proche.
   */
  const viser = (pt: { x: number; y: number }): Meuble | undefined => {
    const ecart = (m: Meuble) => Math.hypot(Math.max(m.x - pt.x, 0, pt.x - m.x - m.largeur), Math.max(m.y - pt.y, 0, pt.y - m.y - m.profondeur))
    return [...piece.meubles].reverse().sort((a, b) => ecart(a) - ecart(b) || Number(b.id === choisi) - Number(a.id === choisi))[0]
  }
  /** Le meuble lâché : s'il en recouvre un autre, on le dit (issue 187). Un simple appui l'a choisi : on dit quoi faire ensuite. */
  const lacher = (leve: boolean) => {
    const g = glisse.current
    glisse.current = null
    if (g?.pose && g.dit && leve) return choisir(g.id, g.dit)
    if (!g || g.depart === piece || !recouvreUnAutre(piece, g.id)) return
    const m = piece.meubles.find((x) => x.id === g.id)!
    definir(piece, `Déplacé : ${nomMeuble(piece, m)}.${direRecouvre(piece, m.id)}`)
  }
  const dessinDe = (id: string) => [...(svg.current?.querySelectorAll<SVGGElement>('.meuble') ?? [])].find((g) => g.dataset.meuble === id)
  const auCentimetre = (mm: number) => Math.round(mm / 10) * 10

  const numero = (m: Meuble) => {
    const n = rangMeuble(piece, m)
    return n ? { n, rayon: Math.min(11 / pxParMm, Math.min(m.largeur, m.profondeur) * 0.32) } : undefined
  }

  return (
    <svg ref={svg} className="plan-piece editable" style={cadrage(piece)} viewBox={`${-marge} ${-marge} ${W + 2 * marge} ${H + 2 * marge}`} role="group" aria-label={`Plan de la pièce, ${taille(W, H)}`}
      data-choisi={choisi !== null || undefined}
      // Le doigt se pose, se lève au même endroit : le meuble choisi y va. S'il a glissé, c'est la page qui défile.
      onPointerDown={(e) => {
        vise.current = null
        const surMeuble = e.target instanceof Element && e.target.closest('.meuble')
        if (!surMeuble && e.timeStamp - defile.current < APRES_DEFILEMENT) return
        if (memeAppui(e) || surMeuble || !e.isPrimary || e.button !== 0) return
        vise.current = { doigt: e.pointerId, x: e.clientX, y: e.clientY }
      }}
      onPointerMove={(e) => {
        if (vise.current && !tremble(e, vise.current)) vise.current = null
      }}
      onPointerUp={(e) => {
        const v = vise.current
        vise.current = null
        const pt = v?.doigt === e.pointerId ? versPlan(e) : null
        if (!pt) return
        amener(pt)
        if (choisi) dessinDe(choisi)?.focus({ preventScroll: true })
      }}
      onPointerCancel={() => (vise.current = null)}
      // Le meuble choisi garde le clavier : les flèches finissent de le placer.
      onMouseDown={(e) => choisi && e.preventDefault()}
    >
      <Sol piece={piece} grille />
      {piece.meubles.map((m) => {
        // Une cible d'au moins 48 px, même pour un petit meuble dans une grande pièce.
        const cible = CIBLE / pxParMm
        const l = Math.max(m.largeur, cible)
        const p = Math.max(m.profondeur, cible)
        return (
          <g
            key={m.id}
            className="meuble"
            role="button"
            tabIndex={0}
            aria-pressed={choisi === m.id}
            aria-label={`${nomMeuble(piece, m)}, ${taille(m.largeur, m.profondeur)}, à ${cmEntier(m.x)} cm du mur de gauche et ${cmEntier(m.y)} cm du mur du haut. Il se glisse, ou se déplace avec les flèches.`}
            data-meuble={m.id}
            data-x={m.x}
            data-y={m.y}
            onFocus={() => choisir(m.id)}
            onPointerDown={(e) => {
              const pt = versPlan(e)
              if (!pt) return
              e.currentTarget.setPointerCapture(e.pointerId)
              const v = viser(pt) ?? m
              glisse.current = { id: v.id, dx: pt.x - v.x, dy: pt.y - v.y, depart: piece, pose: { x: e.clientX, y: e.clientY }, dit: enDouble(e) ? undefined : direChoisi(piece, v, v.id === choisi) }
              choisir(v.id)
              dessinDe(v.id)?.focus({ preventScroll: true })
            }}
            // Le focus vient d'aller au meuble visé : le navigateur ne le donne pas à celui dont la zone passe au-dessus.
            onMouseDown={(e) => e.preventDefault()}
            onPointerMove={(e) => {
              const g = glisse.current
              const pt = versPlan(e)
              if (!g || !pt) return
              if (g.pose && tremble(e, g.pose)) return
              g.pose = null
              definir(reglerMeuble(piece, g.id, { x: auCentimetre(pt.x - g.dx), y: auCentimetre(pt.y - g.dy) }))
            }}
            onPointerUp={() => lacher(true)}
            onPointerCancel={() => lacher(false)}
            onKeyDown={(e) => {
              const pas = e.shiftKey ? 10 : 50
              const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key]
              if (!d) return
              e.preventDefault()
              // Au clavier, on dit où le meuble est arrivé : sans les yeux, c'est le seul retour.
              const suite = reglerMeuble(piece, m.id, { x: m.x + d[0]!, y: m.y + d[1]! })
              const n = suite.meubles.find((x) => x.id === m.id) ?? m
              const nom = nomMeuble(piece, m)
              definir(
                suite,
                n.x === m.x && n.y === m.y
                  ? `${nom} est contre le mur : il ne va pas plus loin.`
                  : direDeplace(suite, n),
              )
            }}
          >
            <rect x={m.x + m.largeur / 2 - l / 2} y={m.y + m.profondeur / 2 - p / 2} width={l} height={p} fill="transparent" />
            <DessinMeuble meuble={m} choisi={choisi === m.id} numero={numero(m)} />
            {/* Au clavier, un anneau blanc et bleu autour du meuble, en plus de son contour. */}
            {([['#ffffff', 9], ['#2a5fb0', 4]] as const).map(([couleur, trait]) => (
              <rect
                key={couleur}
                className="anneau"
                x={m.x - 7 / pxParMm}
                y={m.y - 7 / pxParMm}
                width={m.largeur + 14 / pxParMm}
                height={m.profondeur + 14 / pxParMm}
                rx={6 / pxParMm}
                fill="none"
                stroke={couleur}
                strokeWidth={trait}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        )
      })}
      <Recouvrements piece={piece} />
    </svg>
  )
}

function ReglageMeuble({ piece, meuble, definir }: { piece: Piece; meuble: Meuble; definir: (p: Piece) => void }) {
  const regler = (r: Parameters<typeof reglerMeuble>[2]) => definir(reglerMeuble(piece, meuble.id, r))
  return (
    <fieldset className="espace reglage-meuble">
      <legend>
        <PictoMeuble genre={meuble.genre} /> {typo(`Mesures : ${nomMeuble(piece, meuble)}`)}
      </legend>
      <ChampCm nom="Largeur du meuble" valeur={meuble.largeur} min={MEUBLE_MIN} max={piece.largeur} definir={(largeur) => regler({ largeur })} />
      <ChampCm nom="Longueur du meuble" valeur={meuble.profondeur} min={MEUBLE_MIN} max={piece.profondeur} definir={(profondeur) => regler({ profondeur })} />
      <ChampCm nom="Distance au mur de gauche" valeur={meuble.x} min={0} max={piece.largeur - meuble.largeur} definir={(x) => regler({ x })} />
      <ChampCm nom="Distance au mur du haut" valeur={meuble.y} min={0} max={piece.profondeur - meuble.profondeur} definir={(y) => regler({ y })} />
    </fieldset>
  )
}

type Cle = 'largeur' | 'profondeur'

/** Ce qui se rattrape : un meuble retiré, avec son rang dans la liste, ou la place d'un meuble avant un déplacement d'un toucher. */
type Geste = { fait: 'retrait'; meuble: Meuble; rang: number } | { fait: 'deplacement'; id: string; x: number; y: number }

/** Écran « Ma pièce » : ses dimensions, puis les meubles posés dessus. `circuit` : on vient de la fiche d'un circuit, on y retourne. */
export function MaPiece({ fermer, circuit = false }: { fermer: () => void; circuit?: boolean }) {
  const { piece, pieceAvant, definirPiece, remettrePiece, oublierPiece } = useMagasin()
  const oubli = useDeuxGestes()
  const [texte, setTexte] = useState({
    largeur: piece ? ecrire(piece.largeur) : '',
    profondeur: piece ? ecrire(piece.profondeur) : '',
  })
  const [choisi, setChoisi] = useState<string | null>(null)
  // Ce qui vient de se passer, dit à voix haute par un lecteur d'écran .
  const [annonce, setAnnonce] = useState<ReactNode>('')
  // Les retraits et les déplacements d'un toucher, le dernier en fin de pile : ils se rattrapent l'un après l'autre.
  const [gestes, setGestes] = useState<Geste[]>([])
  const dernier = gestes.at(-1)
  // Le dernier retrait fait ici : le clavier va au bouton qui le rattrape.
  const [retire, setRetire] = useState<Geste | null>(null)
  // Un geste qui ôte des boutons de l'écran en fait remonter d'autres sous le doigt : où il a eu lieu, et quand.
  const remue = useRef({ x: 0, y: 0, instant: -Infinity })
  const id = useId()
  const titre = useRef<HTMLHeadingElement>(null)
  const cadre = useRef<HTMLDivElement>(null)
  const mot = useRef<HTMLDivElement>(null)
  const rattrapage = useRef<HTMLButtonElement>(null)
  const groupe = useRef<HTMLDivElement>(null)
  const barre = useRef<HTMLDivElement>(null)
  // Le meuble qui vient d'arriver sur le plan (ajouté ou remis) : une fois peint, on le montre et le clavier s'y pose.
  const [arrive, setArrive] = useState<{ id: string } | null>(null)
  // Les meubles tels qu'on les a posés : une pièce rétrécie le temps d'une frappe ne les rabote pas pour de bon.
  const voulus = useRef<Meuble[]>(piece?.meubles ?? [])
  // La taille de la pièce au moment où l'on entre dans un champ : c'est elle qui reste tant que la saisie n'est pas une mesure.
  const avantSaisie = useRef<{ largeur: number; profondeur: number } | null>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [])
  // Après un retrait ou un effacement, le clavier arrive sur le bouton qui le rattrape.
  // `retire` change à chaque retrait : le focus est reporté au deuxième d'affilée comme au premier.
  // Pas pour une pièce effacée lors d'une autre visite : l'écran s'ouvre alors sur son titre (issue 280).
  const [effacee, setEffacee] = useState(false)
  const pieceARemettre = effacee && !piece && pieceAvant !== null
  useEffect(() => {
    if (retire) rattrapage.current?.focus()
  }, [retire])
  useEffect(() => {
    if (pieceARemettre) rattrapage.current?.focus()
  }, [pieceARemettre])
  // La barre du bas donne sa hauteur à la page : ce qui reçoit le focus s'arrête au-dessus d'elle.
  useEffect(() => suivreBarre(barre.current), [])
  // Son filet la détache de ce qui passe dessous : rien n'y passe, pas de filet.
  useEffect(() => direCollee(barre.current), [])
  // Le clavier se pose sur le meuble arrivé : les flèches le déplacent aussitôt, et le focus ne reste pas
  // sur un bouton sorti de l'écran. Puis on montre ses boutons, et le meuble lui-même, au-dessus de la barre du bas.
  useEffect(() => {
    if (!arrive) return
    const dessin = [...(cadre.current?.querySelectorAll<SVGGElement>('.meuble') ?? [])].find((g) => g.dataset.meuble === arrive.id)
    if (!dessin) return
    dessin.focus({ preventScroll: true })
    // Ce qui reste visible : du haut de l'écran à la barre du bas si elle est collée, sinon au menu.
    const collee = barre.current && getComputedStyle(barre.current).position === 'sticky'
    const menu = parseFloat(getComputedStyle(cadre.current ?? document.documentElement).getPropertyValue('--menu')) || 0
    const bas = (collee && barre.current ? barre.current.getBoundingClientRect().top : window.innerHeight - menu) - 4
    const cadrePlan = cadre.current?.getBoundingClientRect()
    const etabli = cadre.current?.parentElement?.getBoundingClientRect()
    if (!cadrePlan || !etabli) return
    // Au téléphone, le message a sa place au-dessus du plan, et y reste collé.
    const message = mot.current && cadrePlan.width > etabli.width - 1 ? mot.current.offsetHeight + (parseFloat(getComputedStyle(mot.current.parentElement!).rowGap) || 0) : 0
    const haut = message || 12
    // Le plan peut être collé en haut de l'écran, par-dessus les boutons : on raisonne sur sa place dans la page.
    const plan = { top: etabli.top + message, bottom: etabli.top + message + cadrePlan.height, height: cadrePlan.height }
    // Le bas de ce qu'on veut voir : les boutons du meuble (sous le plan au téléphone, à côté sur un écran large).
    // Un plan plus haut que l'écran (téléphone couché) n'y tiendra pas : ce sont les boutons qu'on montre, à côté de lui.
    const boutons = groupe.current?.getBoundingClientRect().bottom ?? plan.bottom
    const fond = plan.height > bas - haut ? boutons : Math.max(plan.bottom, boutons)
    // Les boutons du meuble au-dessus de la barre ; s'ils y sont déjà, on remonte pour montrer le plan entier.
    let pas = fond > bas ? fond - bas : plan.top < haut ? -Math.min(haut - plan.top, bas - fond) : 0
    // Sur un écran trop petit pour tout montrer, c'est le meuble arrivé qui reste à l'écran.
    const pose = dessin.getBoundingClientRect().top - cadrePlan.top + plan.top
    if (pose - pas < haut) pas = pose - haut
    if (Math.abs(pas) >= 1) window.scrollBy(0, pas)
  }, [arrive])

  /** Un geste sur les meubles : il devient ce qu'on veut. Ceux d'avant se rattrapent toujours, sauf si on lui confie une autre pile. */
  const meubler = (suite: Piece, dit: ReactNode = '', pile = gestes) => {
    voulus.current = suite.meubles
    definirPiece(suite)
    setAnnonce(dit)
    setGestes(pile)
  }
  /** Rattraper un geste : on repart des meubles tels qu'on les voulait, pas tels qu'une pièce rétrécie les a serrés. */
  const rattraper = (p: Piece, meubles: Meuble[], dit: string) => {
    meubler(redimensionner({ ...p, meubles }, p.largeur, p.profondeur), dit, gestes.slice(0, -1))
    voulus.current = meubles
  }
  const dessin = (id: string) => [...(cadre.current?.querySelectorAll<SVGGElement>('.meuble') ?? [])].find((g) => g.dataset.meuble === id)
  /** Un meuble choisi, sur le plan ou dans la liste. Choisi au clavier, il se lit déjà : seule une consigne périmée change. */
  const choisir = (id: string, dit?: string) => {
    const m = piece?.meubles.find((x) => x.id === id)
    if (!piece || !m) return
    setChoisi(id)
    if (dit || annonce === TOUCHER_DABORD) setAnnonce(dit ?? direChoisi(piece, m))
  }

  const changer = (cle: Cle, valeur: string) => {
    const suite = { ...texte, [cle]: valeur }
    setTexte(suite)
    const largeur = lireCm(suite.largeur)
    const profondeur = lireCm(suite.profondeur)
    const cible = dimensionValide(largeur) && dimensionValide(profondeur) ? { largeur, profondeur } : avantSaisie.current
    if (!cible) {
      // Avant la saisie il n'y avait pas de pièce : tant que les deux mesures n'y sont pas, il n'y en a pas.
      if (piece && piece.meubles.length === 0) definirPiece(null, false)
      return
    }
    definirPiece(redimensionner({ largeur: cible.largeur, profondeur: cible.profondeur, meubles: voulus.current }, cible.largeur, cible.profondeur))
  }
  const mesure = (cle: Cle) => lireCm(texte[cle])
  const fausse = (cle: Cle) => !dimensionValide(mesure(cle))
  const incomplet = fausse('largeur') || fausse('profondeur')
  // Le message nomme le champ à corriger, pas les deux quand un seul est faux.
  const aCorriger = !fausse('profondeur') ? 'Largeur' : !fausse('largeur') ? 'Longueur' : 'Largeur et longueur'
  const vide = texte.largeur.trim() === '' && texte.profondeur.trim() === ''
  const meuble = piece?.meubles.find((m) => m.id === choisi) ?? null
  // Un petit doigt tape deux fois : un seul meuble. Au clavier, une touche tenue n'en pose qu'un aussi.
  const sansDouble = useSansDoubleAppui()
  const plein = (piece?.meubles.length ?? 0) >= MEUBLES_MAX
  const decrire = (p: Piece, m: Meuble) => `${nomMeuble(p, m)}, ${taille(m.largeur, m.profondeur)}`

  const ajouter = (genre: Meuble['genre']) => {
    if (!piece) return
    const suite = ajouterMeuble(piece, genre)
    const m = suite.meubles[suite.meubles.length - 1]
    if (!m || suite === piece) return
    const voulu = TAILLES_MEUBLE[genre]
    const reduit = m.largeur < voulu.largeur || m.profondeur < voulu.profondeur
    meubler(
      suite,
      `Ajouté : ${decrire(suite, m)}.${reduit ? ' Réduit pour tenir dans la pièce.' : ''}${direRecouvre(suite, m.id)}`,
      // Un meuble de plus a pris la place de ceux qu'on a retirés : eux ne reviennent plus.
      gestes.filter((g) => g.fait === 'deplacement' && piece.meubles.some((x) => x.id === g.id)),
    )
    setChoisi(m.id)
    setArrive({ id: m.id })
  }
  /** Le sol touché : le meuble choisi y va. Sans meuble choisi, on dit par où commencer. */
  const amener = (ou: { x: number; y: number }) => {
    if (!piece || piece.meubles.length === 0) return
    if (!meuble) return dernier?.fait === 'retrait' ? undefined : setAnnonce(TOUCHER_DABORD)
    const suite = amenerMeuble(piece, meuble.id, ou)
    const n = suite.meubles.find((m) => m.id === meuble.id)!
    if (suite === piece) return setAnnonce(`${nomMeuble(piece, meuble)} est déjà là.`)
    const { x, y } = voulus.current.find((m) => m.id === meuble.id) ?? meuble
    meubler(suite, direDeplace(suite, n), [...gestes, { fait: 'deplacement', id: meuble.id, x, y }])
  }
  const noterRemue = (e: MouseEvent) => (remue.current = { x: e.clientX, y: e.clientY, instant: e.timeStamp })
  /** Le second appui d'un double appui, retombé sur un bouton venu prendre la place du premier : il ne fait rien. */
  const ignorerRemue = (e: MouseEvent) => {
    const r = remue.current
    if (e.detail > 0 && e.timeStamp - r.instant < delaiDappui() && Math.hypot(e.clientX - r.x, e.clientY - r.y) <= MEME_ENDROIT) e.stopPropagation()
    else remue.current.instant = -Infinity
  }
  const defaireDeplacement = (e: MouseEvent, g: Geste & { fait: 'deplacement' }) => {
    const m = piece?.meubles.find((x) => x.id === g.id)
    if (!piece || !m) return
    noterRemue(e)
    rattraper(piece, voulus.current.map((x) => (x.id === g.id ? { ...x, x: g.x, y: g.y } : x)), `${nomMeuble(piece, m)} est revenu${m.genre === 'table' ? 'e' : ''} à sa place d’avant.`)
    setChoisi(m.id)
    // Le dernier geste rattrapé, le bouton s'en va : le clavier retourne au meuble.
    if (gestes.length === 1) dessin(m.id)?.focus({ preventScroll: true })
  }
  const tourner = (m: Meuble) => {
    if (!piece) return
    const suite = tournerMeuble(piece, m.id)
    if (!suite) return setAnnonce(`Pas la place de tourner : ${decrire(piece, m)}. Rien n’a changé.`)
    meubler(suite, `Tourné : ${decrire(suite, suite.meubles.find((x) => x.id === m.id)!)}.`)
  }
  const retirer = (m: Meuble) => {
    if (!piece) return
    const rang = piece.meubles.findIndex((x) => x.id === m.id)
    const geste: Geste = { fait: 'retrait', meuble: voulus.current.find((x) => x.id === m.id) ?? m, rang }
    meubler(retirerMeuble(piece, m.id), `Retiré : ${nomMeuble(piece, m)}.`, [...gestes, geste])
    setRetire(geste)
    setChoisi(null)
  }
  const remettreMeuble = (e: MouseEvent, { meuble: remis, rang }: Geste & { fait: 'retrait' }) => {
    if (!piece) return
    // Le bouton devient « Défaire le déplacement » : un double appui ne le défait pas aussi.
    if (gestes.at(-2)?.fait === 'deplacement') noterRemue(e)
    const reste = gestes.slice(0, -1).filter((g) => g.fait === 'retrait').length
    const encore = reste === 0 ? '' : reste === 1 ? ' Encore un meuble retiré à remettre.' : ` Encore ${reste}\u00a0meubles retirés à remettre.`
    rattraper(piece, [...voulus.current.slice(0, rang), remis, ...voulus.current.slice(rang)], `Le meuble est remis.${encore}`)
    // Le meuble remis est choisi, et le clavier s'y pose : on reprend là où l'on était, pas en haut de l'écran.
    setChoisi(remis.id)
    setArrive({ id: remis.id })
  }

  return (
    <section className="page ma-piece" onClickCapture={ignorerRemue}>
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        {circuit ? 'Retour au circuit' : 'Retour aux idées'}
      </button>
      <h1 ref={titre} tabIndex={-1}>
        Ma pièce
      </h1>
      <p className="chapo">{typo('La taille de la pièce, puis les meubles : les circuits tiendront entre eux.')}</p>

      <fieldset className="espace taille-piece">
        <legend>Taille de la pièce</legend>
        {(['largeur', 'profondeur'] as const).map((cle) => {
          const signale = fausse(cle) && (texte[cle].trim() !== '' || piece !== null)
          return (
            <div key={cle} className="mesure">
              <label htmlFor={`${id}-${cle}`}>{cle === 'largeur' ? 'Largeur' : 'Longueur'}</label>
              <span className="saisie">
                <input
                  id={`${id}-${cle}`}
                  type="text"
                  inputMode="decimal"
                  value={texte[cle]}
                  aria-invalid={signale || undefined}
                  aria-describedby={signale ? `${id}-aide` : undefined}
                  onFocus={() => (avantSaisie.current = piece ? { largeur: piece.largeur, profondeur: piece.profondeur } : null)}
                  onChange={(e) => changer(cle, e.target.value)}
                />
                cm
              </span>
            </div>
          )
        })}
        {incomplet && !(vide && !piece) && (
          <p className="note" role="status" id={`${id}-aide`}>
            {typo(`${aCorriger} : entre ${PIECE_MIN / 10} et ${PIECE_MAX / 10} cm.`)}{' '}
            {piece ? `En attendant, la pièce reste à ${taille(piece.largeur, piece.profondeur)}.` : 'En attendant, tous les circuits sont proposés.'}
          </p>
        )}
      </fieldset>

      {!piece && <PieceFantome />}

      {piece && (
        <>
          <p className="note">{typo('Un carreau fait 50 cm.')} Un meuble se glisse aussi, avec le doigt ou avec les flèches du clavier.</p>
          {/* Le message, le plan, et ce qu'on fait du meuble choisi : l'un sous l'autre au téléphone, à côté du plan sur un écran large. */}
          <div className="etabli">
            {/* Au téléphone, une place toujours gardée au-dessus du plan : un message qui arrive ne fait rien bouger sous le doigt. */}
            <div className="suivi" ref={mot}>
              <div className="mot">
                <p role="status">{typeof annonce === 'string' ? typo(annonce) : annonce}</p>
                {!annonce && !dernier && !meuble && <p className="note">{typo('Pour déplacer un meuble : touche-le, puis touche l’endroit où il va.')}</p>}
                {/* Un seul bouton, qui change de nom selon le dernier geste. */}
                {dernier && (
                  <button type="button" className="bouton" ref={rattrapage} onKeyDown={sansRepetition} onClick={(e) => (dernier.fait === 'retrait' ? remettreMeuble(e, dernier) : sansDouble(e, () => defaireDeplacement(e, dernier)))}>
                    <span>
                      {dernier.fait === 'retrait' ? 'Remettre' : 'Défaire'}
                      <span className="en-toutes-lettres">{dernier.fait === 'retrait' ? ' le meuble' : ' le déplacement'}</span>
                    </span>
                  </button>
                )}
              </div>
            </div>
            <div className="cadre-piece" ref={cadre}>
              <PlanMeubles piece={piece} choisi={choisi} choisir={choisir} definir={(p, dit) => meubler(p, dit)} amener={amener} />
            </div>
            <div className="a-cote">
              {meuble && (
                <div className="meuble-choisi" ref={groupe} role="group" aria-label={`Meuble choisi : ${decrire(piece, meuble)}`}>
                  <p>
                    <PictoMeuble genre={meuble.genre} />
                    <strong>{decrire(piece, meuble)}</strong>
                  </p>
                  <button type="button" className="bouton" onClick={() => tourner(meuble)}>
                    Tourner
                  </button>
                  <button type="button" className="bouton" onClick={(e) => {
                      noterRemue(e)
                      retirer(meuble)
                    }}>
                    Retirer ce meuble
                  </button>
                </div>
              )}
              {/* Tout près du plan : on tape une mesure en regardant le meuble bouger. */}
              {meuble && <ReglageMeuble key={meuble.id} piece={piece} meuble={meuble} definir={(p) => meubler(p)} />}
            </div>
          </div>

          <h2 id={`${id}-ajout`}>Ajouter un meuble</h2>
          <div className="ajout-meuble" role="group" aria-labelledby={`${id}-ajout`}>
            {GENRES_MEUBLE.map((g) => (
              <button key={g} type="button" className="bouton" disabled={plein} aria-label={`Ajouter : ${NOMS_MEUBLE[g]}`} onKeyDown={sansRepetition} onClick={(e) => sansDouble(e, () => ajouter(g))}>
                <PictoMeuble genre={g} />
                {NOMS_MEUBLE[g]}
              </button>
            ))}
          </div>
          {plein && <p className="note" role="status">{typo(`${MEUBLES_MAX}\u00a0meubles au plus : en retirer un fait de la place.`)}</p>}

          {piece.meubles.length > 0 && <h2 id={`${id}-poses`}>Meubles posés</h2>}
          {piece.meubles.length > 0 && (
            <ul className="meubles" aria-labelledby={`${id}-poses`}>
              {piece.meubles.map((m) => (
                <li key={m.id}>
                  <button type="button" className="bouton" aria-pressed={choisi === m.id} onClick={() => choisir(m.id, direChoisi(piece, m))}>
                    <PictoMeuble genre={m.genre} />
                    {decrire(piece, m)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {!piece && pieceAvant && (
        <div className="suivi">
          <p role="status">La pièce est effacée.</p>
          <button
            type="button"
            className="bouton"
            ref={rattrapage}
            onClick={() => {
              voulus.current = pieceAvant.meubles
              setTexte({ largeur: ecrire(pieceAvant.largeur), profondeur: ecrire(pieceAvant.profondeur) })
              remettrePiece()
              // Le titre reçoit le focus et revient à l'écran : on repart du haut de la pièce retrouvée.
              titre.current?.focus()
            }}
          >
            Remettre la pièce
          </button>
          {/* Effacée, la pièce reste sur l'appareil pour être remise : de quoi la faire partir vraiment (issue 286). */}
          <button
            type="button"
            className="bouton discret"
            {...oubli.props}
            onClick={(e) =>
              oubli.appuyer(e, () => {
                oublierPiece()
                // Le bouton s'en va avec la pièce : le clavier reprend au titre.
                titre.current?.focus()
              })
            }
          >
            {oubli.arme ? 'Oui, l’oublier pour de bon' : 'L’oublier pour de bon'}
          </button>
        </div>
      )}

      <div className="actions barre-bas" ref={barre}>
        <button type="button" className={piece ? 'bouton principal' : 'bouton'} onClick={fermer}>
          {circuit ? 'Revoir le circuit' : 'Voir les circuits'}
        </button>
      </div>
      {piece && (
        <div className="actions a-part">
          <button
            type="button"
            className="bouton discret"
            onClick={() => {
              definirPiece(null)
              setEffacee(true)
              voulus.current = []
              setTexte({ largeur: '', profondeur: '' })
              setChoisi(null)
              setAnnonce('')
              setGestes([])
            }}
          >
            Effacer la pièce
          </button>
        </div>
      )}
    </section>
  )
}
