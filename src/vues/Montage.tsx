import { useEffect, useMemo, useRef, useState } from 'react'
import { emprise, type Circuit } from '../domaine/circuit'
import { consigne } from '../domaine/montage'
import { encoder } from '../domaine/partage'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'
import { Fete } from './Monte'
import { Picto } from './Picto'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

/** Deux appuis plus rapprochés que cela comptent pour un seul : un petit doigt tape souvent deux fois. */
const DELAI_DOUBLE_APPUI = 450

/** Guide pas à pas : une pièce à la fois, et on note celles qu'on ne trouve pas. */
export function Montage({ circuit, fermer }: { circuit: Circuit; fermer: () => void }) {
  const { cotes, marquage, marquerMonte, noterMontage, inventaire } = useMagasin()
  const fete = marquage?.id === circuit.id && marquage.sens === 'monte' ? marquage : null
  const vientDEtreMarque = Boolean(fete) && !fete?.annule
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const total = circuit.elements.length
  // Un montage commencé reprend où il en était : après une pause, un rechargement, ou le bouton retour.
  const [depart] = useState(() => {
    const garde = useMagasin.getState().enMontage
    return garde && garde.code === encoder(circuit) && garde.etape < total ? garde : null
  })
  const [etape, setEtape] = useState(depart?.etape ?? 0)
  const [absentes, setAbsentes] = useState<number[]>(depart?.absentes ?? [])
  // Chaque pièce passée est retenue sur l'appareil ; rien tant qu'aucune n'est posée.
  useEffect(() => {
    if (etape > 0 || depart) noterMontage(circuit, etape, absentes)
  }, [circuit, etape, absentes, depart, noterMontage])
  const grand = useMemo(() => {
    const e = emprise(circuit, cat, cotes.largeur)
    return Math.max(e.largeur, e.profondeur) > 1000
  }, [circuit, cat, cotes.largeur])
  const [dePres, setDePres] = useState(grand)
  // Aucun appui encore : le tout premier compte toujours, même juste après l'ouverture de la page.
  const dernierAppui = useRef(Number.NEGATIVE_INFINITY)
  /**
   * Instant du dernier « On l'a monté ! » : la page défile alors pour montrer la sortie, et ce qui
   * arrive sous le doigt n'obéit pas au second appui d'un doigt qui tape deux fois.
   */
  const dernierMarquage = useRef(Number.NEGATIVE_INFINITY)
  const vientDeDefiler = (instant: number) => instant - dernierMarquage.current < DELAI_DOUBLE_APPUI
  const fini = etape >= total
  // Un guide mené au bout n'est plus « en cours » : la prochaine fois, on repart de la première pièce.
  const quitter = () => {
    if (fini) noterMontage(circuit, null)
    fermer()
  }
  // Qui a reçu le circuit par lien n'a pas de caisse à corriger.
  const caisseConnue = Object.keys(inventaire).length > 0
  const piece = circuit.elements[etape]

  const manque = useMemo(() => {
    const m: Record<string, number> = {}
    for (const i of absentes) {
      const id = circuit.elements[i]?.piece
      if (id) m[id] = (m[id] ?? 0) + 1
    }
    return m
  }, [absentes, circuit])

  const avancer = (trouvee: boolean, instant: number) => {
    if (instant - dernierAppui.current < DELAI_DOUBLE_APPUI) return
    dernierAppui.current = instant
    if (!trouvee) setAbsentes((a) => [...a, etape])
    setEtape((e) => e + 1)
  }
  // Au bout du guide, la fête prend la place du bilan. La page défile alors juste ce qu'il
  // faut pour montrer la sortie et la fête (la fête d'abord si l'écran est petit) : si tout
  // était déjà à l'écran, rien ne bouge.
  const bilan = useRef<HTMLDivElement>(null)
  const sortie = useRef<HTMLButtonElement>(null)
  const etatFete = fete ? `monte-${fete.annule}` : ''
  useEffect(() => {
    if (!etatFete) return
    sortie.current?.scrollIntoView({ block: 'nearest' })
    bilan.current?.scrollIntoView({ block: 'nearest' })
  }, [etatFete])
  const rappel =
    absentes.length > 0
      ? typo(`Il manquait ${absentes.length} ${absentes.length > 1 ? 'pièces' : 'pièce'} : ${Object.entries(manque).map(([id, q]) => `${(cat.get(id)?.nom ?? id).toLowerCase()} × ${q}`).join(', ')}. Les trous restent entourés sur le plan.`)
      : undefined

  const reculer = () => {
    setAbsentes((a) => a.filter((i) => i !== etape - 1))
    setEtape((e) => Math.max(0, e - 1))
  }

  return (
    <section className="page fiche montage">
      <button type="button" className="retour" onClick={quitter}>
        <Icone nom="retour" />
        Quitter le montage
      </button>
      <h1>{typo(`On monte : ${circuit.nom}`)}</h1>

      <div className="tapis">
        <Plan2D
          circuit={circuit}
          cat={cat}
          largeur={cotes.largeur}
          titre={`Montage du circuit ${circuit.nom}`}
          etape={fini ? total : etape}
          dePres={dePres && !fini}
          absentes={fini ? absentes : undefined}
        />
      </div>
      {/* Les petits liens au-dessus de la consigne : sous les gros boutons, ils allongeaient la page et la faisaient défiler sous le doigt. */}
      {!fini && (
        <div className="liens-montage">
          {grand && (
            <button type="button" className="bouton discret" onClick={() => setDePres((d) => !d)}>
              {dePres ? 'Voir tout le circuit' : 'Voir de près'}
            </button>
          )}
          {/* Sa place est gardée dès la première pièce : en apparaissant, il ne pousse rien. */}
          <button type="button" className="bouton discret" style={etape > 0 ? undefined : { visibility: 'hidden' }} onClick={reculer}>
            Revenir d’une pièce
          </button>
        </div>
      )}

      {fini ? (
        <div className="bilan" ref={bilan}>
          {/* La fête prend la place du bilan, bravo ou pièces manquantes : un seul cadre, un seul train, une seule voix. */}
          <Fete circuit={circuit} rappel={rappel} />
          {!fete && (
            <div className={absentes.length > 0 ? 'avis alerte' : 'avis bravo'} role="status">
              {absentes.length === 0 ? (
                <>
                  <div className="defile" aria-hidden="true">
                    <Icone nom="locomotive" />
                  </div>
                  <h2>Circuit terminé, toutes les pièces y sont</h2>
                  <p>{typo('Fais rouler le train : s’il fait le tour sans dérailler, c’est gagné.')}</p>
                </>
              ) : (
                <>
                  <h2>
                    {typo(`Circuit terminé, mais il manque ${absentes.length} ${absentes.length > 1 ? 'pièces' : 'pièce'}`)}
                  </h2>
                  <ul className="liste-pieces">
                    {Object.entries(manque).map(([id, q]) => (
                      <li key={id}>
                        <Picto id={id} />
                        <strong>{q}</strong> {cat.get(id)?.nom ?? id}
                      </li>
                    ))}
                  </ul>
                  <p>
                    {typo(`Les trous sont entourés de pointillés sur le plan.${caisseConnue ? ' Corrigez la caisse dans « Mes rails ».' : ''}`)}
                  </p>
                  <p>{typo('Monté quand même ? Le drapeau est là pour le dire.')}</p>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="etape" role="status">
          <Picto id={piece?.piece ?? ''} sens={piece?.sens} />
          <div>
            <p className="rang">
              Pièce {etape + 1} sur {total}
            </p>
            <p className="consigne">{consigne(circuit, cat, etape)}</p>
          </div>
        </div>
      )}

      <div className={fini ? 'actions fin' : 'actions'}>
        {fini ? (
          <>
            {/* Une fois touché, le bouton reste à sa place, enfoncé et sans effet : un second appui ne fait rien. */}
            <button
              type="button"
              className={vientDEtreMarque ? 'bouton monte' : 'bouton monte principal'}
              aria-disabled={vientDEtreMarque || undefined}
              onClick={(e) => {
                // Le dernier « Pièce posée » ne doit pas, d'un double appui, marquer le circuit.
                if (vientDEtreMarque || e.timeStamp - dernierAppui.current < DELAI_DOUBLE_APPUI) return
                dernierMarquage.current = e.timeStamp
                marquerMonte(circuit)
              }}
            >
              <Icone nom={vientDEtreMarque ? 'pose' : 'drapeau'} />
              {typo('On l’a monté !')}
            </button>
            {/* Loin du gros bouton et discret tant que rien n'est dit : un appui à côté ne quitte pas le guide. */}
            <button
              type="button"
              ref={sortie}
              className={vientDEtreMarque ? 'bouton principal' : 'bouton discret'}
              onClick={(e) => {
                if (!vientDeDefiler(e.timeStamp)) quitter()
              }}
            >
              <Icone nom="retour" />
              Retour au circuit
            </button>
          </>
        ) : (
          <>
            <button type="button" className="bouton principal" onClick={(e) => avancer(true, e.timeStamp)}>
              <Icone nom="pose" />
              Pièce posée
            </button>
            <button type="button" className="bouton" onClick={(e) => avancer(false, e.timeStamp)}>
              <Icone nom="introuvable" />
              Je ne la trouve pas
            </button>
          </>
        )}
        {fini && etape > 0 && (
          <button
            type="button"
            className="bouton discret"
            onClick={(e) => {
              if (!vientDeDefiler(e.timeStamp)) reculer()
            }}
          >
            Revenir d’une pièce
          </button>
        )}
      </div>
    </section>
  )
}
