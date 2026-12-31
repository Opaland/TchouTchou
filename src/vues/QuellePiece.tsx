import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Catalogue } from '../domaine/circuit'
import { indexer, type Cotes, type Inventaire, type TypePiece } from '../domaine/pieces'
import { contour, estSimple, gabarits, LARGEUR_FEUILLE, lireMesure, reconnaitre, TROP_COURT, type Candidate, type Gabarit } from '../domaine/reconnaitre'
import { useMagasin } from '../etat/magasin'
import { viserSection } from '../etat/section'
import { cmJuste } from './cmJuste'
import { Picto } from './Picto'
import { typo } from './typo'
import '../styles/quelle-piece.css'

/** Le temps de finir de taper : « 1 », puis « 14 », ne sont pas encore la mesure. En millisecondes. */
const DELAI = 600

function direEcart(ecart: number): string {
  if (Math.round(ecart) === 0) return 'juste'
  return `votre mesure a ${cmJuste(Math.abs(ecart))} de ${ecart > 0 ? 'plus' : 'moins'}`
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

function GabaritCourbes({ cotes, cat, inventaire, ajouter }: { cotes: Cotes; cat: Catalogue; inventaire: Inventaire; ajouter: (p: TypePiece) => void }) {
  const toutes = useMemo(() => gabarits(cotes), [cotes])
  const tiennent = toutes.filter((g) => g.largeur <= LARGEUR_FEUILLE)
  const trop = toutes.filter((g) => g.largeur > LARGEUR_FEUILLE)
  useEffect(() => () => void delete document.documentElement.dataset.imprime, [])
  return (
    <div className="gabarit">
      <h3>Il tourne : le gabarit des courbes</h3>
      <p>{typo('Une courbe se reconnaît à son arrondi. Imprimez cette feuille, puis posez votre rail sur chaque dessin : le bon est celui qu’il couvre bord à bord, boutons à part.')}</p>
      <ul className="gabarit-apercu">
        {tiennent.map((g) => {
          const p = g.id === null ? undefined : cat.get(g.id)
          return (
            <li key={g.id ?? 'serree'}>
              <span className="gabarit-dessin">
                <Contour g={g} />
              </span>
              <span className="gabarit-nom">
                <strong>{ficheDe(g).nom}</strong>
                <small>{typo(ficheDe(g).aide)}</small>
                {p && <small>{dejaLa(inventaire[p.id] ?? 0)}</small>}
              </span>
              {p && (
                <button type="button" className="bouton" aria-label={typo(`Ajouter à la caisse : ${p.nom}`)} onClick={() => ajouter(p)}>
                  Ajouter
                </button>
              )}
            </li>
          )
        })}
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
          <p>{typo('Puis posez votre rail sur chaque dessin : le bon est celui qu’il couvre bord à bord, boutons à part.')}</p>
          {tiennent.map((g) => (
            <div key={g.id ?? 'serree'} className="gabarit-courbe">
              <p>
                <strong>{typo(`${ficheDe(g).nom} :`)}</strong> {typo(minuscule(ficheDe(g).aide))}
              </p>
              <Contour g={g} reel />
            </div>
          ))}
        </div>,
        document.body,
      )}
    </div>
  )
}

const dejaLa = (nombre: number) => (nombre > 0 ? `Déjà ${nombre} dans la caisse` : 'Pas encore dans la caisse')
const minuscule = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)

function Trouvee({ p, c, juste, nombre, ajouter }: { p: TypePiece; c: Candidate; juste: boolean; nombre: number; ajouter: () => void }) {
  return (
    <li>
      <Picto id={p.id} />
      <span className="quelle-nom">
        <strong>{p.nom}</strong>
        <small>{typo(`${p.aConfirmer ? 'environ ' : ''}${cmJuste(p.longueur!)}${juste && p.aConfirmer ? '' : `, ${direEcart(c.ecart)}`}`)}</small>
        <small>{dejaLa(nombre)}</small>
      </span>
      <button type="button" className="bouton" aria-label={typo(`${juste ? 'Ajouter à la caisse' : 'Ajouter quand même à la caisse'} : ${p.nom}`)} onClick={ajouter}>
        Ajouter{!juste && <span className="quelle-meme"> quand même</span>}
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
  const aller = useMagasin((m) => m.aller)
  const lue = lireMesure(pose, cat)
  const mm = lue?.mm ?? null
  const trouve = mm === null ? null : reconnaitre(mm, cat)
  const noms = trouve?.candidates.map((c) => cat.get(c.id)!.nom) ?? []
  const simples = trouve?.candidates.filter((c) => estSimple(cat.get(c.id)!)) ?? []
  const autres = trouve?.candidates.filter((c) => !estSimple(cat.get(c.id)!)) ?? []

  let mot = ''
  if (pose.trim() !== '') {
    if (mm === null) mot = 'Je ne lis pas cette mesure : écrivez un nombre de centimètres, par exemple 14,4.'
    else if (mm < TROP_COURT) mot = `${cmJuste(mm)}, c’est trop court pour un rail. Vérifiez la mesure.`
    else if (noms.length === 0) mot = `Aucun rail droit de l’application ne fait ${cmJuste(mm)}. Vérifiez la mesure, sans compter le bouton qui dépasse.`
    else if (!trouve!.juste) mot = `Aucun rail ne fait tout à fait ${cmJuste(mm)}. Il est peut-être d’une autre marque. ${noms.length > 1 ? 'Les plus proches' : 'Le plus proche'} : ${noms.join(', ')}.`
    else if (noms.length === 1) mot = `C’est sans doute : ${noms[0]}.`
    else mot = `${noms.length} pièces possibles : ${noms[0]}, et ${noms.length === 2 ? 'une autre' : `${noms.length - 1} autres`} à la suite. Regardez leur forme.`
    if (lue?.enMillimetres) mot = `J’ai compris des millimètres : ${pose.trim().replace(/\s*mm$/i, '')} mm font ${cmJuste(lue.mm)}. ${mot}`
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
            <label htmlFor="mesure-rail">Longueur du rail, en centimètres</label>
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
              cm
            </span>
          </form>
          <p className="quelle-mot" role="status">{typo(mot)}</p>
          {montrer && !trouve.juste && (
            <div className="avis alerte quelle-ecart">
              <p>{typo('Ne le mélangez pas avec vos autres rails : la boucle ne se refermerait plus comme sur le dessin. Si toute votre caisse est de cette marque, donnez plutôt ses mesures à l’application.')}</p>
              <button type="button" className="bouton" onClick={() => {
                viserSection('mesures')
                aller('reglages')
              }}>
                Voir les mesures dans Réglages
              </button>
            </div>
          )}
          {montrer && simples.length > 0 && liste(simples)}
          {montrer && autres.length > 0 && (
            <>
              {simples.length > 0 && <p>{typo('Ou l’une de celles-ci, qui se reconnaissent à leur dessin :')}</p>}
              {liste(autres)}
            </>
          )}
          <GabaritCourbes cotes={cotes} cat={cat} inventaire={inventaire} ajouter={ajouter} />
        </div>
      )}
    </details>
  )
}
