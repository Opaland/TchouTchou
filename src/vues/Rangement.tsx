import '../styles/rangement.css'
import { useEffect, useRef } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { aRanger, basculerRange, toutRange } from '../domaine/rangement'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { direSurCircuit } from '../etat/titre'
import { sansRepetition, useSansDoubleAppui } from './appui'
import { Deroule } from './Deroule'
import { HautParleur } from './HautParleur'
import { Icone } from './Icone'
import { combien } from './JeVeux'
import { direAuPetit, lireCompte, useLecture } from './lecture'
import { Picto } from './Picto'
import { useTapis } from './sorties'
import { typo } from './typo'

/** Le décor n'est pas un rail : « Je veux… » ne sait pas le dire. */
const DECOR: Record<string, [string, string]> = { gare: ['gare', 'gares'], arbre: ['arbre', 'arbres'] }
const dire = (id: string, n: number) => (DECOR[id] ? `${n}\u00a0${DECOR[id][n > 1 ? 1 : 0]}` : combien(id, n))

const CONSIGNE = 'Touche une image quand ses pièces sont dans la caisse.'

/**
 * Le rangement : une grande image par sorte de pièce, qu'on touche quand elle est dans la caisse. Ce qui est coché
 * se retient aussitôt, comme une étape du guide. `suivi` : le circuit monté, si le guide n'a rien laissé à lire.
 */
export function Rangement({ circuit, suivi, cat, fermer }: { circuit: Circuit; suivi: Circuit; cat: Catalogue; fermer: () => void }) {
  useRetour(true, fermer)
  const noter = useMagasin((s) => s.noterRangement)
  const { rangement: r, sorties } = useTapis(circuit, suivi, cat)
  const liste = aRanger(sorties, r?.manque)
  const faites = liste.filter(([id]) => r?.faits.includes(id))
  const pieces = liste.reduce((s, [, n]) => s + n, 0)
  const fini = toutRange(r, liste)
  const sansDouble = useSansDoubleAppui()
  // Éteint au départ, comme au guide. Allumé, il dit la consigne, puis chaque image cochée.
  const lecture = useLecture('rangement', CONSIGNE, CONSIGNE)
  const toucher = (id: string, n: number, fait: boolean) => {
    if (!r) return
    noter(basculerRange(r, id))
    // Haut-parleur allumé, en cochant, l'image se nomme et se compte, comme dans « Mes rails ». Dit pendant le geste : un iPhone ne parle pas autrement.
    if (!fait && lecture.parle) direAuPetit(`${lireCompte(id, dire(id, n))}.`)
  }

  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => direSurCircuit('Rangement'), [])
  // La dernière image cochée : la fin arrive sous la liste, on l'amène à l'écran sans rien déplacer.
  const fin = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (fini) fin.current?.scrollIntoView({ block: 'nearest' })
  }, [fini])

  return (
    <>
    {fini && <Deroule etape="ranger" fixe />}
    <section className="page fiche rangement">
      <div className="haut-montage">
        <button type="button" className="retour" onClick={fermer}>
          <Icone nom="retour" />
          Retour au circuit
        </button>
        <HautParleur lecture={lecture} sansDouble={sansDouble} />
        {!fini && <Deroule etape="ranger" />}
      </div>
      <h1 ref={titre} tabIndex={-1}>
        On range !
      </h1>
      <p className="chapo">{typo(CONSIGNE)}</p>
      <ul className="rangement-liste">
        {liste.map(([id, n]) => {
          const fait = Boolean(r?.faits.includes(id))
          return (
            <li key={id}>
              <button type="button" aria-pressed={fait} onKeyDown={sansRepetition} onClick={(e) => sansDouble(e, () => toucher(id, n, fait))}>
                <Picto id={id} />
                <span className="rangement-nom">{dire(id, n)}</span>
                <span className="rangement-case" aria-hidden="true">
                  {fait && <Icone nom="pose" />}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div ref={fin} className="rangement-fin">
        <div role="status">
          {fini ? (
            <div className="avis bravo">
              <span className="image-bravo" aria-hidden="true">
                <Icone nom="caisse" />
              </span>
              <h2>{typo('Tout est rangé, bravo !')}</h2>
              <p>{typo(pieces > 1 ? `Les ${pieces} pièces sont dans la caisse.` : 'La pièce est dans la caisse.')}</p>
            </div>
          ) : (
            <p className="rangement-compte">{typo(`${faites.length} ${faites.length > 1 ? 'rangées' : 'rangée'} sur ${liste.length}`)}</p>
          )}
        </div>
        {fini && (
          <button
            type="button"
            className="bouton principal"
            onClick={() => {
              // La fiche dira que c'est rangé, jusqu'au prochain montage. « Jeu tranquille » : le bloc d'où l'on venait
              // peut s'en aller avec son bouton, elle se rouvre alors par le haut.
              if (r) noter({ ...r, fini: true })
              window.scrollTo(0, 0)
              fermer()
            }}
          >
            <Icone nom="pose" />
            {typo('C’est fini')}
          </button>
        )}
      </div>
    </section>
    </>
  )
}
