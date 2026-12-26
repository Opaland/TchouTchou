import { useMemo, useRef, useState } from 'react'
import { emprise, type Circuit } from '../domaine/circuit'
import { consigne } from '../domaine/montage'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'
import { Fete } from './Monte'
import { Picto } from './Picto'
import { Plan2D } from './Plan2D'

/** Deux appuis plus rapprochés que cela comptent pour un seul : un petit doigt tape souvent deux fois. */
const DELAI_DOUBLE_APPUI = 450

/** Guide pas à pas : une pièce à la fois, et on note celles qu'on ne trouve pas. */
export function Montage({ circuit, fermer }: { circuit: Circuit; fermer: () => void }) {
  const { cotes, marquage, marquerMonte } = useMagasin()
  const fete = marquage?.id === circuit.id && marquage.sens === 'monte' ? marquage : null
  const vientDEtreMarque = Boolean(fete) && !fete?.annule
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const [etape, setEtape] = useState(0)
  const [absentes, setAbsentes] = useState<number[]>([])
  const grand = useMemo(() => {
    const e = emprise(circuit, cat, cotes.largeur)
    return Math.max(e.largeur, e.profondeur) > 1000
  }, [circuit, cat, cotes.largeur])
  const [dePres, setDePres] = useState(grand)
  // Aucun appui encore : le tout premier compte toujours, même juste après l'ouverture de la page.
  const dernierAppui = useRef(Number.NEGATIVE_INFINITY)
  const total = circuit.elements.length
  const fini = etape >= total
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
  const reculer = () => {
    setAbsentes((a) => a.filter((i) => i !== etape - 1))
    setEtape((e) => Math.max(0, e - 1))
  }

  return (
    <section className="page fiche montage">
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Quitter le montage
      </button>
      <h1>On monte : {circuit.nom}</h1>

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
      {grand && !fini && (
        <button type="button" className="bouton discret" onClick={() => setDePres((d) => !d)}>
          {dePres ? 'Voir tout le circuit' : 'Voir de près'}
        </button>
      )}

      {fini ? (
        <div className="bilan">
          {/* La fête arrive au-dessus du bouton, jamais sous le doigt, et prend la place du bravo : un seul train. */}
          <Fete circuit={circuit} montrer />
          {(absentes.length > 0 || !fete) && (
            <div className={absentes.length > 0 ? 'avis alerte' : 'avis bravo'} role="status">
              {absentes.length === 0 ? (
                <>
                  <div className="defile" aria-hidden="true">
                    <Icone nom="locomotive" />
                  </div>
                  <h2>Circuit terminé, toutes les pièces y sont</h2>
                  <p>Faites rouler le train : s’il fait le tour sans dérailler, c’est gagné.</p>
                </>
              ) : (
                <>
                  <h2>
                    Circuit terminé, mais il manque {absentes.length} {absentes.length > 1 ? 'pièces' : 'pièce'}
                  </h2>
                  <ul className="liste-pieces">
                    {Object.entries(manque).map(([id, q]) => (
                      <li key={id}>
                        <Picto id={id} />
                        <strong>{q}</strong> {cat.get(id)?.nom ?? id}
                      </li>
                    ))}
                  </ul>
                  <p>Les trous sont entourés de pointillés sur le plan. Corrigez la caisse dans « Mes rails ».</p>
                  <p>Monté quand même ? Le drapeau est là pour le dire.</p>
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
                marquerMonte(circuit)
              }}
            >
              <Icone nom={vientDEtreMarque ? 'pose' : 'drapeau'} />
              On l’a monté !
            </button>
            {/* Loin du gros bouton et discret tant que rien n'est dit : un appui à côté ne quitte pas le guide. */}
            <button type="button" className={vientDEtreMarque ? 'bouton principal' : 'bouton discret'} onClick={fermer}>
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
        {etape > 0 && (
          <button type="button" className="bouton discret" onClick={reculer}>
            Revenir d’une pièce
          </button>
        )}
      </div>
    </section>
  )
}
