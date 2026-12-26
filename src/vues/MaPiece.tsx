import { useEffect, useId, useRef, useState } from 'react'
import {
  ajouterMeuble, dimensionValide, GENRES_MEUBLE, MEUBLE_MIN, MEUBLES_MAX, NOMS_MEUBLE, PIECE_MAX, PIECE_MIN,
  redimensionner, reglerMeuble, retirerMeuble, type Meuble, type Piece,
} from '../domaine/piece'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'
import { PictoMeuble } from './PictoMeuble'
import { cadrage, cmEntier, DessinMeuble, Sol, taille } from './PlanPiece'

/** Texte tapé en centimètres → millimètres, ou `null` si ce n'est pas (encore) une mesure. */
function lire(texte: string): number | null {
  const v = Number(texte.replace(',', '.'))
  return texte.trim() !== '' && Number.isFinite(v) ? Math.round(v * 10) : null
}

function ecrire(mm: number): string {
  return String(Math.round(mm) / 10).replace('.', ',')
}

/**
 * Champ en centimètres. Il garde le texte tel qu'il est tapé : un chiffre isolé
 * (« 2 » avant « 200 ») n'est pas encore une mesure, il ne doit pas être effacé.
 * Seule une valeur entre `min` et `max` est retenue.
 */
function ChampCm({ nom, valeur, min, max, definir }: { nom: string; valeur: number; min: number; max: number; definir: (mm: number) => void }) {
  const id = useId()
  const [texte, setTexte] = useState(ecrire(valeur))
  const [suivie, setSuivie] = useState(valeur)
  // La valeur a changé ailleurs (glissé sur le plan, flèches) : le champ la reprend.
  if (valeur !== suivie) {
    setSuivie(valeur)
    if (lire(texte) !== valeur) setTexte(ecrire(valeur))
  }
  const lu = lire(texte)
  const faux = lu === null || lu < min || lu > max
  return (
    <div className="champ-cm">
      <label htmlFor={id}>{nom}</label>
      <span className="saisie">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={texte}
          aria-invalid={faux || undefined}
          aria-describedby={faux ? `${id}-aide` : undefined}
          onChange={(e) => {
            setTexte(e.target.value)
            const v = lire(e.target.value)
            if (v !== null && v >= min && v <= max) definir(v)
          }}
        />
        cm
      </span>
      {faux && (
        <small id={`${id}-aide`} role="status">
          Entre {ecrire(min)} et {ecrire(max)} cm.
        </small>
      )}
    </div>
  )
}

/** Le plan à l'échelle : on y fait glisser les meubles, au doigt ou à la souris, ou avec les flèches. */
function PlanMeubles({ piece, choisi, choisir, definir }: { piece: Piece; choisi: string | null; choisir: (id: string) => void; definir: (p: Piece) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const glisse = useRef<{ id: string; dx: number; dy: number } | null>(null)
  const [pxParMm, setPxParMm] = useState(0.1)
  const { largeur: W, profondeur: H } = piece
  const marge = Math.max(W, H) / 60

  useEffect(() => {
    const el = svg.current
    if (!el) return
    const mesurer = () => {
      const m = el.getScreenCTM()
      if (m && m.a > 0) setPxParMm(m.a)
    }
    mesurer()
    const o = new ResizeObserver(mesurer)
    o.observe(el)
    return () => o.disconnect()
  }, [W, H])

  // Chrome ignore `touch-action` sur un élément intérieur d'un SVG : sans ceci, le doigt posé sur un
  // meuble ferait défiler la page et le glissé serait annulé. Ailleurs sur le plan, la page défile.
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const retenir = (e: TouchEvent) => {
      if (e.target instanceof Element && e.target.closest('.meuble')) e.preventDefault()
    }
    el.addEventListener('touchstart', retenir, { passive: false })
    return () => el.removeEventListener('touchstart', retenir)
  }, [])

  const versPlan = (e: React.PointerEvent) => {
    const m = svg.current?.getScreenCTM()
    return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : null
  }
  const auCentimetre = (mm: number) => Math.round(mm / 10) * 10

  return (
    <svg ref={svg} className="plan-piece editable" style={cadrage(piece)} viewBox={`${-marge} ${-marge} ${W + 2 * marge} ${H + 2 * marge}`} role="group" aria-label={`Plan de la pièce, ${taille(W, H)}`}>
      <Sol piece={piece} grille />
      {piece.meubles.map((m) => {
        // Une cible d'au moins 44 px, même pour un petit meuble dans une grande pièce.
        const cible = 44 / pxParMm
        const l = Math.max(m.largeur, cible)
        const p = Math.max(m.profondeur, cible)
        return (
          <g
            key={m.id}
            className="meuble"
            role="button"
            tabIndex={0}
            aria-pressed={choisi === m.id}
            aria-label={`${NOMS_MEUBLE[m.genre]}, ${taille(m.largeur, m.profondeur)}. Glissez-le, ou déplacez-le avec les flèches.`}
            data-meuble={m.id}
            data-x={m.x}
            data-y={m.y}
            onFocus={() => choisir(m.id)}
            onPointerDown={(e) => {
              const pt = versPlan(e)
              if (!pt) return
              e.currentTarget.setPointerCapture(e.pointerId)
              glisse.current = { id: m.id, dx: pt.x - m.x, dy: pt.y - m.y }
              choisir(m.id)
            }}
            onPointerMove={(e) => {
              const g = glisse.current
              const pt = versPlan(e)
              if (!g || g.id !== m.id || !pt) return
              definir(reglerMeuble(piece, m.id, { x: auCentimetre(pt.x - g.dx), y: auCentimetre(pt.y - g.dy) }))
            }}
            onPointerUp={() => (glisse.current = null)}
            onPointerCancel={() => (glisse.current = null)}
            onKeyDown={(e) => {
              const pas = e.shiftKey ? 10 : 50
              const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key]
              if (!d) return
              e.preventDefault()
              definir(reglerMeuble(piece, m.id, { x: m.x + d[0]!, y: m.y + d[1]! }))
            }}
          >
            <rect x={m.x + m.largeur / 2 - l / 2} y={m.y + m.profondeur / 2 - p / 2} width={l} height={p} fill="transparent" />
            <DessinMeuble meuble={m} choisi={choisi === m.id} />
          </g>
        )
      })}
    </svg>
  )
}

function ReglageMeuble({ piece, meuble, definir }: { piece: Piece; meuble: Meuble; definir: (p: Piece) => void }) {
  const regler = (r: Parameters<typeof reglerMeuble>[2]) => definir(reglerMeuble(piece, meuble.id, r))
  const nom = NOMS_MEUBLE[meuble.genre]
  return (
    <fieldset className="espace reglage-meuble">
      <legend>
        <PictoMeuble genre={meuble.genre} /> {nom}
      </legend>
      <ChampCm nom="Largeur du meuble" valeur={meuble.largeur} min={MEUBLE_MIN} max={piece.largeur} definir={(largeur) => regler({ largeur })} />
      <ChampCm nom="Longueur du meuble" valeur={meuble.profondeur} min={MEUBLE_MIN} max={piece.profondeur} definir={(profondeur) => regler({ profondeur })} />
      <ChampCm nom="Distance au mur de gauche" valeur={meuble.x} min={0} max={piece.largeur - meuble.largeur} definir={(x) => regler({ x })} />
      <ChampCm nom="Distance au mur du haut" valeur={meuble.y} min={0} max={piece.profondeur - meuble.profondeur} definir={(y) => regler({ y })} />
      <div className="actions">
        <button type="button" className="bouton" onClick={() => regler({ largeur: meuble.profondeur, profondeur: meuble.largeur })}>
          Tourner
        </button>
        <button type="button" className="bouton" onClick={() => definir(retirerMeuble(piece, meuble.id))}>
          Retirer ce meuble
        </button>
      </div>
    </fieldset>
  )
}

/** Écran « Ma pièce » : ses dimensions, puis les meubles posés dessus. */
export function MaPiece({ fermer }: { fermer: () => void }) {
  const { piece, definirPiece } = useMagasin()
  const [texte, setTexte] = useState({
    largeur: piece ? ecrire(piece.largeur) : '',
    profondeur: piece ? ecrire(piece.profondeur) : '',
  })
  const [choisi, setChoisi] = useState<string | null>(null)
  const id = useId()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const changer = (cle: 'largeur' | 'profondeur', valeur: string) => {
    const suite = { ...texte, [cle]: valeur }
    setTexte(suite)
    const largeur = lire(suite.largeur)
    const profondeur = lire(suite.profondeur)
    if (!dimensionValide(largeur) || !dimensionValide(profondeur)) return
    definirPiece(piece ? redimensionner(piece, largeur, profondeur) : { largeur, profondeur, meubles: [] })
  }
  const incomplet = !dimensionValide(lire(texte.largeur)) || !dimensionValide(lire(texte.profondeur))
  const vide = texte.largeur.trim() === '' && texte.profondeur.trim() === ''
  const meuble = piece?.meubles.find((m) => m.id === choisi) ?? null
  const plein = (piece?.meubles.length ?? 0) >= MEUBLES_MAX

  return (
    <section className="page ma-piece">
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Retour aux idées
      </button>
      <h1>Ma pièce</h1>
      <p className="chapo">Dessinez la pièce et ce qui gêne : les circuits proposés y tiendront.</p>

      <fieldset className="espace">
        <legend>Taille de la pièce</legend>
        {(['largeur', 'profondeur'] as const).map((cle) => (
          <div key={cle} className="mesure">
            <label htmlFor={`${id}-${cle}`}>{cle === 'largeur' ? 'Largeur' : 'Longueur'}</label>
            <input id={`${id}-${cle}`} type="text" inputMode="decimal" value={texte[cle]} onChange={(e) => changer(cle, e.target.value)} />
            <span>cm</span>
          </div>
        ))}
        {incomplet && !(vide && !piece) && (
          <p className="note" role="status">
            Indiquez les deux mesures, entre {PIECE_MIN / 10} cm et {PIECE_MAX / 1000} m.{' '}
            {piece ? `En attendant, la pièce reste à ${taille(piece.largeur, piece.profondeur)}.` : 'En attendant, les circuits ne sont pas limités.'}
          </p>
        )}
      </fieldset>

      {piece && (
        <>
          <div className="cadre-piece">
            <PlanMeubles piece={piece} choisi={choisi} choisir={setChoisi} definir={definirPiece} />
          </div>
          <p className="note">Un carreau = 50 cm. Faites glisser un meuble pour le déplacer.</p>

          <h2 id={`${id}-ajout`}>Ajouter un meuble</h2>
          <div className="ajout-meuble" role="group" aria-labelledby={`${id}-ajout`}>
            {GENRES_MEUBLE.map((g) => (
              <button
                key={g}
                type="button"
                className="bouton"
                disabled={plein}
                aria-label={`Ajouter : ${NOMS_MEUBLE[g]}`}
                onClick={() => {
                  const suite = ajouterMeuble(piece, g)
                  definirPiece(suite)
                  setChoisi(suite.meubles[suite.meubles.length - 1]?.id ?? null)
                }}
              >
                <PictoMeuble genre={g} />
                {NOMS_MEUBLE[g]}
              </button>
            ))}
          </div>
          {plein && <p className="note" role="status">{MEUBLES_MAX} meubles au plus : retirez-en un pour en ajouter.</p>}

          {piece.meubles.length > 0 && <h2 id={`${id}-poses`}>Meubles posés</h2>}
          {piece.meubles.length > 0 && (
            <ul className="meubles" aria-labelledby={`${id}-poses`}>
              {piece.meubles.map((m) => (
                <li key={m.id}>
                  <button type="button" className="bouton" aria-pressed={choisi === m.id} onClick={() => setChoisi(m.id)}>
                    <PictoMeuble genre={m.genre} />
                    {NOMS_MEUBLE[m.genre]}, {cmEntier(m.largeur)} × {cmEntier(m.profondeur)}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {meuble && <ReglageMeuble key={meuble.id} piece={piece} meuble={meuble} definir={definirPiece} />}
        </>
      )}

      <div className="actions">
        <button type="button" className="bouton principal" onClick={fermer}>
          Voir les circuits
        </button>
        {piece && (
          <button
            type="button"
            className="bouton discret"
            onClick={() => {
              definirPiece(null)
              setTexte({ largeur: '', profondeur: '' })
              setChoisi(null)
            }}
          >
            Effacer la pièce
          </button>
        )}
      </div>
    </section>
  )
}
