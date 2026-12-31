import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { avancerPartiel, emprise, tracer, type Catalogue, type Circuit } from '../domaine/circuit'
import { deplacer, enlever, enleverPres, MAXIMA, poser, pousser, rangsPossibles, situerAvec, tourner, viser, type DecorPose, type GenrePose } from '../domaine/decor-pose'
import { decorsDu, direFiguresSansPlace } from '../domaine/decor-suit'
import { direPlaces, direPoses } from '../domaine/dire-decors'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { direSurCircuit } from '../etat/titre'
import { delaiDappui } from './appui'
import { DessinDecor } from './DessinDecor'
import { Icone } from './Icone'
import { direNom } from './nom-dit'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

/** À moins de cela d'un décor, en pixels, la gomme l'attrape : un doigt d'enfant vise large. */
const DOIGT = 44
/** Décor tenu : il faut retoucher près de lui pour le lâcher, sinon on le déplace, même de peu. */
const DESSUS = 22
/** Les flèches du clavier, dans le repère du circuit (y vers le haut de l'écran). */
const FLECHES: Record<string, { x: number; y: number }> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: 1 }, ArrowDown: { x: 0, y: -1 } }
const SE_TOURNE = (d: DecorPose) => d.genre === 'animal' || d.genre === 'gare'
const nomDe = (g: GenrePose) => CHOIX.find((c) => c.genre === g)!.un

const CHOIX: { genre: GenrePose; nom: string; un: string }[] = [
  { genre: 'gare', nom: 'Gare', un: 'la gare' },
  { genre: 'arbre', nom: 'Arbre', un: 'un arbre' },
  { genre: 'animal', nom: 'Vache', un: 'une vache' },
  { genre: 'tunnel', nom: 'Tunnel', un: 'le tunnel' },
  { genre: 'passage', nom: 'Passage', un: 'le passage' },
]

type Outil = GenrePose | 'gomme' | 'deplacer' | 'tourner'

/** Les décors gardés pour ce circuit. */
export function useDecors(circuit: Circuit): DecorPose[] {
  const tous = useMagasin((s) => s.decors)
  const cotes = useMagasin((s) => s.cotes)
  return useMemo(() => decorsDu(tous, circuit, indexer(catalogue(cotes))).liste, [tous, circuit, cotes])
}

/** Les tunnels posés à la main sur ce circuit, tel qu'il se monte (`suivi`) : ils sortent de la caisse, la carte les compte comme la fiche. */
export function useTunnelsALaMain(circuit: Circuit, suivi: Circuit, cat: Catalogue, largeur: number): number {
  const tous = useMagasin((s) => s.decors)
  return useMemo(() => {
    const { liste } = decorsDu(tous, circuit, cat)
    if (!liste.some((d) => d.genre === 'tunnel')) return 0
    return situerAvec(liste, suivi, cat, largeur, circuit).filter((s) => s.decor.genre === 'tunnel').length
  }, [tous, circuit, suivi, cat, largeur])
}

/**
 * « Décorer » : on choisit une image, on touche le tapis. Rien à lire : de gros boutons à dessin, de quoi déplacer
 * et tourner, une gomme, une flèche pour défaire, et la coche pour finir. Ce qui est posé se garde aussitôt.
 * `tunnel` : combien de toits de la caisse la fiche pose sur la voie, ceux de la famille compris.
 */
export function Decorer({ circuit, origine, cat, largeur, tunnel, fermer }: { circuit: Circuit; origine: Circuit; cat: Catalogue; largeur: number; tunnel?: number; fermer: () => void }) {
  useRetour(true, fermer)
  // `circuit` est celui qu'on monte (rails échangés compris) ; les décors restent gardés sous `origine`.
  const decors = useDecors(origine)
  const situes = useMemo(() => situerAvec(decors, circuit, cat, largeur, origine), [decors, circuit, cat, largeur, origine])
  // Un décor resté sans place après de nouvelles mesures est gardé, mais ne se voit pas : ni compté, ni déplacé.
  const visibles = useMemo(() => decors.filter((d) => situes.some((s) => s.pose === d)), [decors, situes])
  const assez = (genre: GenrePose) => visibles.filter((d) => d.genre === genre).length >= MAXIMA[genre]
  /** Les gares, arbres et bêtes gardés sans place : la fiche le dit, ici on peut aussi les oublier. */
  const attendent = direFiguresSansPlace(decors, situes.map((s) => s.decor))
  const definir = useMagasin((s) => s.definirDecors)
  const [outil, setOutil] = useState<Outil>('arbre')
  /** Les listes d'avant chaque geste, le dernier en queue. */
  const [avant, setAvant] = useState<DecorPose[][]>([])
  // `tour` change à chaque réponse : deux « Voilà un arbre ! » de suite s'annoncent tous les deux.
  const [{ mot, tour }, setDit] = useState({ mot: '', tour: 0 })
  const setMot = (mot: string) => setDit((d) => ({ mot, tour: d.tour + 1 }))
  /** Avec « Déplacer » : le rang, dans la liste, du décor qu'on tient. */
  const [saisi, setSaisi] = useState<number | null>(null)
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => direSurCircuit('Décorer'), [])
  const dernier = useRef({ x: 0, y: 0, instant: -Infinity })

  const changer = (liste: DecorPose[], dit: string) => {
    setAvant((a) => [...a, decors].slice(-50))
    definir(origine, liste)
    setMot(dit)
  }
  /** Rien n'a bougé : rien à défaire. */
  const bouger = (liste: DecorPose[] | null, dit: string, refus: string) => {
    if (!liste) setMot(refus)
    else if (JSON.stringify(liste) !== JSON.stringify(decors)) changer(liste, dit)
  }
  const pivoter = (d: DecorPose) =>
    bouger(
      tourner(decors, d, circuit, cat, largeur, origine),
      d.genre === 'gare' ? 'La gare a traversé la voie.' : 'La vache a tourné !',
      d.genre === 'gare' ? 'Pas de place de l’autre côté.' : 'Ça ne se tourne pas.',
    )
  const ajouter = (genre: GenrePose, ou: { x: number; y: number }) => {
    const liste = poser(decors, genre, ou, circuit, cat, largeur, origine)
    const un = nomDe(genre)
    if (liste) changer(liste, `Voilà ${un} !${genre === 'animal' || genre === 'gare' ? ' Touche-la pour la tourner.' : ''}`)
    else setMot(assez(genre) ? 'Il y en a déjà assez.' : 'Il n’y a plus de place.')
  }
  const toucher = (ou: { x: number; y: number }, mmParPx: number) => {
    // Un petit doigt tape souvent deux fois au même endroit : un seul décor.
    const maintenant = performance.now()
    const double = maintenant - dernier.current.instant < delaiDappui() && Math.hypot(ou.x - dernier.current.x, ou.y - dernier.current.y) < DOIGT * mmParPx
    dernier.current = { ...ou, instant: maintenant }
    if (double) return
    if (outil === 'deplacer') {
      const tenu = saisi === null ? undefined : decors[saisi]
      const vise = viser(decors, circuit, cat, largeur, ou, (tenu ? DESSUS : DOIGT) * mmParPx, origine)
      if (vise) {
        setSaisi(vise.pose === tenu ? null : decors.indexOf(vise.pose))
        setMot('')
      } else if (tenu) {
        const liste = deplacer(decors, tenu, ou, circuit, cat, largeur, origine)
        bouger(liste, 'Voilà !', 'Pas de place ici.')
        if (liste) setSaisi(null)
      }
      return
    }
    if (outil === 'tourner') {
      const vise = viser(decors, circuit, cat, largeur, ou, DOIGT * mmParPx, origine)
      if (vise) pivoter(vise.pose)
      return
    }
    if (outil !== 'gomme') {
      // Une vache ou la gare déjà posée, touchée en plein dessus : elle tourne, sans passer par « Tourner ».
      const dessus = outil === 'tunnel' || outil === 'passage' ? null : viser(decors, circuit, cat, largeur, ou, DESSUS * mmParPx, origine)
      return dessus && SE_TOURNE(dessus.pose) ? pivoter(dessus.pose) : ajouter(outil, ou)
    }
    const liste = enleverPres(decors, circuit, cat, largeur, ou, DOIGT * mmParPx, origine)
    if (liste !== decors) changer(liste, 'Enlevé.')
  }
  /** Au clavier, on ne vise pas le tapis : le décor choisi se pose tout seul, au milieu ou au plus près. */
  const choisir = (e: MouseEvent, o: Outil) => {
    setOutil(o)
    setMot('')
    setSaisi(null)
    if (e.detail !== 0) return
    if (o === 'deplacer') {
      // Au clavier : le dernier posé d'abord, puis le précédent à chaque nouvel appui.
      if (visibles.length === 0) return
      const tenait = outil === 'deplacer' && saisi !== null ? visibles.indexOf(decors[saisi]!) : -1
      const suivant = visibles[(tenait > 0 ? tenait : visibles.length) - 1]!
      setSaisi(decors.indexOf(suivant))
      // Au clavier, « touche sa nouvelle place » ne dit rien : ce sont les flèches qui le mènent.
      setMot(`Les flèches déplacent ${nomDe(suivant.genre)}.`)
      return
    }
    if (o === 'tourner') {
      const dernierTournable = [...visibles].reverse().find(SE_TOURNE)
      if (dernierTournable) pivoter(dernierTournable)
      return
    }
    if (o === 'gomme') {
      if (visibles.length > 0) changer(enlever(decors, visibles.at(-1)!, circuit, cat, largeur, origine), 'Enlevé.')
      return
    }
    const c = emprise(circuit, cat, largeur)
    ajouter(o, { x: c.minX + c.largeur / 2, y: c.minY + c.profondeur / 2 })
  }

  const libres = { tunnel: rangsPossibles('tunnel', origine, cat, largeur, decors, circuit), passage: rangsPossibles('passage', origine, cat, largeur, decors, circuit) }
  const { poses } = tracer(origine, cat)
  const tenu = outil === 'deplacer' && saisi !== null ? decors[saisi] : undefined
  const ouTenu = tenu && situes.find((s) => s.pose === tenu)?.decor
  const surRail = tenu?.genre === 'tunnel' || tenu?.genre === 'passage' ? tenu.genre : outil === 'tunnel' || outil === 'passage' ? outil : null
  const rangs = !surRail ? [] : tenu ? rangsPossibles(surRail, origine, cat, largeur, decors.filter((d) => d !== tenu), circuit) : assez(surRail) ? [] : libres[surRail]
  const places = rangs.map((i) => avancerPartiel(poses[i]!, origine.elements[i]!, cat, 0.5))
  // Le plan est une image : son nom dit ce qu'on y voit, à jour après chaque geste.
  const cadre = emprise(circuit, cat, largeur)
  const enMots = [`Plan du circuit ${circuit.nom}.`, direPoses(situes.map((s) => s.decor), cadre), ...(surRail ? [!tenu && assez(surRail) ? 'Il y en a déjà assez.' : direPlaces(surRail, places, cadre)] : [])].join(' ')
  const consigne =
    outil === 'gomme' ? 'Touche ce qu’il faut enlever.'
    : outil === 'deplacer' && !tenu ? 'Touche ce qu’il faut déplacer.'
    : outil === 'tourner' ? 'Touche la vache ou la gare.'
    : places.length > 0 ? 'Touche un rond blanc.'
    : surRail && !tenu && assez(surRail) ? 'Il y en a déjà assez.'
    : tenu ? 'Touche sa nouvelle place.'
    : 'Touche le tapis.'

  return (
    <section
      className="page decorer"
      onKeyDown={(e) => {
        const vers = FLECHES[e.key]
        if (!vers || !tenu) return
        e.preventDefault()
        bouger(pousser(decors, tenu, vers, circuit, cat, largeur, origine), 'Voilà !', 'Rien de libre par là.')
      }}
    >
      <h1 ref={titre} tabIndex={-1}>
        Décorer
      </h1>
      <div className="tapis">
        <Plan2D circuit={circuit} cat={cat} largeur={largeur} titre={enMots} tunnel={tunnel} decors={decors} origine={origine} pose={{ places, saisi: ouTenu, toucher }} />
      </div>
      <p className="consigne" role="status">
        <span key={mot ? tour : 'consigne'}>{typo(mot || consigne)}</span>
      </p>
      <div className="decors-a-poser" role="group" aria-label="Décors à poser">
        {/* Éteints par `aria-disabled` et non `disabled` : au clavier, le bouton garde le focus. */}
        {CHOIX.map((c) => {
          // Un rond n'a pas de droite : le tunnel n'y tient pas.
          const eteint = (c.genre === 'tunnel' || c.genre === 'passage') && libres[c.genre].length === 0
          return (
            <button key={c.genre} type="button" aria-pressed={outil === c.genre} aria-disabled={eteint} onClick={(e) => {
              // Touché, le décor dit son nom ; au clavier, « Voilà un arbre ! » s'annonce déjà.
              if (e.detail > 0) direNom(c.genre, c.nom)
              if (!eteint) choisir(e, c.genre)
            }}>
              <DessinDecor genre={c.genre} />
              <span>{c.nom}</span>
            </button>
          )
        })}
        <button type="button" aria-pressed={outil === 'deplacer'} aria-disabled={visibles.length === 0 && outil !== 'deplacer'} onClick={(e) => (visibles.length > 0 || outil === 'deplacer') && choisir(e, 'deplacer')}>
          <Icone nom="deplacer" />
          <span>Déplacer</span>
        </button>
        <button type="button" aria-pressed={outil === 'tourner'} aria-disabled={!visibles.some(SE_TOURNE) && outil !== 'tourner'} onClick={(e) => (visibles.some(SE_TOURNE) || outil === 'tourner') && choisir(e, 'tourner')}>
          <Icone nom="tourner" />
          <span>Tourner</span>
        </button>
        <button type="button" aria-pressed={outil === 'gomme'} aria-disabled={visibles.length === 0 && outil !== 'gomme'} onClick={(e) => (visibles.length > 0 || outil === 'gomme') && choisir(e, 'gomme')}>
          <Icone nom="poubelle" />
          <span>Enlever</span>
        </button>
        <button
          type="button"
          aria-disabled={avant.length === 0}
          onClick={() => {
            if (avant.length === 0) return
            definir(origine, avant.at(-1)!)
              setSaisi(null)
            setAvant(avant.slice(0, -1))
            setMot('')
          }}
        >
          <Icone nom="retirer" />
          <span>Annuler</span>
        </button>
        <button type="button" className="fini" onClick={fermer}>
          <Icone nom="pose" />
          <span>Fini</span>
        </button>
      </div>
      {/* Sous les images : la note ne les pousse pas. */}
      {attendent && (
        <div className="en-attente">
          <p className="note">{typo(`Plus assez de place pour dessiner ${attendent.quoi}.`)}</p>
          <button
            type="button"
            className="bouton discret"
            onClick={() => {
              changer(decors.filter((d) => visibles.includes(d) || d.rang !== undefined), 'Oubliés.')
              setSaisi(null)
              titre.current?.focus({ preventScroll: true })
            }}
          >
            Les oublier
          </button>
        </div>
      )}
    </section>
  )
}
