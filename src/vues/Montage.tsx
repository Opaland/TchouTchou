import { useMemo, useState } from 'react'
import type { Circuit } from '../domaine/circuit'
import { consigne } from '../domaine/montage'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { Picto } from './Picto'
import { Plan2D } from './Plan2D'

/** Guide pas à pas : une pièce à la fois, et on note celles qu'on ne trouve pas. */
export function Montage({ circuit, fermer }: { circuit: Circuit; fermer: () => void }) {
  const { cotes } = useMagasin()
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const [etape, setEtape] = useState(0)
  const [absentes, setAbsentes] = useState<number[]>([])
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

  const avancer = (trouvee: boolean) => {
    if (!trouvee) setAbsentes((a) => [...a, etape])
    setEtape((e) => e + 1)
  }
  const reculer = () => {
    setAbsentes((a) => a.filter((i) => i !== etape - 1))
    setEtape((e) => Math.max(0, e - 1))
  }

  return (
    <section className="page fiche">
      <button type="button" className="retour" onClick={fermer}>
        Quitter le montage
      </button>
      <h1>On monte : {circuit.nom}</h1>

      <div className="tapis">
        <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Montage du circuit ${circuit.nom}`} etape={fini ? total : etape} />
      </div>

      {fini ? (
        <div className={absentes.length > 0 ? 'avis alerte' : 'avis'} role="status">
          {absentes.length === 0 ? (
            <>
              <h2>Circuit terminé, toutes les pièces y sont</h2>
              <p>Faites rouler le train : s’il fait le tour sans dérailler, c’est gagné.</p>
            </>
          ) : (
            <>
              <h2>Circuit terminé, mais il manque {absentes.length} {absentes.length > 1 ? 'pièces' : 'pièce'}</h2>
              <ul className="liste-pieces">
                {Object.entries(manque).map(([id, q]) => (
                  <li key={id}>
                    <Picto id={id} />
                    <strong>{q}</strong> {cat.get(id)?.nom ?? id}
                  </li>
                ))}
              </ul>
              <p>Corrigez la caisse dans « Mes rails » pour recevoir des circuits qui tombent juste.</p>
            </>
          )}
        </div>
      ) : (
        <div className="etape" role="status">
          <Picto id={piece?.piece ?? ''} />
          <div>
            <p className="rang">
              Pièce {etape + 1} sur {total}
            </p>
            <p className="consigne">{consigne(circuit, cat, etape)}</p>
          </div>
        </div>
      )}

      <div className="actions">
        {!fini && (
          <>
            <button type="button" className="bouton principal" onClick={() => avancer(true)}>
              Pièce posée
            </button>
            <button type="button" className="bouton" onClick={() => avancer(false)}>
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
