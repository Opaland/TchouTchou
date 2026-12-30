import { useEffect, useRef, useState } from 'react'
import type { DemandeFin } from '../atelier.worker'
import { raccords, type Bilan, type Raccords } from '../domaine/atelier'
import type { Catalogue, Element } from '../domaine/circuit'
import type { Cotes, Inventaire } from '../domaine/pieces'
import { Icone } from './Icone'
import { direManque } from './manque'
import { Plan2D } from './Plan2D'
import { direRails } from './rails'
import { typo } from './typo'
import '../styles/boucher-trou.css'

/** « 12,6 cm » : ici le vide se mesure au millimètre, une règle à la main. */
const cmJuste = (mm: number) => `${(Math.round(mm) / 10).toString().replace('.', ',')}\u00a0cm`

/** « à gauche », « à droite », ou rien quand le raccord tourne des deux côtés ou pas du tout. */
function cote(suite: Element[]): string {
  const sens = new Set(suite.flatMap((e) => (e.piece.startsWith('courbe') ? [e.sens ?? 1] : [])))
  return sens.size !== 1 ? '' : sens.has(1) ? ', en tournant à gauche' : ', en tournant à droite'
}

interface Props {
  elements: Element[]
  etat: Extract<Bilan, { etat: 'ouvert' }>
  inventaire: Inventaire
  cat: Catalogue
  cotes: Cotes
  choisir: (suite: Element[]) => void
  fermer: () => void
}

/**
 * « Boucher le trou » : de combien est le vide, et jusqu'à trois façons de le combler avec la caisse, chacune dessinée
 * avant d'être choisie. Si la caisse ne suffit pas, les rails qu'il faudrait, et où ils iraient.
 */
export function BoucherTrou({ elements, etat, inventaire, cat, cotes, choisir, fermer }: Props) {
  // La réponse garde le circuit pour lequel elle a été cherchée : celle d'un autre ne se montre jamais.
  const [lue, setLue] = useState<{ pour: Element[]; reponse: Raccords } | null>(null)
  const reponse = lue?.pour === elements ? lue.reponse : null
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => titre.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    let minuterie: number | undefined
    let ouvrier: Worker | undefined
    const setReponse = (reponse: Raccords) => setLue({ pour: elements, reponse })
    // Sur place, si le navigateur refuse de chercher à l'écart : le temps de peindre « Je cherche… » d'abord.
    const surPlace = () => {
      minuterie = window.setTimeout(() => setReponse(raccords(elements, inventaire, cat, { largeur: cotes.largeur })), 30)
    }
    try {
      ouvrier = new Worker(new URL('../atelier.worker.ts', import.meta.url), { type: 'module' })
      ouvrier.onmessage = (e: MessageEvent<Raccords>) => setReponse(e.data)
      ouvrier.onerror = surPlace
      const demande: DemandeFin = { elements, inventaire, cotes, auChoix: true }
      ouvrier.postMessage(demande)
    } catch {
      surPlace()
    }
    return () => {
      window.clearTimeout(minuterie)
      ouvrier?.terminate()
    }
  }, [elements, inventaire, cat, cotes])

  const apercu = (suite: Element[]) => (
    <span className="trou-apercu" aria-hidden="true">
      <Plan2D
        circuit={{ id: 'atelier', nom: 'atelier', elements: [...elements, ...suite] }}
        cat={cat}
        largeur={cotes.largeur}
        titre=""
        atelier={{ choisi: { debut: elements.length, rang: elements.length + suite.length - 1 } }}
      />
    </span>
  )
  const combien = reponse?.etat === 'trouves' ? reponse.suites.length : 0
  const suite =
    reponse === null ? 'Je cherche…'
    : reponse.etat === 'trouves' ? (combien > 1 ? `Voici ${combien} façons de le boucher. Touche celle que tu veux.` : 'Voici comment le boucher. Touche l’image pour poser les rails.')
    : reponse.etat === 'manque' ? `La caisse ne suffit pas. ${direManque(reponse.manque)}`
    : 'Rien ne va dans ce trou. Retire des pièces, rapproche les deux bouts, puis réessaie.'
  return (
    <section className="trou" aria-labelledby="trou-titre">
      <h2 id="trou-titre" ref={titre} tabIndex={-1}>
        Boucher le trou
      </h2>
      <p>
        <strong>{etat.auDepart ? 'Le bout touche le départ, mais il est mal tourné.' : typo(`Entre les deux bouts, il manque ${cmJuste(etat.distance)}.`)}</strong>
      </p>
      <p role="status">{typo(suite)}</p>
      {reponse?.etat === 'trouves' && (
        <ul className="trou-choix">
          {reponse.suites.map((s, i) => (
            <li key={i}>
              <button type="button" className="trou-raccord" onClick={() => choisir(s)}>
                {apercu(s)}
                <strong>{typo(`${s.length} ${s.length > 1 ? 'pièces' : 'pièce'}`)}</strong>
                <span>{`${direRails(s)}${cote(s)}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {reponse?.etat === 'manque' && (
        <>
          <figure className="trou-raccord trou-manque">
            {apercu(reponse.suite)}
            <figcaption>{typo(`Avec ces rails-là, la boucle se fermerait ainsi : ${direRails(reponse.suite)}${cote(reponse.suite)}.`)}</figcaption>
          </figure>
          <p>Tu peux aussi retirer des pièces et rapprocher les deux bouts.</p>
        </>
      )}
      <button type="button" className="bouton trou-fermer" onClick={fermer}>
        <Icone nom="retour" />
        Revenir aux pièces
      </button>
    </section>
  )
}
