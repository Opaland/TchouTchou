import { useEffect, useRef, useState } from 'react'
import { encombrement } from '../domaine/piece'
import type { Catalogue, Circuit } from '../domaine/circuit'
import type { DecorPose } from '../domaine/decor-pose'
import { useRetour } from '../etat/retour'
import { direSurCircuit } from '../etat/titre'
import { nomDeFichier, versFichierSvg } from './exporterSvg'
import { Icone, type NomIcone } from './Icone'
import { Plan2D } from './Plan2D'
import { Silhouette } from './Silhouette'
import { taille } from './PlanPiece'
import { useSens } from './pose'
import { RenduCircuit } from './RenduCircuit'
import { telecharger } from './telecharger'
import { typo } from './typo'
import '../styles/image-circuit.css'

type Style = 'contours' | 'net' | 'bois' | 'silhouette'
const STYLES: Array<{ id: Style; nom: string; icone: NomIcone; fichier: string }> = [
  { id: 'contours', nom: 'À colorier', icone: 'crayon', fichier: 'à colorier' },
  { id: 'net', nom: 'Plan net', icone: 'plan', fichier: 'plan' },
  { id: 'bois', nom: 'En bois', icone: 'images', fichier: 'en bois' },
  { id: 'silhouette', nom: 'Silhouette', icone: 'relief', fichier: 'silhouette' },
]

interface Props {
  circuit: Circuit
  origine: Circuit
  cat: Catalogue
  largeur: number
  tunnel: number
  decors: DecorPose[]
  fermer: () => void
}

/** « Image » : le circuit à colorier, en plan net ou en bois, à imprimer sur une feuille ou à enregistrer à sa vraie taille. */
export function ImageCircuit({ fermer, ...plan }: Props) {
  const { circuit, origine, cat, largeur } = plan
  const [style, setStyle] = useState<Style>('contours')
  const [dit, setDit] = useState('')
  useRetour(true, fermer)
  const titre = useRef<HTMLHeadingElement>(null)
  const cadre = useRef<HTMLDivElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => direSurCircuit('Image'), [])
  const sens = useSens(circuit, cat, largeur, false, origine)
  const place = encombrement(circuit, cat, sens, largeur)
  const large = place.largeur > place.profondeur
  const choisi = STYLES.find((s) => s.id === style)!
  const nom = `${circuit.nom}, ${choisi.nom.toLowerCase()}`
  const enregistrer = () => {
    const svg = cadre.current?.querySelector('svg')
    if (!svg) return
    const fichier = nomDeFichier(circuit.nom, choisi.fichier)
    telecharger(versFichierSvg(svg, circuit.nom), 'image/svg+xml', fichier)
    setDit(typo(`Fichier enregistré : ${fichier}`))
  }
  return (
    <section className="page image-circuit">
      {/* La feuille se met dans le sens du circuit : il y est plus grand. Sa hauteur est dite ici, sans demander à la feuille de
          style si la page est couchée : Chrome y répond d'après la feuille d'origine, pas d'après celle qu'on lui demande. */}
      <style>{large ? '@page { size: landscape; } @media print { .image-feuille svg { height: 158mm !important; } }' : '@page { size: portrait; }'}</style>
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Retour au circuit
      </button>
      <h1 ref={titre} tabIndex={-1}>
        {typo(circuit.nom)}
      </h1>
      <div className="image-styles" role="group" aria-label="Façon de dessiner le circuit">
        {STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            className="bouton"
            aria-pressed={style === s.id}
            onClick={() => {
              setStyle(s.id)
              setDit('')
            }}
          >
            <Icone nom={s.icone} />
            {s.nom}
          </button>
        ))}
      </div>
      <div className="image-feuille" ref={cadre}>
        {style === 'silhouette' ? <Silhouette circuit={circuit} cat={cat} largeur={largeur} titre={nom} /> : style === 'net' ? <Plan2D {...plan} titre={nom} /> : <RenduCircuit {...plan} titre={nom} style={style} />}
      </div>
      <div className="actions">
        <button type="button" className="bouton principal" onClick={() => window.print()}>
          {style === 'contours' ? 'Imprimer le coloriage' : style === 'silhouette' ? 'Imprimer la silhouette' : 'Imprimer l’image'}
        </button>
        <button type="button" className="bouton" onClick={enregistrer}>
          Télécharger en SVG
        </button>
      </div>
      <p className="note image-dit" role="status">
        {dit}
      </p>
      <p className="note">
        {typo(`Le fichier SVG est à la vraie taille du circuit, ${taille(place.largeur, place.profondeur)} au sol : un imprimeur peut en faire une affiche, ou un tapis de jeu où poser les rails.`)}
      </p>
      <p className="image-signature">TchouTchou</p>
    </section>
  )
}
