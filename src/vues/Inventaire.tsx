import { useEffect, useMemo, useRef } from 'react'
import { catalogue, COFFRETS, indexer, totalVoie } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { useComptage } from '../etat/comptage'
import { ChampNombre } from './ChampNombre'
import { ComptagePhoto } from './ComptagePhoto'
import { Icone } from './Icone'
import { Picto } from './Picto'

function pluriel(n: number, mot: string): string {
  return `${n} ${mot}${n > 1 ? 's' : ''}`
}

export function Inventaire() {
  const { inventaire, cotes, regler, ajouter, viderInventaire, aller, avant, annuler } = useMagasin()
  const pieces = useMemo(() => catalogue(cotes), [cotes])
  const rails = totalVoie(inventaire, indexer(pieces))
  const tout = Object.values(inventaire).reduce((s, q) => s + q, 0)
  const comptage = useComptage()
  const bandeau = useRef<HTMLParagraphElement>(null)
  const parPhoto = comptage.ouvert
  const { verse, accuserVersement } = comptage

  // Après un grand changement, l'annulation doit être sous les yeux, pas plus haut ou plus bas dans la page.
  useEffect(() => {
    if (parPhoto || !avant) return
    bandeau.current?.scrollIntoView({ block: 'nearest' })
    if (verse) {
      window.scrollTo(0, 0)
      bandeau.current?.focus()
      accuserVersement()
    }
  }, [avant, parPhoto, verse, accuserVersement])

  if (parPhoto) return <ComptagePhoto />

  return (
    <section className="page">
      <h1>Mes rails</h1>
      <p className="chapo">
        {tout === 0
          ? 'Dites-nous ce qu’il y a dans la caisse. Commencez par vos coffrets, puis corrigez pièce par pièce.'
          : `${pluriel(tout, 'pièce')} dans la caisse, dont ${pluriel(rails, 'rail')}.`}
      </p>

      {avant && (
        <p className="avis annulation" role="status" tabIndex={-1} ref={bandeau}>
          La caisse vient de changer : {pluriel(tout, 'pièce')} maintenant.
          <button type="button" className="bouton" onClick={annuler}>
            Annuler ce changement
          </button>
        </p>
      )}

      {comptage.interrompue === 'rechargement' && (
        <p className="avis alerte" role="status">
          Une analyse de photos était en cours quand la page s’est fermée : son résultat est perdu, et elle a pu être comptée sur votre compte
          Anthropic.
        </p>
      )}
      {comptage.resultat && (
        <div className="avis" role="status">
          <p>Un comptage par photo attend d’être relu : il n’est pas encore dans la caisse.</p>
          <div className="actions">
            <button type="button" className="bouton" onClick={comptage.ouvrir}>
              Relire le comptage
            </button>
            <button type="button" className="bouton discret" onClick={() => comptage.oublier(false)}>
              L’oublier
            </button>
          </div>
        </div>
      )}

      <div className="actions">
        <button type="button" className="bouton" onClick={comptage.ouvrir}>
          <Icone nom="photo" />
          Compter avec des photos
        </button>
      </div>

      <h2>Ajouter un coffret</h2>
      <ul className="coffrets">
        {COFFRETS.map((c) => (
          <li key={c.id}>
            <button type="button" className="bouton" onClick={() => ajouter(c.contenu)}>
              Ajouter {c.nom}
            </button>
          </li>
        ))}
      </ul>
      <p className="note">
        Ikea ne détaille pas le contenu de ses coffrets : ces quantités sont une estimation, à corriger en recomptant.
      </p>


      <h2>Pièce par pièce</h2>
      <ul className="pieces">
        {pieces.map((p) => {
          const q = inventaire[p.id] ?? 0
          return (
            <li key={p.id} className={q > 0 ? 'piece' : 'piece vide'}>
              <Picto id={p.id} />
              <span className="nom">
                {p.nom}
                {p.genre === 'droite' && <small>{Math.round((p.longueur ?? 0) / 10)} cm</small>}
              </span>
              <span className="compteur">
                <button type="button" aria-label={`Retirer une pièce : ${p.nom}`} disabled={q === 0} onClick={() => regler(p.id, q - 1)}>
                  −
                </button>
                <ChampNombre valeur={q} nom={`Nombre de pièces : ${p.nom}`} regler={(n) => regler(p.id, n)} />
                <button type="button" aria-label={`Ajouter une pièce : ${p.nom}`} onClick={() => regler(p.id, q + 1)}>
                  +
                </button>
              </span>
            </li>
          )
        })}
      </ul>

      <div className="actions">
        <button type="button" className="bouton principal" disabled={rails === 0} onClick={() => aller('idees')}>
          <Icone nom="loupe" />
          Chercher des circuits
        </button>
        {tout > 0 && (
          <button
            type="button"
            className="bouton discret"
            onClick={viderInventaire}
          >
            Vider la caisse
          </button>
        )}
      </div>
    </section>
  )
}
