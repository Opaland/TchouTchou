import '../styles/profils.css'
import { COULEURS, type CouleurProfil } from '../domaine/profils'
import { useMagasin } from '../etat/magasin'
import { oublierPlace } from '../etat/place'
import { DessinLoco } from './DessinLoco'
import { typo } from './typo'

/** La locomotive d'un profil, dans sa couleur, et son nom : on la reconnaît sans lire. */
function Loco({ couleur }: { couleur: CouleurProfil }) {
  const { nom, teinte } = COULEURS.find((c) => c.id === couleur)!
  return (
    <>
      <DessinLoco modele="electrique" couleur={teinte} />
      {nom}
    </>
  )
}

/** En tête de « Mes circuits », pour l'enfant : toucher sa locomotive. Rien tant que la famille n'a pas créé de profil. */
export function QuiJoue() {
  const { profils, profil, choisirProfil } = useMagasin()
  if (profils.length === 0) return null
  return (
    <div className="qui-joue" role="group" aria-label="Qui joue ?">
      {profils.map((p) => (
        <button key={p} type="button" className="bouton" aria-pressed={profil === p} onClick={() => choisirProfil(p)}>
          <Loco couleur={p} />
        </button>
      ))}
      <button type="button" className="bouton" aria-pressed={profil === null} onClick={() => choisirProfil(null)}>
        Tout le monde
      </button>
    </div>
  )
}

/**
 * Là où l'on garde un circuit, hors de « Mes circuits » : la pastille du profil qui joue, qui reste d'une visite à l'autre.
 * La toucher mène au choix. Rien pour « Tout le monde ». `avant` : refermer ce qui ne se referme pas tout seul.
 */
export function ReperProfil({ avant }: { avant?: () => void }) {
  const { profil, aller } = useMagasin()
  const couleur = COULEURS.find((c) => c.id === profil)
  if (!couleur) return null
  return (
    <button
      type="button"
      className="repere-profil"
      aria-label={`Profil actif : ${couleur.nom}. Changer de profil`}
      onClick={() => {
        avant?.()
        // Le choix est en haut de la liste : on n'y revient pas à la place d'avant.
        oublierPlace()
        aller('favoris')
      }}
    >
      <span style={{ background: couleur.teinte }} />
    </button>
  )
}

/** Dans les Réglages, pour l'adulte : une locomotive de couleur par enfant. */
export function ProfilsParEnfant() {
  const { profils, definirProfil } = useMagasin()
  return (
    <div className="profils-reglage">
      <p id="aide-profils">
        {typo(
          'Pour des frères et sœurs : touchez une couleur de locomotive par enfant. Dans « Mes circuits », chacun touche la sienne et retrouve les circuits qu’il garde. Ni prénom ni photo. Retirer un profil ne retire aucun circuit.',
        )}
      </p>
      <div className="qui-joue" role="group" aria-label="Les profils" aria-describedby="aide-profils">
        {COULEURS.map(({ id }) => (
          <button key={id} type="button" className="bouton" aria-pressed={profils.includes(id)} onClick={() => definirProfil(id, !profils.includes(id))}>
            <Loco couleur={id} />
          </button>
        ))}
      </div>
    </div>
  )
}
