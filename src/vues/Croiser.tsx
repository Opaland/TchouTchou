import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { avancerPartiel, type Catalogue, type Element } from '../domaine/circuit'
import { allureAuCroisement, avancerAuCroisement, croisement, enCircuit, placerAuCroisement, poseDuTrain, VEHICULES_PAR_TRAIN, type Croisement, type EtatCroisement, type Morceau } from '../domaine/croisement'
import { reculs } from '../domaine/materiel'
import { AIGUILLAGE_Y_A_CONFIRMER, catalogue, indexer, RANGEMENT, type Inventaire } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { BOIS, BORD_BOIS, ENCRE } from './couleurs'
import { ligne } from './formes'
import { Icone } from './Icone'
import { cm } from './Idees'
import { taille } from './PlanPiece'
import { combien } from './JeVeux'
import { direManque } from './manque'
import { useTrain } from './PlanAnime'
import { typo } from './typo'

/** Les deux trains se distinguent par leur couleur, et par leur toit : clair pour l'un, sombre pour l'autre. */
const TRAINS = [
  { nom: 'violet', caisse: '#7b3fb0', toit: '#ffffff' },
  { nom: 'jaune', caisse: '#f2c21a', toit: ENCRE },
] as const
const MINI = '#fff3a8'
const estMini = (e: Element) => e.piece === 'droite-54-trous' || e.piece === 'droite-54-tenons'

/** Un Y vu de dessus, bout étroit au milieu du croisement : `cote` vaut 1 à droite, -1 à gauche. */
function DessinY({ cote, demi }: { cote: 1 | -1; demi: number }) {
  const { entree, sortie, entraxe } = AIGUILLAGE_Y_A_CONFIRMER
  const x = cote * demi
  return (
    <g data-y={cote === 1 ? 'droite' : 'gauche'}>
      <path d={`M0 ${-entree / 2}L${x} ${-sortie / 2}V${sortie / 2}L0 ${entree / 2}Z`} fill={BOIS} stroke={BORD_BOIS} strokeWidth={4} strokeLinejoin="round" />
      {/* Deux voies, deux rainures chacune : celles du milieu se coupent. */}
      {[-1, 1].flatMap((voie) => [-1, 1].map((r) => <path key={`${voie}${r}`} d={`M0 ${r * 10}L${x} ${(voie * entraxe) / 2 + r * 10}`} stroke={BORD_BOIS} strokeOpacity={0.6} strokeWidth={5} />))}
    </g>
  )
}

/** Les rails du croisement. Ils ne bougent pas : redessinés ni par le train, ni par son bouton. */
function Voie({ c, cat, largeur }: { c: Croisement; cat: Catalogue; largeur: number }) {
  return (
    <g fill="none">
      {c.chemin.map(({ element, depart }, i) =>
        element ? (
          <g key={i} data-rail={element.piece}>
            <path d={ligne(depart, element, cat, 0, 1, 0)} stroke={estMini(element) ? ENCRE : BORD_BOIS} strokeWidth={largeur + (estMini(element) ? 10 : 4)} />
            <path d={ligne(depart, element, cat, 0.015, 0.985, 0)} stroke={estMini(element) ? MINI : BOIS} strokeWidth={largeur - 3} />
            {[-1, 1].map((s) => (
              <path key={s} d={ligne(depart, element, cat, 0.015, 0.985, s * largeur * 0.25)} stroke={BORD_BOIS} strokeOpacity={0.6} strokeWidth={5} />
            ))}
          </g>
        ) : null,
      )}
      <DessinY cote={-1} demi={c.demi} />
      <DessinY cote={1} demi={c.demi} />
    </g>
  )
}

const LONGS = [64, 48]

function place(c: Croisement, cat: Catalogue, distance: number): string {
  const p = poseDuTrain(c, cat, distance)
  return `translate(${p.x.toFixed(1)} ${(-p.y).toFixed(1)}) rotate(${(-p.cap).toFixed(1)})`
}

function Trains({ c, cat, depart, porte }: { c: Croisement; cat: Catalogue; depart: EtatCroisement; porte: RefObject<SVGGElement | null> }) {
  return (
    <g ref={porte} aria-hidden="true">
      {TRAINS.map((t, i) =>
        reculs(VEHICULES_PAR_TRAIN).map((recul, k) => (
          <g key={`${t.nom}${k}`} data-train={t.nom} transform={place(c, cat, depart.deux.trains[i]!.distance - recul)}>
            <rect x={-LONGS[k]! / 2} y={-16} width={LONGS[k]} height={32} rx={9} fill={t.caisse} stroke={ENCRE} strokeWidth={4} />
            {k === 0 && <rect x={-22} y={-9} width={24} height={18} rx={4} fill={t.toit} stroke={ENCRE} strokeWidth={2} />}
            {k === 0 && <circle cx={22} r={5} fill="#fff7c2" stroke={ENCRE} strokeWidth={2} />}
          </g>
        )),
      )}
    </g>
  )
}

interface Groupe {
  e: Element
  n: number
  /** Le milieu du groupe, où va son numéro sur le dessin. */
  x: number
  y: number
}

/** Les pièces d'une boucle, l'une après l'autre, les pareilles ensemble. */
function grouper(morceaux: Morceau[], cat: Catalogue): Groupe[] {
  const groupes: Array<{ e: Element; suite: Morceau[] }> = []
  for (const m of morceaux) {
    const e = m.element
    if (!e) continue
    const dernier = groupes.at(-1)
    if (dernier && dernier.e.piece === e.piece && dernier.e.sens === e.sens) dernier.suite.push(m)
    else groupes.push({ e, suite: [m] })
  }
  return groupes.map(({ e, suite }) => {
    // Au milieu d'un rail, jamais sur un joint : le numéro dit une pièce.
    const m = suite[Math.floor(suite.length / 2)]!
    const p = avancerPartiel(m.depart, e, cat, 0.5)
    return { e, n: suite.length, x: p.x, y: p.y }
  })
}

/** « 2 très grandes droites (24 cm chacune) », « 5 grandes courbes, vers la droite ». */
function direGroupe({ e, n }: Groupe, cat: Catalogue): string {
  if (e.sens) return `${combien(e.piece, n)}, vers la ${e.sens === 1 ? 'gauche' : 'droite'}`
  return `${combien(e.piece, n)} (${cm(cat.get(e.piece)?.longueur ?? 0)}${n > 1 ? ' chacune' : ''})`
}

/** Une boucle à monter : son dessin avec des numéros, et les pièces dans cet ordre. */
function Boucle({ c, cat, largeur, cote }: { c: Croisement; cat: Catalogue; largeur: number; cote: 'droite' | 'gauche' }) {
  const n = c.droite.length
  const groupes = grouper(cote === 'droite' ? c.chemin.slice(1, 1 + n) : c.chemin.slice(2 + n), cat)
  const b = boite(c, cat, largeur)
  const marge = 40
  const demi = Math.max(-b.x, b.x + b.largeur) + marge
  return (
    <>
      <figure>
        <svg viewBox={`${cote === 'droite' ? -30 : -demi} ${b.y - marge} ${demi + 30} ${b.profondeur + 2 * marge}`} role="img" aria-label={`La boucle de ${cote}, ses pièces numérotées dans l’ordre.`}>
          <Voie c={c} cat={cat} largeur={largeur} />
          {groupes.map((g, i) => (
            <g key={i} data-numero transform={`translate(${g.x.toFixed(1)} ${(-g.y).toFixed(1)})`}>
              <circle r={32} fill="#fff" stroke={ENCRE} strokeWidth={5} />
              <text textAnchor="middle" dominantBaseline="central" fontSize={42} fontWeight={800} fill={ENCRE}>
                {i + 1}
              </text>
            </g>
          ))}
        </svg>
      </figure>
      <ol>
        {groupes.map((g, i) => (
          <li key={i}>{typo(direGroupe(g, cat))}</li>
        ))}
      </ol>
    </>
  )
}

function boite(c: Croisement, cat: Catalogue, largeur: number) {
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity]
  for (let d = 0; d < c.tour; d += 20) {
    const p = poseDuTrain(c, cat, d)
    minX = Math.min(minX, p.x)
    maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y)
    maxY = Math.max(maxY, p.y)
  }
  const b = largeur / 2
  return { x: minX - b, y: -maxY - b, largeur: maxX - minX + largeur, profondeur: maxY - minY + largeur }
}

/** Le croisement et ses deux trains, de près et en entier : les deux dessins montrent le même instant. */
function Dessins({ c, cat, largeur, depart }: { c: Croisement; cat: Catalogue; largeur: number; depart: EtatCroisement }) {
  const { train, bouton } = useTrain(true, false, 'les trains')
  const roule = train?.roule ?? false
  const etat = useRef(depart)
  const pres = useRef<SVGGElement>(null)
  const entier = useRef<SVGGElement>(null)
  useEffect(() => {
    const placer = () => {
      const rangs = reculs(VEHICULES_PAR_TRAIN)
      for (const g of [pres.current, entier.current]) {
        TRAINS.forEach((_, i) => rangs.forEach((recul, k) => g?.children[i * rangs.length + k]?.setAttribute('transform', place(c, cat, etat.current.deux.trains[i]!.distance - recul))))
      }
    }
    placer()
    if (!roule) return
    let avant = performance.now()
    let image = requestAnimationFrame(function pas(t) {
      // Un onglet revenu au premier plan ne fait pas bondir les trains : `avancerDeuxTrains` borne l'image.
      etat.current = avancerAuCroisement(c, etat.current, allureAuCroisement(c, etat.current), (t - avant) / 1000)
      avant = t
      placer()
      image = requestAnimationFrame(pas)
    })
    return () => cancelAnimationFrame(image)
  }, [c, cat, roule])
  const b = boite(c, cat, largeur)
  const marge = 30
  return (
    <>
      <figure>
        <svg viewBox="-370 -130 740 260" role="img" aria-label={typo('Deux Y emboîtés par leur bout étroit, vus de dessus. De chaque côté, deux voies côte à côte.')}>
          <Voie c={c} cat={cat} largeur={largeur} />
          <Trains c={c} cat={cat} depart={depart} porte={pres} />
        </svg>
        <figcaption>
          <span>{typo('Chacun son tour : un train passe, l’autre attend. Chacun ressort sur l’autre voie.')}</span>
          {bouton}
        </figcaption>
      </figure>
      <figure>
        <svg viewBox={`${b.x - marge} ${b.y - marge} ${b.largeur + 2 * marge} ${b.profondeur + 2 * marge}`} role="img" aria-label="Le circuit entier, vu de dessus : une boucle à gauche des Y, une boucle à droite.">
          <Voie c={c} cat={cat} largeur={largeur} />
          <Trains c={c} cat={cat} depart={depart} porte={entier} />
        </svg>
        <figcaption>{typo(`Le circuit entier : ${taille(b.largeur, b.profondeur)}. Les mini-droites sont cernées de noir.`)}</figcaption>
      </figure>
    </>
  )
}

function ceQuiManque(besoin: Inventaire, inv: Inventaire): Inventaire {
  return Object.fromEntries(Object.entries(besoin).flatMap(([id, n]) => (n > (inv[id] ?? 0) ? [[id, n - (inv[id] ?? 0)]] : [])))
}

/** Deux Y tête-bêche entre deux boucles : les trains se croisent et changent de voie. */
export function Croiser() {
  const { cotes, inventaire, montrerCroiser, ouvrir } = useMagasin()
  useRetour(true, () => montrerCroiser(false))
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const c = useMemo(() => croisement(cat, inventaire), [cat, inventaire])
  const circuit = useMemo(() => c && enCircuit(c), [c])
  const depart = useMemo(() => c && placerAuCroisement(c), [c])

  return (
    <section className="page croiser">
      <button type="button" className="retour" onClick={() => montrerCroiser(false)}>
        <Icone nom="retour" />
        Retour
      </button>
      <h1>Croiser deux trains</h1>
      {!c || !circuit || !depart ? (
        <p className="avis">{typo('Avec les longueurs de vos rails, je n’ai pas trouvé de boucle qui revienne dans les Y.')}</p>
      ) : (
        <>
          <p className="chapo">{typo('Dans un Y, le train ne va pas tout droit : il change de côté. Ici, chaque train arrive aux Y par la voie du bas et ressort par la voie du haut.')}</p>
          <Dessins c={c} cat={cat} largeur={cotes.largeur} depart={depart} />
          <p className="manque">{typo(direManque(ceQuiManque(c.besoin, inventaire)))}</p>
          {/* La fiche mène au guide, au relief et à « Garder » : la même que parmi les idées. */}
          <div className="actions" data-carte={circuit.id}>
            <button type="button" className="bouton principal" onClick={() => ouvrir(circuit)}>
              <Icone nom="monter" />
              {typo('Le monter pièce par pièce')}
            </button>
          </div>
          <p className="note">{typo('Ce circuit n’a pas encore été monté en entier avec de vrais rails. L’écart entre les deux voies d’un Y a été relevé sur une photo.')}</p>
          <h2>{typo(`Les ${Object.values(c.besoin).reduce((s, n) => s + n, 0)} rails à sortir`)}</h2>
          <ul>
            {RANGEMENT.flatMap((r) => r.pieces).filter((id) => c.besoin[id]).map((id) => (
              <li key={id}>{typo(combien(id, c.besoin[id]!))}</li>
            ))}
          </ul>
          <h2>1. Les deux Y</h2>
          <p>{typo('Emboîtez-les par leur bout étroit : le Y à un bouton à gauche, le Y à deux boutons à droite.')}</p>
          <h2>2. La boucle de droite</h2>
          <p>{typo('En partant de la voie du haut. Sa mini-droite a deux creux : sans elle, la boucle ne s’emboîte pas dans le Y.')}</p>
          <Boucle c={c} cat={cat} largeur={cotes.largeur} cote="droite" />
          <h2>3. La boucle de gauche</h2>
          <p>{typo('En partant aussi de la voie du haut. Cette fois, la mini-droite a deux boutons.')}</p>
          <Boucle c={c} cat={cat} largeur={cotes.largeur} cote="gauche" />
        </>
      )}
    </section>
  )
}
