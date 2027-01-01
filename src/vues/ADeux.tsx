import '../styles/a-deux.css'
import { useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { PRENOM_MAX, PRENOMS_MIN, prenomsSaisis, quiFaitQuoi, type Role } from '../domaine/a-deux'
import { useEquipe } from '../etat/equipe'
import { Icone, type NomIcone } from './Icone'
import { typo } from './typo'

/** Qui ne lit pas encore reconnaît son rôle à son dessin : le plan, la pièce à poser, la loupe. */
const DESSINS: Record<Role['id'], NomIcone> = { navigateur: 'plan', conducteur: 'monter', chasseur: 'loupe' }
const CHAMPS = ['Premier prénom', 'Deuxième prénom', 'Troisième prénom']

/** À la pièce `numero` : chacun son prénom, son dessin et son rôle. Rien tant que personne ne joue les rôles. */
export function QuiFaitQuoi({ numero }: { numero: number }) {
  const { prenoms, actif } = useEquipe()
  const roles = actif ? quiFaitQuoi(prenoms, numero) : []
  const phrase = roles.map(({ role, prenom }) => `${prenom}, ${role.nom}`).join(' ; ')
  // Annoncé quand les rôles tournent, pas à chaque pièce : la zone ne change de texte qu'à ce moment-là.
  const [vu, setVu] = useState({ phrase, dit: '' })
  if (vu.phrase !== phrase) setVu({ phrase, dit: phrase && typo(`On change de rôle : ${phrase}.`) })
  if (!actif) return null
  return (
    <>
      <ul className="equipe" aria-label="Qui fait quoi">
        {roles.map(({ role, prenom }) => (
          <li key={role.id} data-role={role.id}>
            <Icone nom={DESSINS[role.id]} />
            <strong style={{ '--lettres': prenom.length } as CSSProperties}>{prenom}</strong>
            <span>{typo(role.nom)}</span>
            <small>{typo(role.fait)}</small>
          </li>
        ))}
      </ul>
      <p className="cache roles-annonce" role="status">
        {vu.dit}
      </p>
    </>
  )
}

/** Sous le guide, pour l'adulte : saisir deux ou trois prénoms, ou revenir au montage sans les rôles. */
export function ADeux({ commencer }: { commencer: () => void }) {
  const equipe = useEquipe()
  const [saisie, setSaisie] = useState(() => CHAMPS.map((_, i) => equipe.prenoms[i] ?? ''))
  const [manque, setManque] = useState(false)
  // Les prénoms changés ailleurs (un autre onglet, « Tout remettre à neuf ») passent dans les champs : « Jouer les rôles »
  // ne rapporte pas ceux qu'on vient d'effacer.
  const [suivis, setSuivis] = useState(equipe.prenoms)
  if (suivis !== equipe.prenoms) {
    setSuivis(equipe.prenoms)
    setSaisie(CHAMPS.map((_, i) => equipe.prenoms[i] ?? ''))
  }
  const volet = useRef<HTMLDetailsElement>(null)
  const refermer = () => {
    if (volet.current) volet.current.open = false
    commencer()
  }
  const valider = (e: FormEvent) => {
    e.preventDefault()
    if (prenomsSaisis(saisie).length < PRENOMS_MIN) return setManque(true)
    equipe.jouer(saisie)
    refermer()
  }
  return (
    <details className="a-deux" ref={volet}>
      <summary>{typo('Monter à deux ou à trois')}</summary>
      <form onSubmit={valider} noValidate>
        <p className="note">{typo('Chacun son rôle, et on change toutes les trois pièces. Les prénoms restent sur cet appareil.')}</p>
        {CHAMPS.map((nom, i) => (
          <label key={nom}>
            {nom}
            {i >= PRENOMS_MIN && ' (si vous êtes trois)'}
            <input
              type="text"
              autoComplete="off"
              maxLength={PRENOM_MAX}
              value={saisie[i]}
              onChange={(e) => {
                setSaisie(saisie.map((p, j) => (j === i ? e.target.value : p)))
                setManque(false)
              }}
            />
          </label>
        ))}
        {manque && (
          <p className="avis alerte" role="alert">
            Écrivez au moins deux prénoms.
          </p>
        )}
        <div className="actions">
          <button type="submit" className="bouton principal">
            Jouer les rôles
          </button>
          {equipe.actif && (
            <button
              type="button"
              className="bouton"
              onClick={() => {
                equipe.arreter()
                refermer()
              }}
            >
              Monter sans les rôles
            </button>
          )}
          {equipe.prenoms.length > 0 && (
            <button
              type="button"
              className="bouton discret"
              onClick={() => {
                equipe.effacer()
                setSaisie(CHAMPS.map(() => ''))
              }}
            >
              Effacer les prénoms
            </button>
          )}
        </div>
      </form>
    </details>
  )
}
