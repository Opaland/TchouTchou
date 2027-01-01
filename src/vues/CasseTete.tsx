import { useEffect, useMemo, useRef, useState } from 'react'
import { PALETTE } from '../domaine/atelier'
import { casseTetes, etatDuCasseTete, indice, indicePrevu, NIVEAUX_CASSE_TETE, railsRestants, type CasseTete as Grille } from '../domaine/casse-tete'
import type { Element } from '../domaine/circuit'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import type { Demande, Reponse } from '../solveur.worker'
import { sansRepetition, useFocusRecu, useSansDoubleAppui } from './appui'
import { useCaisseDesAppuis } from './caisse'
import { DessinGeste } from './DessinGeste'
import { HautParleur } from './HautParleur'
import { Icone } from './Icone'
import { useLecture } from './lecture'
import { Picto } from './Picto'
import { Plan2D } from './Plan2D'
import { direQuantites } from './rails'
import { typo } from './typo'
import '../styles/casse-tete.css'

/** Casse-tête « rails comptés » (issue 70) : un circuit posé à moitié, et juste les rails qu'il faut pour le fermer. */
export function CasseTete({ fermer }: { fermer: () => void }) {
  const cotes = useMagasin((s) => s.cotes)
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const caisse = useCaisseDesAppuis(cat)
  const [niveaux, setNiveaux] = useState<Grille[][] | null>(null)
  const [choix, setChoix] = useState<{ niveau: number; numero: number } | null>(null)
  const [posees, setPosees] = useState<Element[]>([])
  const [aide, setAide] = useState<Element | 'retirer' | null>(null)
  // Le « retour » du téléphone : du jeu vers les niveaux, des niveaux vers les défis.
  useRetour(true, fermer)
  useRetour(choix !== null, () => setChoix(null))
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => titre.current?.focus({ preventScroll: true }), [choix])
  useEffect(() => {
    const secours = () => setNiveaux(casseTetes(caisse, cat, cotes.largeur))
    let w: Worker | null = null
    try {
      w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<Reponse>) => setNiveaux(e.data.resultat as Grille[][])
      w.onerror = secours
      w.postMessage({ numero: 0, inventaire: caisse, cotes, options: { graine: 1, essais: 1500, nombre: 6, largeur: cotes.largeur }, casseTete: true } satisfies Demande)
    } catch {
      secours()
    }
    return () => w?.terminate()
  }, [caisse, cotes, cat])

  // La recherche d'un indice peut durer des secondes avec une grosse caisse : elle se fait à l'écart (dans un worker).
  const [cherche, setCherche] = useState(false)
  const recherche = useRef<(() => void) | null>(null)
  // Tout autre geste abandonne la recherche en cours : sa réponse ne vaut plus.
  useEffect(
    () => () => {
      recherche.current?.()
      recherche.current = null
      setCherche(false)
    },
    [choix, posees, niveaux],
  )

  const grilles = choix ? niveaux?.[choix.niveau] : undefined
  const grille = choix && grilles ? grilles[choix.numero % grilles.length] : undefined
  const etat = grille ? etatDuCasseTete(grille, posees, cat, cotes.largeur) : null
  const reste = grille ? railsRestants(grille, posees) : {}
  const aTrouver = grille ? grille.solution.length - posees.length : 0
  const phrase = !grille
    ? niveaux === null
      ? 'Je cherche…'
      : niveaux.every((n) => n.length === 0)
        ? 'Pas de casse-tête : il faut plus de courbes.'
        : 'Choisis combien de rails.'
    : etat === 'gagne'
      ? 'Bravo ! La boucle est fermée.'
      : cherche
        ? 'Je cherche…'
        : aide === 'retirer'
          ? 'Retire un rail.'
          : aide
            ? 'Pose le rail qui brille.'
            : etat === 'touche'
              ? 'Les voies se touchent. Retire un rail.'
              : etat === 'ouvert'
                ? 'Pas encore fermé. Retire un rail.'
                : posees.length === 0
                  ? 'Pose le dessin avec tes rails. Puis ferme la boucle.'
                  : `Encore ${aTrouver} ${aTrouver > 1 ? 'rails' : 'rail'}.`
  const lecture = useLecture(`${choix?.niveau}|${choix?.numero}|${posees.length}|${phrase}`, typo(phrase), typo(phrase))
  const sansDouble = useSansDoubleAppui()
  // La boucle fermée : les rails s'en vont, le focus va à « Un autre » et pas au corps de la page.
  const suivant = useRef<HTMLButtonElement>(null)
  const { arriver, ignore } = useFocusRecu()
  const gagne = etat === 'gagne'
  useEffect(() => {
    if (!gagne) return
    arriver()
    suivant.current?.focus()
  }, [gagne, arriver])

  const jouer = (niveau: number, numero: number) => {
    setChoix({ niveau, numero })
    setPosees([])
    setAide(null)
  }
  const changer = (suite: Element[]) => {
    setPosees(suite)
    setAide(null)
  }
  const demanderIndice = () => {
    if (!grille || recherche.current || aide) return
    const prevu = indicePrevu(grille, posees)
    if (prevu) return setAide(prevu)
    const repondre = (reponse: Element | 'retirer') => {
      recherche.current?.()
      recherche.current = null
      setCherche(false)
      setAide(reponse)
    }
    let w: Worker | null = null
    let minuterie: number | undefined
    recherche.current = () => {
      w?.terminate()
      window.clearTimeout(minuterie)
    }
    setCherche(true)
    // Sur place, si le navigateur refuse de chercher à l'écart : le temps de peindre « Je cherche… » d'abord.
    const surPlace = () => {
      minuterie = window.setTimeout(() => repondre(indice(grille, posees, cat, cotes.largeur)), 30)
    }
    try {
      w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<Reponse>) => repondre(e.data.resultat as Element | 'retirer')
      w.onerror = surPlace
      w.postMessage({ numero: 0, inventaire: caisse, cotes, options: { graine: 1, essais: 0, nombre: 0, largeur: cotes.largeur }, indice: { grille, posees } } satisfies Demande)
    } catch {
      surPlace()
    }
  }
  // Les deux sens de chaque courbe, toujours : ne montrer que le bon donnerait la réponse.
  const gestes = grille ? PALETTE.filter((g) => grille.solution.some((e) => e.piece === g.element.piece)) : []

  return (
    <section className={grille ? 'page casse-tete en-jeu' : 'page casse-tete'}>
      <button type="button" className="retour" onClick={() => (choix ? setChoix(null) : fermer())}>
        <Icone nom="retour" />
        Retour
      </button>
      <h1 ref={titre} tabIndex={-1}>
        Casse-tête
      </h1>
      <div className="casse-tete-consigne">
        <p className="chapo" role="status">
          {typo(phrase)}
        </p>
        <HautParleur lecture={lecture} sansDouble={sansDouble} />
      </div>
      {!grille ? (
        <ul className="casse-tete-niveaux">
          {NIVEAUX_CASSE_TETE.map((n, i) => {
            const possible = Boolean(niveaux?.[i]?.length)
            const bonus = i === NIVEAUX_CASSE_TETE.length - 1
            return (
              <li key={n}>
                <button type="button" className="bouton" disabled={!possible} onClick={() => jouer(i, 0)} aria-label={`${n} rails à trouver${bonus ? ', le bonus' : ''}`}>
                  {bonus && <Icone nom="etoile" />}
                  <strong>{n}</strong>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <>
          <div className="casse-tete-tapis">
            <Plan2D
              circuit={{ id: 'casse-tete', nom: 'Casse-tête', elements: [...grille.debut, ...posees] }}
              cat={cat}
              largeur={cotes.largeur}
              titre={`Casse-tête : ${grille.debut.length + posees.length} rails posés, ${aTrouver} à trouver`}
              atelier={{ fleche: etat !== 'gagne' }}
            />
          </div>
          {etat === 'gagne' ? (
            <button ref={suivant} type="button" className="bouton principal" onKeyDown={sansRepetition} onClick={(e) => choix && !ignore(e) && jouer(choix.niveau, choix.numero + 1)}>
              Un autre
            </button>
          ) : (
            <>
              {/* Les rails à prendre dans la vraie caisse, un dessin par rail : on les compte du doigt, sans lire. */}
              <p className="casse-tete-pile" role="img" aria-label={`Il te reste ${direQuantites(reste)}`}>
                {Object.entries(reste).flatMap(([id, n]) => Array.from({ length: n }, (_, i) => <Picto key={`${id}${i}`} id={id} />))}
              </p>
              <div className="casse-tete-rails" role="group" aria-label="Poser un rail">
                {gestes.map((g) => {
                  const n = reste[g.element.piece] ?? 0
                  const brille = aide !== null && aide !== 'retirer' && aide.piece === g.element.piece && aide.sens === g.element.sens
                  return (
                    <button
                      key={g.cle}
                      type="button"
                      className={brille ? 'geste indice' : 'geste'}
                      aria-disabled={n === 0}
                      aria-label={`${g.nom}, il en reste ${n}`}
                      onKeyDown={sansRepetition}
                      onClick={() => n > 0 && changer([...posees, { ...g.element }])}
                    >
                      <DessinGeste geste={g} />
                    </button>
                  )
                })}
              </div>
              <div className="casse-tete-aides">
                <button type="button" className={aide === 'retirer' ? 'bouton indice' : 'bouton'} aria-disabled={posees.length === 0} onKeyDown={sansRepetition} onClick={() => posees.length > 0 && changer(posees.slice(0, -1))}>
                  <Icone nom="retirer" />
                  Retirer
                </button>
                <button type="button" className="bouton" aria-disabled={cherche} onKeyDown={sansRepetition} onClick={demanderIndice}>
                  <Icone nom="idee" />
                  Un indice
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}
