import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { Circuit } from '../domaine/circuit'
import { longueurDuNom, nomPartage } from '../domaine/nommer'
import { couperNom, nomPropre } from '../domaine/partage'
import { useMagasin } from '../etat/magasin'
import '../styles/nom-circuit.css'
import { sansRepetition } from './appui'
import { Icone } from './Icone'
import { typo } from './typo'

/**
 * « Renommer », pour un circuit gardé : sur sa carte de « Mes circuits » et sur sa fiche. Le champ garde ce qu'on tape ;
 * le nom ne change qu'à la validation. Vidé, le circuit garde le sien. Deux circuits peuvent porter le même nom, et cela se dit.
 * `retire` : il n'est plus gardé ; le bouton s'efface mais garde sa place, rien ne remonte sous le doigt.
 */
export function NomCircuit({ circuit, retire = false }: { circuit: Circuit; retire?: boolean }) {
  const [texte, setTexte] = useState<string | null>(null)
  const [dit, setDit] = useState('')
  const champ = useRef<HTMLInputElement>(null)
  const bouton = useRef<HTMLButtonElement>(null)
  const rendre = useRef(false)
  const id = useId()
  const ouvert = texte !== null && !retire
  useEffect(() => {
    if (ouvert) {
      champ.current?.focus({ preventScroll: true })
      champ.current?.select()
      champ.current?.scrollIntoView({ block: 'nearest' })
    } else if (rendre.current) {
      rendre.current = false
      bouton.current?.focus({ preventScroll: true })
    }
  }, [ouvert])

  const fermer = (message: string) => {
    rendre.current = true
    setTexte(null)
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
            onChange={(e) => setTexte(couperNom(e.target.value, longueurDuNom(circuit.nom)))}
          />
          <p className="note" id={`${id}-aide`}>
            {typo('Le nom part aussi avec le lien du circuit : pas de nom d’enfant, par prudence.')}
          </p>
          <div className="gestes-nom">
            <button type="submit" className="bouton principal">
              Enregistrer
            </button>
            <button type="button" className="bouton" onClick={() => fermer('')}>
              Annuler
            </button>
          </div>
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
