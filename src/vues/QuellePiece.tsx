import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { indexer, type Cotes, type Inventaire, type TypePiece } from '../domaine/pieces'
import { contour, estSimple, gabarits, LARGEUR_FEUILLE, lireMm, reconnaitre, type Candidate, type Gabarit } from '../domaine/reconnaitre'
import { Picto } from './Picto'
import { typo } from './typo'
import '../styles/quelle-piece.css'

/** Le temps de finir de taper : « 1 », puis « 14 », ne sont pas encore la mesure. En millisecondes. */
const DELAI = 600
/** En dessous, aucun rail : la mesure est sans doute en centimètres. */
const TROP_COURT = 30

const mmDits = (n: number) => `${String(n).replace('.', ',')}\u00a0mm`

function direEcart(ecart: number): string {
  if (ecart === 0) return 'juste'
  return `votre mesure a ${mmDits(Math.abs(ecart))} de ${ecart > 0 ? 'plus' : 'moins'}`
}

const FICHE_COURBE: Record<string, { nom: string; aide: string }> = {
  'courbe-grande': { nom: 'Grande courbe', aide: 'Il en faut huit pour faire un rond.' },
  'courbe-petite': { nom: 'Petite courbe', aide: 'Le même arrondi que la grande, en deux fois plus court.' },
  serree: { nom: 'Courbe serrée', aide: 'D’une autre marque, bien plus arrondie. L’application ne la connaît pas : ne la comptez pas comme une petite courbe.' },
}
const ficheDe = (g: Gabarit) => FICHE_COURBE[g.id ?? 'serree']!

/** Le contour d'une courbe. `reel` : une unité du dessin vaut un millimètre sur le papier. */
function Contour({ g, reel = false }: { g: Gabarit; reel?: boolean }) {
  const marge = 1
  const [l, h] = [g.largeur + 2 * marge, g.hauteur + 2 * marge]
  return (
    <svg viewBox={`${-marge} ${-marge} ${l} ${h}`} {...(reel ? { width: `${l.toFixed(2)}mm`, height: `${h.toFixed(2)}mm` } : { style: { width: `${(l / (LARGEUR_FEUILLE + 2)) * 60}%` } })} aria-hidden="true">
      <path d={contour(g)} />
    </svg>
  )
}

/** Imprime le gabarit seul, sans la page qui est à l'écran. */
function imprimer() {
  const page = document.documentElement
  page.dataset.imprime = 'gabarit'
  window.addEventListener('afterprint', () => delete page.dataset.imprime, { once: true })
  window.print()
}

function GabaritCourbes({ cotes }: { cotes: Cotes }) {
  const toutes = useMemo(() => gabarits(cotes), [cotes])
  const tiennent = toutes.filter((g) => g.largeur <= LARGEUR_FEUILLE)
  const trop = toutes.filter((g) => g.largeur > LARGEUR_FEUILLE)
  useEffect(() => () => void delete document.documentElement.dataset.imprime, [])
  return (
    <div className="gabarit">
      <h3>Il tourne : le gabarit des courbes</h3>
      <p>{typo('Une courbe se reconnaît à son arrondi. Imprimez cette feuille, puis posez votre rail sur chaque dessin : le bon est celui qu’il couvre bord à bord, boutons à part.')}</p>
      <ul className="gabarit-apercu">
        {tiennent.map((g) => (
          <li key={g.id ?? 'serree'}>
            <Contour g={g} />
            <span>
              <strong>{ficheDe(g).nom}</strong>
              <small>{typo(ficheDe(g).aide)}</small>
            </span>
          </li>
        ))}
      </ul>
      {trop.length > 0 && <p className="note">{typo(`Avec vos mesures, ${trop.map((g) => ficheDe(g).nom.toLowerCase()).join(' et ')} : le dessin ne tient pas sur une feuille.`)}</p>}
      <div className="actions">
        <button type="button" className="bouton" onClick={imprimer}>
          Imprimer le gabarit
        </button>
      </div>
      <p className="note">{typo('À l’écran, ces dessins ne sont pas à taille réelle. À l’impression, choisissez « Taille réelle » ou 100 %.')}</p>
      {createPortal(
        <div className="gabarit-feuille">
          <p className="gabarit-titre">{typo('TchouTchou : le gabarit des courbes')}</p>
          <p>{typo('D’abord, vérifiez à la règle : ce trait doit faire 10 cm. Sinon, réimprimez en « Taille réelle » ou à 100 %.')}</p>
          <svg className="gabarit-regle" viewBox="-1 0 102 6" width="102mm" height="6mm" aria-hidden="true">
            <path d="M0 0V6M0 3H100M100 0V6M50 1.5V4.5" />
          </svg>
          {tiennent.map((g) => (
            <div key={g.id ?? 'serree'} className="gabarit-courbe">
              <p>
                <strong>{ficheDe(g).nom}</strong> {typo(ficheDe(g).aide)}
              </p>
              <Contour g={g} reel />
            </div>
          ))}
          <p>{typo('Posez le rail sur chaque dessin : le bon est celui qu’il couvre bord à bord, boutons à part.')}</p>
        </div>,
        document.body,
      )}
    </div>
  )
}

function Trouvee({ p, c, juste, nombre, ajouter }: { p: TypePiece; c: Candidate; juste: boolean; nombre: number; ajouter: () => void }) {
  return (
    <li>
      <Picto id={p.id} />
      <span className="quelle-nom">
        <strong>{p.nom}</strong>
        <small>{typo(`${p.aConfirmer ? 'environ ' : ''}${mmDits(p.longueur!)}${juste && p.aConfirmer ? '' : `, ${direEcart(c.ecart)}`}`)}</small>
        <small>{nombre > 0 ? `Déjà ${nombre} dans la caisse` : 'Pas encore dans la caisse'}</small>
      </span>
      <button type="button" className="bouton" aria-label={typo(`Ajouter à la caisse : ${p.nom}`)} onClick={ajouter}>
        Ajouter
      </button>
    </li>
  )
}

/**
 * « Quelle est cette pièce ? » : une longueur à la règle donne la pièce, et une courbe se pose sur un gabarit.
 * `ajouter` compte la pièce comme le « + » de sa ligne, et l'annonce de même.
 */
export function QuellePiece({ pieces, cotes, inventaire, ajouter }: { pieces: TypePiece[]; cotes: Cotes; inventaire: Inventaire; ajouter: (p: TypePiece) => void }) {
  const cat = useMemo(() => indexer(pieces), [pieces])
  const [ouvert, setOuvert] = useState(false)
  // Le champ garde ce qui est tapé, quoi que ce soit ; seul le texte posé est lu.
  const [texte, setTexte] = useState('')
  const [pose, setPose] = useState('')
  const delai = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(delai.current), [])
  const mm = lireMm(pose)
  const trouve = mm === null ? null : reconnaitre(mm, cat)
  const noms = trouve?.candidates.map((c) => cat.get(c.id)!.nom) ?? []
  const simples = trouve?.candidates.filter((c) => estSimple(cat.get(c.id)!)) ?? []
  const autres = trouve?.candidates.filter((c) => !estSimple(cat.get(c.id)!)) ?? []

  let mot = ''
  if (pose.trim() !== '') {
    if (mm === null) mot = 'Je ne lis pas cette mesure : écrivez un nombre de millimètres, par exemple 144.'
    else if (mm < TROP_COURT) mot = `${mmDits(mm)}, c’est trop court pour un rail. La mesure est-elle en centimètres ? 14 cm font 140 mm.`
    else if (noms.length === 0) mot = `Aucun rail droit de l’application ne fait ${mmDits(mm)}. Vérifiez la mesure, sans compter le bouton qui dépasse.`
    else if (!trouve!.juste) mot = `Aucun rail ne fait tout à fait ${mmDits(mm)}. Il est peut-être d’une autre marque. ${noms.length > 1 ? 'Les plus proches' : 'Le plus proche'} : ${noms.join(', ')}.`
    else if (noms.length === 1) mot = `C’est sans doute : ${noms[0]}.`
    else mot = `${noms.length} pièces possibles : regardez leur forme.`
  }
  const montrer = trouve !== null && mm !== null && mm >= TROP_COURT && noms.length > 0
  const liste = (candidates: Candidate[]) => (
    <ul className="quelle-liste">
      {candidates.map((c) => {
        const p = cat.get(c.id)!
        return <Trouvee key={c.id} p={p} c={c} juste={trouve!.juste} nombre={inventaire[c.id] ?? 0} ajouter={() => ajouter(p)} />
      })}
    </ul>
  )

  return (
    <details className="autres quelle-piece" onToggle={(e) => setOuvert(e.currentTarget.open)}>
      <summary>{typo('Quelle est cette pièce ?')}</summary>
      {ouvert && (
        <div className="quelle-corps">
          <h3>Il est droit : sa longueur</h3>
          <form
            className="quelle-mesure"
            onSubmit={(e) => {
              e.preventDefault()
              window.clearTimeout(delai.current)
              setPose(texte)
            }}
          >
            <label htmlFor="mesure-rail">Longueur du rail, en millimètres</label>
            <small id="aide-mesure-rail">{typo('À la règle, d’un bout à l’autre du bois, sans le bouton qui dépasse.')}</small>
            <span className="saisie">
              <input
                id="mesure-rail"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-describedby="aide-mesure-rail"
                value={texte}
                onChange={(e) => {
                  const t = e.target.value
                  setTexte(t)
                  window.clearTimeout(delai.current)
                  delai.current = window.setTimeout(() => setPose(t), DELAI)
                }}
              />
              mm
            </span>
          </form>
          <p className="quelle-mot" role="status">{typo(mot)}</p>
          {montrer && simples.length > 0 && liste(simples)}
          {montrer && autres.length > 0 && (
            <>
              {simples.length > 0 && <p>{typo('Ou l’une de celles-ci, qui se reconnaissent à leur dessin :')}</p>}
              {liste(autres)}
            </>
          )}
          <GabaritCourbes cotes={cotes} />
        </div>
      )}
    </details>
  )
}
