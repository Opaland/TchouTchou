import { useEffect, useMemo, useRef, useState } from 'react'
import { catalogue } from '../domaine/pieces'
import { useCle, viserCle } from '../etat/cle'
import { useMagasin } from '../etat/magasin'
import { PHOTOS_MAX, QUANTITE_MAX, type Comptage, type Confiance, type Echec, type ImageEnvoyee } from '../ia/comptage'
import { reduire } from '../ia/photo'
import { Icone } from './Icone'
import { Picto } from './Picto'

interface Photo {
  id: number
  fichier: File
  apercu: string
}

type Souci = Echec | 'photo'

const SOUCIS: Record<Souci, string> = {
  cle: 'La clé a été refusée. Vérifiez-la dans Réglages.',
  quota: 'Le service est surchargé, ou le quota de votre compte Anthropic est atteint. Réessayez dans un moment.',
  reseau: 'Pas de réseau : l’analyse n’est pas partie. Vérifiez la connexion, puis réessayez.',
  refus: 'Le modèle a refusé d’analyser ces photos. Essayez avec des photos où l’on ne voit que les rails.',
  illisible: 'La réponse était illisible. Réessayez.',
  autre: 'L’analyse n’a pas abouti. Réessayez dans un moment.',
  photo: 'Une photo n’a pas pu être lue. Retirez-la ou reprenez-la.',
}

const CONFIANCES: Record<Confiance, string> = {
  sure: 'Sûr',
  moyenne: 'À vérifier',
  faible: 'Peu sûr : recomptez',
}

let prochain = 1

export function ComptagePhoto({ fermer }: { fermer: () => void }) {
  const { cotes, ajouter, remplacerInventaire, aller } = useMagasin()
  const cle = useCle((s) => s.cle)
  const pieces = useMemo(() => catalogue(cotes), [cotes])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [etape, setEtape] = useState<'choix' | 'attente' | 'relecture'>('choix')
  const [souci, setSouci] = useState<Souci | null>(null)
  const [trop, setTrop] = useState(false)
  const [resultat, setResultat] = useState<Comptage | null>(null)
  const [quantites, setQuantites] = useState<Record<string, number>>({})
  const enCours = useRef<AbortController | null>(null)
  const titre = useRef<HTMLHeadingElement>(null)
  const apercus = useRef<string[]>([])

  // Chaque étape s'ouvre par le haut, et s'annonce.
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus()
  }, [etape])

  // En quittant l'écran : l'analyse s'arrête et les aperçus sont libérés. Aucune photo n'est gardée.
  useEffect(() => {
    apercus.current = photos.map((p) => p.apercu)
  }, [photos])
  useEffect(
    () => () => {
      enCours.current?.abort()
      apercus.current.forEach((u) => URL.revokeObjectURL(u))
    },
    [],
  )

  const choisir = (e: React.ChangeEvent<HTMLInputElement>) => {
    const images = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'))
    // Le champ est vidé : reprendre la même photo doit rester possible.
    e.target.value = ''
    const place = PHOTOS_MAX - photos.length
    setTrop(images.length > place)
    setSouci(null)
    setPhotos([...photos, ...images.slice(0, place).map((fichier) => ({ id: prochain++, fichier, apercu: URL.createObjectURL(fichier) }))])
  }

  const retirer = (photo: Photo) => {
    URL.revokeObjectURL(photo.apercu)
    setPhotos(photos.filter((p) => p.id !== photo.id))
    setTrop(false)
    setSouci(null)
  }

  const lancer = async () => {
    if (!cle || photos.length === 0) return
    const abandon = new AbortController()
    enCours.current = abandon
    setSouci(null)
    setEtape('attente')
    let images: ImageEnvoyee[]
    try {
      images = await Promise.all(photos.map((p) => reduire(p.fichier)))
    } catch {
      if (abandon.signal.aborted) return
      setSouci('photo')
      setEtape('choix')
      return
    }
    if (abandon.signal.aborted) return
    // Le client Anthropic est lourd : il n'est chargé que pour une analyse.
    const issue = await import('../ia/analyse').then(
      (m) => m.analyser(cle, pieces, images, abandon.signal),
      () => ({ ok: false as const, echec: 'reseau' as const }),
    )
    if (abandon.signal.aborted) return
    if (issue.ok) {
      setResultat(issue.comptage)
      setQuantites(issue.comptage.quantites)
      setEtape('relecture')
    } else {
      setSouci(issue.echec === 'abandon' ? null : issue.echec)
      setEtape('choix')
    }
  }

  const arreter = () => {
    enCours.current?.abort()
    setEtape('choix')
  }

  const versReglages = () => {
    viserCle()
    aller('reglages')
  }

  if (etape === 'attente') {
    return (
      <section className="page">
        <h1 ref={titre} tabIndex={-1}>
          Analyse en cours
        </h1>
        <p className="avis attente" role="status">
          <span className="defile" aria-hidden="true">
            <Icone nom="locomotive" />
          </span>
          {photos.length > 1 ? `Vos ${photos.length} photos sont` : 'Votre photo est'} chez Anthropic. Le comptage peut prendre une minute.
        </p>
        <div className="actions">
          <button type="button" className="bouton" onClick={arreter}>
            Arrêter
          </button>
        </div>
      </section>
    )
  }

  if (etape === 'relecture' && resultat) {
    const trouve = Object.values(quantites).reduce((s, q) => s + q, 0)
    const contenu = Object.fromEntries(Object.entries(quantites).filter(([, q]) => q > 0))
    const regler = (id: string, q: number) => setQuantites({ ...quantites, [id]: Math.max(0, Math.min(QUANTITE_MAX, Math.floor(q))) })
    return (
      <section className="page">
        <h1 ref={titre} tabIndex={-1}>
          Relire le comptage
        </h1>
        <p className="chapo">
          {trouve === 0
            ? 'Aucune pièce reconnue. Reprenez les photos, ou comptez à la main.'
            : `${trouve} pièce${trouve > 1 ? 's' : ''} trouvée${trouve > 1 ? 's' : ''}. Corrigez ce qui ne va pas avant de verser dans la caisse.`}
        </p>
        {resultat.remarques.length > 0 && (
          <div className="avis">
            <h2>Remarques</h2>
            <ul className="remarques">
              {resultat.remarques.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        )}
        <ul className="pieces">
          {pieces.map((p) => {
            const q = quantites[p.id] ?? 0
            const confiance = resultat.confiances[p.id]
            return (
              <li key={p.id} className={q > 0 ? 'piece' : 'piece vide'}>
                <Picto id={p.id} />
                <span className="nom">
                  {p.nom}
                  <small className={confiance ? `confiance ${confiance}` : 'confiance'}>{confiance ? CONFIANCES[confiance] : 'Aucune vue'}</small>
                </span>
                <span className="compteur">
                  <button type="button" aria-label={`Retirer une pièce : ${p.nom}`} disabled={q === 0} onClick={() => regler(p.id, q - 1)}>
                    −
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={QUANTITE_MAX}
                    aria-label={`Nombre de pièces : ${p.nom}`}
                    value={q}
                    onChange={(e) => regler(p.id, Number(e.target.value) || 0)}
                  />
                  <button type="button" aria-label={`Ajouter une pièce : ${p.nom}`} onClick={() => regler(p.id, q + 1)}>
                    +
                  </button>
                </span>
              </li>
            )
          })}
        </ul>
        <div className="actions">
          <button
            type="button"
            className="bouton principal"
            disabled={trouve === 0}
            onClick={() => {
              ajouter(contenu)
              fermer()
            }}
          >
            <Icone nom="caisse" />
            Ajouter à la caisse
          </button>
          <button
            type="button"
            className="bouton"
            disabled={trouve === 0}
            onClick={() => {
              remplacerInventaire(contenu)
              fermer()
            }}
          >
            Remplacer la caisse
          </button>
          <button type="button" className="bouton discret" onClick={() => setEtape('choix')}>
            Reprendre les photos
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="page">
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Mes rails
      </button>
      <h1 ref={titre} tabIndex={-1}>
        Compter avec des photos
      </h1>
      {cle && souci && (
        <div className="avis alerte" role="alert">
          <p>
            {SOUCIS[souci]} {photos.length > 0 && 'Vos photos sont toujours là, et la caisse n’a pas changé.'}
          </p>
          {souci === 'cle' && (
            <div className="actions">
              <button type="button" className="bouton" onClick={versReglages}>
                <Icone nom="reglages" />
                Ouvrir Réglages
              </button>
            </div>
          )}
        </div>
      )}
      <ul className="conseils">
        <li>Posez les pièces à plat, sans qu’elles se chevauchent.</li>
        <li>Un type de pièce par tas, si possible.</li>
        <li>Un fond uni : sol, table ou drap.</li>
        <li>Pas besoin de règle ni de pièce de monnaie.</li>
      </ul>

      {!cle ? (
        <div className="avis">
          <h2>Il manque une clé</h2>
          <p>Les photos sont analysées par Claude, avec votre compte Anthropic. Sa clé se saisit une fois dans Réglages et reste sur cet appareil.</p>
          <div className="actions">
            <button type="button" className="bouton principal" onClick={versReglages}>
              <Icone nom="reglages" />
              Saisir ma clé dans Réglages
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="actions">
            <label className={photos.length >= PHOTOS_MAX ? 'bouton inactif' : 'bouton'}>
              <Icone nom="photo" />
              Prendre une photo
              <input className="cache" type="file" accept="image/*" capture="environment" multiple disabled={photos.length >= PHOTOS_MAX} onChange={choisir} />
            </label>
            <label className={photos.length >= PHOTOS_MAX ? 'bouton inactif' : 'bouton'}>
              Choisir des photos
              <input className="cache" type="file" accept="image/*" multiple disabled={photos.length >= PHOTOS_MAX} onChange={choisir} />
            </label>
          </div>
          <p className="note" role="status">
            {photos.length === 0 ? `De 1 à ${PHOTOS_MAX} photos.` : `${photos.length} photo${photos.length > 1 ? 's' : ''} sur ${PHOTOS_MAX}.`}
            {trop && ` Pas plus de ${PHOTOS_MAX} photos à la fois : les autres n’ont pas été prises.`}
          </p>
          {photos.length > 0 && (
            <ul className="photos">
              {photos.map((p, i) => (
                <li key={p.id}>
                  <img src={p.apercu} alt={`Photo ${i + 1}`} />
                  <button type="button" aria-label={`Retirer la photo ${i + 1}`} onClick={() => retirer(p)}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          {photos.length > 0 && (
            <>
              <p className="avis envoi">
                {photos.length > 1 ? `Ces ${photos.length} photos vont partir` : 'Cette photo va partir'} chez Anthropic pour être comptée{photos.length > 1 ? 's' : ''}.
                Rien d’autre ne part, et l’application ne garde aucune photo. Chaque analyse est facturée sur votre compte Anthropic.
              </p>
              <div className="actions">
                <button type="button" className="bouton principal" onClick={lancer}>
                  <Icone nom="loupe" />
                  {souci ? 'Réessayer' : 'Envoyer et compter'}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}
