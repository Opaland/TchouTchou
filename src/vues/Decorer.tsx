import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { avancerPartiel, emprise, tracer, type Catalogue, type Circuit } from '../domaine/circuit'
import { enleverPres, MAXIMA, poser, rangsPossibles, type DecorPose, type GenrePose } from '../domaine/decor-pose'
import { decorsDu } from '../domaine/decor-suit'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { DELAI_DOUBLE_APPUI } from './appui'
import { DessinDecor } from './DessinDecor'
import { Icone } from './Icone'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

/** À moins de cela d'un décor, en pixels, la gomme l'attrape : un doigt d'enfant vise large. */
const DOIGT = 44

const CHOIX: { genre: GenrePose; nom: string; un: string }[] = [
  { genre: 'gare', nom: 'Gare', un: 'la gare' },
  { genre: 'arbre', nom: 'Arbre', un: 'un arbre' },
  { genre: 'animal', nom: 'Vache', un: 'une vache' },
  { genre: 'tunnel', nom: 'Tunnel', un: 'le tunnel' },
  { genre: 'passage', nom: 'Passage', un: 'le passage' },
]

type Outil = GenrePose | 'gomme'

/** Les décors gardés pour ce circuit. */
export function useDecors(circuit: Circuit): DecorPose[] {
  const tous = useMagasin((s) => s.decors)
  const cotes = useMagasin((s) => s.cotes)
  return useMemo(() => decorsDu(tous, circuit, indexer(catalogue(cotes))).liste, [tous, circuit, cotes])
}

/**
 * « Décorer » : on choisit une image, on touche le tapis. Rien à lire : de gros boutons à dessin, une gomme, une
 * flèche pour défaire, et la coche pour finir. Ce qui est posé se garde aussitôt.
 */
export function Decorer({ circuit, origine, cat, largeur, fermer }: { circuit: Circuit; origine: Circuit; cat: Catalogue; largeur: number; fermer: () => void }) {
  useRetour(true, fermer)
  // `circuit` est celui qu'on monte (rails échangés compris) ; les décors restent gardés sous `origine`.
  const decors = useDecors(origine)
  const definir = useMagasin((s) => s.definirDecors)
  const [outil, setOutil] = useState<Outil>('arbre')
  /** Les listes d'avant chaque geste, le dernier en queue. */
  const [avant, setAvant] = useState<DecorPose[][]>([])
  // `tour` change à chaque réponse : deux « Voilà un arbre ! » de suite s'annoncent tous les deux.
  const [{ mot, tour }, setDit] = useState({ mot: '', tour: 0 })
  const setMot = (mot: string) => setDit((d) => ({ mot, tour: d.tour + 1 }))
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [])
  const dernier = useRef({ x: 0, y: 0, instant: -Infinity })

  const changer = (liste: DecorPose[], dit: string) => {
    setAvant((a) => [...a, decors].slice(-50))
    definir(origine, liste)
    setMot(dit)
  }
  const ajouter = (genre: GenrePose, ou: { x: number; y: number }) => {
    const liste = poser(decors, genre, ou, circuit, cat, largeur, origine)
    const { un } = CHOIX.find((c) => c.genre === genre)!
    if (liste) changer(liste, `Voilà ${un} !`)
    else setMot(decors.filter((d) => d.genre === genre).length >= MAXIMA[genre] ? 'Il y en a déjà assez.' : 'Il n’y a plus de place.')
  }
  const toucher = (ou: { x: number; y: number }, mmParPx: number) => {
    // Un petit doigt tape souvent deux fois au même endroit : un seul décor.
    const maintenant = performance.now()
    const double = maintenant - dernier.current.instant < DELAI_DOUBLE_APPUI && Math.hypot(ou.x - dernier.current.x, ou.y - dernier.current.y) < DOIGT * mmParPx
    dernier.current = { ...ou, instant: maintenant }
    if (double) return
    if (outil !== 'gomme') return ajouter(outil, ou)
    const liste = enleverPres(decors, circuit, cat, largeur, ou, DOIGT * mmParPx, origine)
    if (liste !== decors) changer(liste, 'Enlevé.')
  }
  /** Au clavier, on ne vise pas le tapis : le décor choisi se pose tout seul, au milieu ou au plus près. */
  const choisir = (e: MouseEvent, o: Outil) => {
    setOutil(o)
    setMot('')
    if (e.detail !== 0) return
    if (o === 'gomme') {
      if (decors.length > 0) changer(decors.slice(0, -1), 'Enlevé.')
      return
    }
    const c = emprise(circuit, cat, largeur)
    ajouter(o, { x: c.minX + c.largeur / 2, y: c.minY + c.profondeur / 2 })
  }

  const libres = { tunnel: rangsPossibles('tunnel', origine, cat, largeur, decors), passage: rangsPossibles('passage', origine, cat, largeur, decors) }
  const { poses } = tracer(origine, cat)
  const places = outil === 'tunnel' || outil === 'passage' ? libres[outil].map((i) => avancerPartiel(poses[i]!, origine.elements[i]!, cat, 0.5)) : []
  const consigne = outil === 'gomme' ? 'Touche ce qu’il faut enlever.' : places.length > 0 ? 'Touche un rond blanc.' : 'Touche le tapis.'

  return (
    <section className="page decorer">
      <h1 ref={titre} tabIndex={-1}>
        Décorer
      </h1>
      <div className="tapis">
        <Plan2D circuit={circuit} cat={cat} largeur={largeur} titre={`Plan du circuit ${circuit.nom}`} decors={decors} origine={origine} pose={{ places, toucher }} />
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
            <button key={c.genre} type="button" aria-pressed={outil === c.genre} aria-disabled={eteint} onClick={(e) => !eteint && choisir(e, c.genre)}>
              <DessinDecor genre={c.genre} />
              <span>{c.nom}</span>
            </button>
          )
        })}
        <button type="button" aria-pressed={outil === 'gomme'} aria-disabled={decors.length === 0 && outil !== 'gomme'} onClick={(e) => (decors.length > 0 || outil === 'gomme') && choisir(e, 'gomme')}>
          <Icone nom="poubelle" />
          <span>Enlever</span>
        </button>
        <button
          type="button"
          aria-disabled={avant.length === 0}
          onClick={() => {
            if (avant.length === 0) return
            definir(origine, avant.at(-1)!)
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
    </section>
  )
}
