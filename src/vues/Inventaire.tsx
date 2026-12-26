import { useRetour } from '../etat/retour'
import { useEffect, useMemo, useRef, useState } from 'react'
import { catalogue, COFFRETS, indexer, totalVoie } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { memeCaisse, useComptage } from '../etat/comptage'
import { Accueil } from './Accueil'
import { ChampNombre } from './ChampNombre'
import { ComptagePhoto } from './ComptagePhoto'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { typo } from './typo'

function pluriel(n: number, mot: string): string {
  return `${n} ${mot}${n > 1 ? 's' : ''}`
}

export function Inventaire() {
  const { inventaire, cotes, regler, ajouter, viderInventaire, aller, avant, annuler, favoris } = useMagasin()
  const pieces = useMemo(() => catalogue(cotes), [cotes])
  const rails = totalVoie(inventaire, indexer(pieces))
  const tout = Object.values(inventaire).reduce((s, q) => s + q, 0)
  const comptage = useComptage()
  const bandeau = useRef<HTMLParagraphElement>(null)
  const parPhoto = comptage.ouvert
  const { verse, accuserVersement, versee, lacherVerse } = comptage
  /** Annuler ce changement, c'est annuler le versement du comptage : il sera rendu à relire. */
  const rendable = versee !== null && memeCaisse(avant, versee.avant)
  const [oubli, setOubli] = useState(false)
  const demande = useRef<HTMLDivElement>(null)
  const boutonOubli = useRef<HTMLButtonElement>(null)
  const oubliVu = useRef(false)

  // La caisse a changé autrement depuis le versement : il ne s'annule plus, le comptage versé n'a plus à être gardé.
  useEffect(() => {
    if (versee && !rendable) lacherVerse()
  }, [versee, rendable, lacherVerse])

  // La question s'ouvre sous les yeux ; refermée par « Non », elle rend le focus au bouton qui l'a ouverte.
  useEffect(() => {
    if (oubli) {
      demande.current?.scrollIntoView({ block: 'nearest' })
      demande.current?.focus()
    } else if (oubliVu.current) boutonOubli.current?.focus()
    oubliVu.current = oubli
  }, [oubli])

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

  // Le bouton « retour » du téléphone referme le comptage par photos ; ce qui est en cours y reste.
  useRetour(parPhoto, comptage.fermer)

  if (parPhoto) return <ComptagePhoto />

  return (
    <section className="page">
      {/* Rien de saisi, rien de gardé : c'est une première visite. Le train d'abord, la caisse ensuite. */}
      {tout === 0 && !avant && favoris.length === 0 && <Accueil />}
      <h1>Mes rails</h1>
      <p className="chapo">
        {tout === 0
          ? 'Pour recevoir des idées de circuits, dites ce qu’il y a dans la caisse. Le plus rapide : toucher vos coffrets.'
          : typo(`${pluriel(tout, 'pièce')} dans la caisse, dont ${pluriel(rails, 'rail')}.`)}
      </p>

      {avant && (
        <p className="avis annulation" role="status" tabIndex={-1} ref={bandeau}>
          {typo(`La caisse vient de changer : ${pluriel(tout, 'pièce')} maintenant.`)}
          <button
            type="button"
            className="bouton"
            onClick={() => {
              annuler()
              if (rendable) comptage.rendre()
            }}
          >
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
      {comptage.resultat && !oubli && (
        <div className="avis" role="status">
          <p>Un comptage par photo attend d’être relu : il n’est pas encore dans la caisse.</p>
          <div className="actions">
            <button
              type="button"
              className="bouton"
              onClick={() => {
                comptage.ouvrir()
                // Même si des photos sont restées choisies : le bouton mène à la relecture, pas à l'écran des photos.
                comptage.allerA('relecture')
              }}
            >
              Relire le comptage
            </button>
            <button type="button" className="bouton discret" ref={boutonOubli} onClick={() => setOubli(true)}>
              L’oublier
            </button>
          </div>
        </div>
      )}
      {comptage.resultat && oubli && (
        <div className="avis alerte question" role="group" aria-labelledby="titre-oubli" tabIndex={-1} ref={demande}>
          <h2 id="titre-oubli">Oublier ce comptage ?</h2>
          <p>Il a été payé, et il n’est pas encore dans la caisse. Une fois oublié, il faudra une nouvelle analyse, payante, pour le retrouver.</p>
          <div className="actions">
            <button type="button" className="bouton" onClick={() => setOubli(false)}>
              Non, le garder
            </button>
            <button
              type="button"
              className="bouton"
              onClick={() => {
                oubliVu.current = false
                setOubli(false)
                comptage.oublier()
              }}
            >
              Oui, l’oublier
            </button>
          </div>
        </div>
      )}

      <h2>Ajouter un coffret</h2>
      <ul className="coffrets">
        {COFFRETS.map((c) => (
          <li key={c.id}>
            <button type="button" className="bouton" onClick={() => ajouter(c.contenu)}>
              {typo(`Ajouter ${c.nom}`)}
            </button>
          </li>
        ))}
      </ul>
      <p className="note">
        {typo('Ikea ne détaille pas le contenu de ses coffrets : ces quantités sont une estimation, à corriger en recomptant.')}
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
                {p.genre === 'droite' && <small>{typo(`${Math.round((p.longueur ?? 0) / 10)} cm`)}</small>}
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

      <h2>Autre façon de compter</h2>
      <div className="actions">
        <button type="button" className="bouton" onClick={comptage.ouvrir}>
          <Icone nom="photo" />
          Compter avec des photos
        </button>
      </div>
      <p className="note">{typo('Une analyse par photo est un service payant, à part de l’application : elle demande une clé, à saisir dans Réglages.')}</p>

      <div className={rails > 0 ? 'actions barre-suite' : 'actions'}>
        <button type="button" className="bouton principal" disabled={rails === 0} onClick={() => aller('idees')}>
          <Icone nom="loupe" />
          Chercher des circuits
        </button>
      </div>
      {/* À l'écart du gros bouton : un doigt qui tape à côté ne vide pas la caisse. */}
      {tout > 0 && (
        <div className="actions">
          <button type="button" className="bouton discret" onClick={viderInventaire}>
            Vider la caisse
          </button>
        </div>
      )}
    </section>
  )
}
