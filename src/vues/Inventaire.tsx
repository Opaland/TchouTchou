import type { CaisseProposee } from '../domaine/lien-caisse'
import { useRetour } from '../etat/retour'
import { useEffect, useMemo, useRef, useState } from 'react'
import { totalMateriel, VEHICULES } from '../domaine/materiel'
import { catalogue, COFFRETS, indexer, longueurAffichee, RANGEMENT, totalVoie } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { memeCaisse, useComptage } from '../etat/comptage'
import { ChampNombre } from './ChampNombre'
import { suivreBarre } from './barreCollee'
import { ComptagePhoto } from './ComptagePhoto'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { typo } from './typo'

function pluriel(n: number, mot: string): string {
  // Espace insécable : le nombre ne quitte jamais son mot en bout de ligne.
  return `${n}\u00a0${mot}${n > 1 ? 's' : ''}`
}

function contenuDe({ inventaire, materiel }: CaisseProposee): string {
  const somme = (o: Record<string, number | undefined>) => Object.values(o).reduce<number>((s, q) => s + (q ?? 0), 0)
  const vehicules = somme(materiel)
  return `${pluriel(somme(inventaire), 'pièce')}${vehicules > 0 ? ` et ${pluriel(vehicules, 'véhicule')}` : ''}`
}

export function Inventaire() {
  const { inventaire, materiel, cotes, regler, reglerMateriel, ajouter, viderInventaire, aller, avant, annuler } = useMagasin()
  const pieces = useMemo(() => catalogue(cotes), [cotes])
  const index = useMemo(() => indexer(pieces), [pieces])
  // La très grande droite est un rail, même si aucun circuit proposé ne s'en sert encore.
  const rails = totalVoie(inventaire, index) + (inventaire['droite-240'] ?? 0)
  const tout = Object.values(inventaire).reduce((s, q) => s + q, 0)
  const vehicules = totalMateriel(materiel)
  const comptage = useComptage()
  const { caisseProposee, repondreCaisse } = useMagasin()
  const bandeau = useRef<HTMLParagraphElement>(null)
  const parPhoto = comptage.ouvert
  const { verse, accuserVersement, versee, lacherVerse } = comptage
  /** Annuler ce changement, c'est annuler le versement du comptage : il sera rendu à relire. */
  const rendable = versee !== null && memeCaisse(avant, versee.avant)
  const [oubli, setOubli] = useState(false)
  const demande = useRef<HTMLDivElement>(null)
  const boutonOubli = useRef<HTMLButtonElement>(null)
  const oubliVu = useRef(false)
  const demandeLien = useRef<HTMLDivElement>(null)
  const titre = useRef<HTMLHeadingElement>(null)
  const rendreFocus = useRef<'titre' | 'bandeau' | null>(null)

  // La question du lien prend le focus : elle est annoncée, et le clavier est dessus.
  useEffect(() => {
    if (!caisseProposee) return
    demandeLien.current?.focus({ preventScroll: true })
    // Les deux réponses à l'écran, au-dessus de la barre collée : une image plus tard, quand sa hauteur est connue.
    const image = requestAnimationFrame(() => demandeLien.current?.querySelector('.actions')?.scrollIntoView({ block: 'nearest' }))
    return () => cancelAnimationFrame(image)
  }, [caisseProposee])

  // La réponse fait disparaître le bouton touché : le focus va à ce qui la suit.
  useEffect(() => {
    if (rendreFocus.current === 'titre') titre.current?.focus()
    else if (rendreFocus.current === 'bandeau') bandeau.current?.focus()
    rendreFocus.current = null
  }, [caisseProposee, avant])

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
      <h1 tabIndex={-1} ref={titre}>
        Mes rails
      </h1>
      <p className="chapo">
        {tout === 0 && vehicules === 0
          ? 'Pour recevoir des idées de circuits, dites ce qu’il y a dans la caisse. Le plus rapide : toucher vos coffrets.'
          : typo(tout === 0
            ? `${pluriel(vehicules, 'véhicule')} dans la caisse, et pas encore de rail.`
            : `${pluriel(tout, 'pièce')} dans la caisse, dont ${pluriel(rails, 'rail')}${vehicules > 0 ? `, et ${pluriel(vehicules, 'véhicule')}` : ''}.`)}
      </p>

      {avant && (
        <p className="avis annulation" role="status" tabIndex={-1} ref={bandeau}>
          {typo(`La caisse vient de changer : ${pluriel(tout, 'pièce')}${vehicules > 0 ? ` et ${pluriel(vehicules, 'véhicule')}` : ''} maintenant.`)}
          <button
            type="button"
            className="bouton"
            onClick={() => {
              rendreFocus.current = 'titre'
              annuler()
              if (rendable) comptage.rendre()
            }}
          >
            Annuler ce changement
          </button>
        </p>
      )}

      {caisseProposee && (
        <div className="avis alerte question" role="group" aria-labelledby="titre-lien-caisse" tabIndex={-1} ref={demandeLien}>
          <h2 id="titre-lien-caisse">{typo('Remplacer la caisse par celle du lien ?')}</h2>
          <p>{typo(`Ce lien contient ${contenuDe(caisseProposee)}. La caisse d’aujourd’hui sera remplacée, et cela pourra s’annuler.${Object.keys(materiel).some((g) => materiel[g as keyof typeof materiel] > 0 && !(g in caisseProposee.materiel)) ? ' Les véhicules que le lien ne cite pas restent.' : ''}`)}</p>
          <div className="actions">
            <button type="button" className="bouton"
            onClick={() => {
              rendreFocus.current = 'bandeau'
              repondreCaisse(true)
            }}
          >
              Oui, remplacer
            </button>
            <button type="button" className="bouton"
            onClick={() => {
              rendreFocus.current = 'titre'
              repondreCaisse(false)
            }}
          >
              Non, garder la mienne
            </button>
          </div>
        </div>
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
            <button type="button" className="bouton" onClick={() => ajouter(c.contenu, c.vehicules)}>
              {typo(`Ajouter ${c.nom}`)}
            </button>
          </li>
        ))}
      </ul>
      <p className="note">
        {typo(
          'Ikea ne publie pas le contenu de ses coffrets : il a été compté sur les photos des boîtes. Le tunnel y porte le pont. Les coffrets de 20 et de 45 pièces ajoutent aussi leur train, trois véhicules (une locomotive et deux wagons) : à vérifier sur votre boîte.',
        )}
      </p>


      <h2>Pièce par pièce</h2>
      {RANGEMENT.map((rayon, r) => (
        <div key={rayon.nom} className="rayon">
          <h3 id={`rayon-${r}`}>{rayon.nom}</h3>
          <ul className="pieces" aria-labelledby={`rayon-${r}`}>
            {rayon.pieces.map((id) => {
              const p = index.get(id)
              if (!p) return null
              const q = inventaire[p.id] ?? 0
              // Une seule règle pour toutes : au centimètre, et « environ » quand la mesure vient d'une photo.
              const longueur = longueurAffichee(p)
              return (
                <li key={p.id} className={q > 0 ? 'piece' : 'piece vide'}>
                  <Picto id={p.id} />
                  <span className="nom">
                    {p.nom}
                    {longueur && <small>{typo(longueur)}</small>}
                    {p.id === 'droite-240' && <small>pas encore dans les circuits</small>}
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
        </div>
      ))}

      <p className="note">
        {typo('Les longueurs marquées « environ » ont été mesurées sur une photo, pas à la règle : elles peuvent être fausses d’un centimètre ou deux. Si un circuit ferme mal, mesurez la pièce à la règle : elle est peut-être un peu plus longue ou plus courte que prévu.')}
      </p>
      <p className="note">
        {typo('Les aiguillages à gauche et à droite sont pris tout droit pour l’instant : leur branche ne sert pas encore. La très grande droite, les deux Y, la plaque tournante et le grand pont se comptent, mais les circuits proposés ne s’en servent pas encore.')}
      </p>

      <h2 id="titre-trains">Mes trains</h2>
      <ul className="vehicules" aria-labelledby="titre-trains">
        {VEHICULES.map((v) => {
          const q = materiel[v.id]
          return (
            <li key={v.id} className={q > 0 ? 'vehicule' : 'vehicule vide'}>
              <Picto id={v.id} />
              <span className="nom">
                {v.titre}
                {v.precision && <small> {v.precision}</small>}
              </span>
              <span className="compteur">
                <button type="button" aria-label={`Retirer un véhicule : ${v.nom}`} disabled={q === 0} onClick={() => reglerMateriel(v.id, q - 1)}>
                  −
                </button>
                <ChampNombre valeur={q} nom={`Nombre de véhicules : ${v.nom}`} regler={(n) => reglerMateriel(v.id, n)} />
                <button type="button" aria-label={`Ajouter un véhicule : ${v.nom}`} onClick={() => reglerMateriel(v.id, q + 1)}>
                  +
                </button>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="note">
        {typo(
          'En relief, ce compte dit combien de véhicules suivent la locomotive, et le train choisi dit à quoi ils ressemblent. Le train s’arrête à sept véhicules, et à moins sur une voie très courte, pour ne jamais rattraper sa propre queue. Le tram-train, le train à grande vitesse et l’autorail ne se défont pas : ils gardent leurs véhicules à eux. Tant que rien n’est compté ici, chaque train reste comme il est dessiné.',
        )}
      </p>

      <h2>Autre façon de compter</h2>
      <div className="actions">
        <button type="button" className="bouton" onClick={comptage.ouvrir}>
          <Icone nom="photo" />
          Compter avec des photos
        </button>
      </div>
      <p className="note">{typo('Une analyse par photo est un service payant, à part de l’application : elle demande une clé, à saisir dans Réglages.')}</p>

      {/* Un compteur atteint au clavier s'arrête au-dessus de la barre, pas dessous. */}
      <div key={rails > 0 ? 'barre' : 'bouton'} ref={rails > 0 ? suivreBarre : undefined} className={rails > 0 ? 'actions barre-suite' : 'actions'}>
        <button type="button" className="bouton principal" disabled={rails === 0} onClick={() => aller('idees')}>
          <Icone nom="loupe" />
          Chercher des circuits
        </button>
      </div>
      {/* À l'écart du gros bouton : un doigt qui tape à côté ne vide pas la caisse. */}
      {(tout > 0 || vehicules > 0) && (
        <div className="actions">
          <button type="button" className="bouton discret" onClick={viderInventaire}>
            Vider la caisse
          </button>
        </div>
      )}
    </section>
  )
}
