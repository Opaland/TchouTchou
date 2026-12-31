import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { Circuit } from '../domaine/circuit'
import { longueurDuNom, nomPartage } from '../domaine/nommer'
import { couperNom, nomPropre } from '../domaine/partage'
import { useMagasin } from '../etat/magasin'
import '../styles/nom-circuit.css'
import { sansRepetition } from './appui'
import { Icone } from './Icone'
import { typo } from './typo'

/** Les noms en cours de frappe, par circuit : changer d'onglet ou ouvrir une fiche ne les perd pas. Oubliés quand la page se ferme. */
const enCours = new Map<string, string>()

// Retiré, ou remplacé par une copie de secours : le vieux texte ne revient pas, « Enregistrer » l'aurait remis.
useMagasin.subscribe((s, avant) => {
  if (s.avantCopie !== avant.avantCopie && s.avantCopie && !s.avantCopie.ajout) enCours.clear()
  else if (s.favoris !== avant.favoris) for (const id of enCours.keys()) if (!s.favoris.some((f) => f.circuit.id === id)) enCours.delete(id)
})

/**
 * « Renommer », pour un circuit gardé : sur sa carte de « Mes circuits » et sur sa fiche. Le champ garde ce qu'on tape ;
 * le nom ne change qu'à la validation. Vidé, le circuit garde le sien. Deux circuits peuvent porter le même nom, et cela se dit.
 * `retire` : il n'est plus gardé ; le bouton s'efface mais garde sa place, rien ne remonte sous le doigt.
 */
export function NomCircuit({ circuit, retire = false }: { circuit: Circuit; retire?: boolean }) {
  const [texte, setTexte] = useState<string | null>(() => enCours.get(circuit.id) ?? null)
  const [dit, setDit] = useState('')
  const champ = useRef<HTMLInputElement>(null)
  const bouton = useRef<HTMLButtonElement>(null)
  const rendre = useRef(false)
  const id = useId()
  // Retiré, le champ se ferme pour de bon : repris, on repart de son nom.
  if (retire && texte !== null) setTexte(null)
  const ouvert = texte !== null
  // Retrouvé ouvert en revenant sur l'écran : ni le focus ni la page ne bougent, on n'a rien touché ici.
  const retrouve = useRef(ouvert)
  const formulaire = useRef<HTMLFormElement>(null)
  const gestes = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ouvert && retrouve.current) return
    retrouve.current = false
    if (ouvert) {
      champ.current?.focus({ preventScroll: true })
      champ.current?.select()
      // Tout le formulaire si l'écran le peut, sinon les boutons sortent de sous le menu ; le champ l'emporte sur eux.
      formulaire.current?.scrollIntoView({ block: 'nearest' })
      gestes.current?.scrollIntoView({ block: 'nearest' })
      champ.current?.scrollIntoView({ block: 'nearest' })
    } else if (rendre.current) {
      rendre.current = false
      bouton.current?.focus({ preventScroll: true })
    }
  }, [ouvert])

  const ecrire = (nouveau: string | null) => {
    setTexte(nouveau)
    // Ouvert sans rien changer : rien à retenir.
    if (nouveau === null || nouveau === circuit.nom) enCours.delete(circuit.id)
    else enCours.set(circuit.id, nouveau)
  }
  const fermer = (message: string) => {
    rendre.current = true
    ecrire(null)
    setDit(typo(message))
  }
  const valider = (e: FormEvent) => {
    e.preventDefault()
    const saisi = nomPropre(texte ?? '', longueurDuNom(circuit.nom))
    if (saisi === '') return fermer(`Rien d’écrit : ce circuit s’appelle toujours « ${circuit.nom} ».`)
    useMagasin.getState().renommerCircuit(circuit, saisi)
    fermer(`Ce circuit s’appelle « ${saisi} ».${nomPartage(useMagasin.getState().favoris, circuit) ? ' Un autre circuit porte aussi ce nom : leur plan et leur taille les distinguent.' : ''}`)
  }

  return (
    <div className={retire ? 'nom-circuit efface' : 'nom-circuit'}>
      {ouvert ? (
        <form
          ref={formulaire}
          onSubmit={valider}
          onKeyDown={(e) => {
            if (e.key === 'Escape') fermer('')
          }}
        >
          <label htmlFor={id}>Nom du circuit</label>
          <input
            ref={champ}
            id={id}
            type="text"
            autoComplete="off"
            enterKeyHint="done"
            value={texte}
            // « Renommer » vient de donner le focus au champ : la touche Entrée encore enfoncée ne valide pas.
            onKeyDown={sansRepetition}
            aria-describedby={`${id}-aide`}
            onChange={(e) => ecrire(couperNom(e.target.value, longueurDuNom(circuit.nom)))}
          />
          <div ref={gestes} className="gestes-nom">
            <button type="submit" className="bouton principal">
              Enregistrer
            </button>
            <button type="button" className="bouton" onClick={() => fermer('')}>
              Annuler
            </button>
          </div>
          <p className="note" id={`${id}-aide`}>
            {typo('Le nom part aussi avec le lien du circuit : pas de nom d’enfant, par prudence.')}
          </p>
        </form>
      ) : (
        <button
          ref={bouton}
          type="button"
          className="bouton discret"
          aria-label={typo(`Renommer le circuit ${circuit.nom}`)}
          onKeyDown={sansRepetition}
          onClick={() => {
            setDit('')
            setTexte(circuit.nom)
          }}
        >
          <Icone nom="crayon" />
          Renommer
        </button>
      )}
      <p className="note dit-nom" role="status">
        {dit}
      </p>
    </div>
  )
}
