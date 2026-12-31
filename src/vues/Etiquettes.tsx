import { useEffect, useId, useMemo, useRef } from 'react'
import { BORD, BRISURE, ENTETE, FEUILLE, PIED, planche, type EtiquettePosee } from '../domaine/etiquettes'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { Icone } from './Icone'
import { Traits } from './Traits'
import { typo } from './typo'
import '../styles/etiquettes.css'

/** Un trait de crayon bien noir, en millimètres. */
const TRAIT = 0.6

/** Le corps le plus grand qui fait tenir ce texte dans `place`, en millimètres. */
const corps = (texte: string, place: number, max: number) => Math.min(max, place / (texte.length * 0.56))

function DessinCoupe({ e, haut }: { e: EtiquettePosee; haut: number }) {
  const id = useId()
  const { minX, maxX, minY, maxY } = e.dessin.boite
  const coupe = e.coupe!
  const zigzag = (x: number) => {
    const h = maxY - minY
    return `M${x} ${minY - 1}${Array.from({ length: 6 }, (_, i) => `L${x + (i % 2 ? 1.5 : -1.5)} ${minY + (h * (i + 0.5)) / 6}`).join('')}L${x} ${maxY + 1}`
  }
  return (
    <>
      {([[minX, BORD - minX], [maxX - coupe, BORD + coupe + BRISURE - (maxX - coupe)]] as const).map(([de, dx], i) => (
        <g key={i} transform={`translate(${dx} ${haut})`} data-morceau>
          <clipPath id={`${id}${i}`}>
            <rect x={de - (i === 0 ? 1 : 0)} y={minY - 1} width={coupe + 1} height={maxY - minY + 2} />
          </clipPath>
          <g clipPath={`url(#${id}${i})`}>
            <Traits formes={e.dessin.formes} trait={TRAIT} />
          </g>
          <path d={zigzag(i === 0 ? de + coupe : de)} fill="none" stroke="#000000" strokeWidth={TRAIT} strokeLinejoin="round" />
        </g>
      ))}
    </>
  )
}

function UneEtiquette({ e }: { e: EtiquettePosee }) {
  const { minX, maxX, minY, maxY } = e.dessin.boite
  const milieu = (e.hauteur - PIED) / 2
  const nombre = `× ${e.nombre}`
  const place = e.largeur - nombre.length * 6.2 - 10
  const detail = [e.mesure, e.coupe ? 'milieu retiré' : null, e.dessin.cote ? `dessin de côté${e.dessin.reduit ? ', réduit' : ''}` : e.dessin.reduit ? 'dessin réduit' : null].filter(Boolean).join(', ')
  return (
    <g data-etiquette={e.piece} transform={e.debout ? `translate(${e.x + e.hauteur} ${e.y}) rotate(90)` : `translate(${e.x} ${e.y})`}>
      <rect x={0.2} y={0.2} width={e.largeur - 0.4} height={e.hauteur - 0.4} rx={2} fill="#ffffff" stroke="#000000" strokeWidth={0.3} strokeDasharray="2.5 1.8" />
      {e.coupe ? (
        <DessinCoupe e={e} haut={milieu - (minY + maxY) / 2} />
      ) : (
        <g data-dessin transform={`translate(${e.largeur / 2 - (minX + maxX) / 2} ${milieu - (minY + maxY) / 2})`}>
          <Traits formes={e.dessin.formes} trait={TRAIT} />
        </g>
      )}
      <text x={4} y={e.hauteur - (detail ? 9 : 6)} fontSize={corps(e.nom, place, 6)} fontWeight={700}>
        {e.nom}
      </text>
      {detail && (
        <text x={4} y={e.hauteur - 4} fontSize={corps(detail, place, 3.6)}>
          {typo(detail)}
        </text>
      )}
      <text x={e.largeur - 4} y={e.hauteur - 4.5} textAnchor="end" fontSize={12} fontWeight={800}>
        {nombre}
      </text>
    </g>
  )
}

/** Dix centimètres pile : si la règle ne les mesure pas, l'imprimante a réduit la page. */
function Regle() {
  return (
    <g>
      <text x={0} y={6} fontSize={5.5} fontWeight={800}>
        Étiquettes pour les bacs de rails
      </text>
      <text x={0} y={11.5} fontSize={3.6}>
        {typo('Ce trait doit mesurer 10 cm sur votre règle. Sinon, réimprimez à 100 %, sans « Ajuster à la page ».')}
      </text>
      <path data-regle d={`M0.2 19H100.2${Array.from({ length: 11 }, (_, i) => `M${i * 10 + 0.2} ${i % 5 ? 17 : 15.5}V19`).join('')}`} fill="none" stroke="#000000" strokeWidth={0.4} />
      {[0, 5, 10].map((n) => (
        <text key={n} x={n * 10 + 0.2} y={22.8} fontSize={3.2} textAnchor={n ? 'middle' : 'start'}>
          {n}
        </text>
      ))}
      <path d={`M0 ${ENTETE - 1.5}H${FEUILLE.largeur}`} stroke="#000000" strokeWidth={0.2} />
    </g>
  )
}

/** Les étiquettes des bacs, à l'échelle 1 : ce qu'on voit à l'écran est ce qui sort de l'imprimante, feuille par feuille. */
export function Etiquettes({ fermer }: { fermer: () => void }) {
  const { inventaire, cotes } = useMagasin()
  const feuilles = useMemo(() => planche(inventaire, indexer(catalogue(cotes)), cotes.largeur), [inventaire, cotes])
  useRetour(true, fermer)
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [])
  const longues = feuilles.flat().some((e) => e.debout)
  return (
    <section className="page etiquettes">
      {/* Ces marges-là pour toute la feuille, le temps de cet écran : celles des autres impressions sont plus larges. */}
      <style>{'@page { size: portrait; margin: 8mm; }'}</style>
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Retour à mes rails
      </button>
      <h1 ref={titre} tabIndex={-1}>
        Étiquettes pour les bacs
      </h1>
      <p className="chapo">{typo('Chaque rail est dessiné à sa vraie taille, avec le nombre que compte la caisse. Collez l’étiquette sur le bac : l’enfant pose la pièce sur le dessin, et sait où la ranger.')}</p>
      <div className="actions">
        <button type="button" className="bouton principal" onClick={() => window.print()}>
          {feuilles.length > 1 ? typo(`Imprimer les ${feuilles.length} feuilles`) : 'Imprimer la feuille'}
        </button>
      </div>
      <p className="note">
        {typo('Dans la fenêtre d’impression, choisissez « 100 % » ou « Taille réelle ». La première feuille porte un trait de 10 cm pour le vérifier.')}
        {longues && typo(' Les rails les plus longs sont dessinés dans la hauteur de la feuille.')}
      </p>
      <p className="note">{typo('Les longueurs sont celles de vos rails. Les boutons, la hauteur des ponts et l’épaisseur du bois sont approchés.')}</p>
      <div className="etiquettes-feuilles">
        {feuilles.map((feuille, n) => (
          <div key={n} className="etiquettes-feuille">
            <svg viewBox={`0 0 ${FEUILLE.largeur} ${FEUILLE.hauteur}`} role="img" aria-label={typo(`Feuille ${n + 1} sur ${feuilles.length}${feuille.length ? ` : ${feuille.map((e) => `${e.nom}, ${e.nombre}`).join(' ; ')}` : ''}.`)}>
              {n === 0 && <Regle />}
              {feuille.map((e) => (
                <UneEtiquette key={e.piece} e={e} />
              ))}
            </svg>
          </div>
        ))}
      </div>
    </section>
  )
}
