import { useState } from 'react'
import { ecrirePreferences, lirePreferences, type Famille, type PreferencesTrain, type Volume } from '../etat/preferences'
import { garderAppuisLents, useAppuisLents } from '../etat/appuisLents'
import { useSansJeu, useSansRelief } from '../etat/pause'
import { typo } from './typo'

const FAMILLES: { id: Famille; nom: string; aide: string; sansJeu?: string }[] = [
  { id: 'train', nom: 'Les bruits du train', aide: 'Moteur, roues, avertisseur, clochettes, gare, et les bruits du jeu.', sansJeu: 'Moteur, roues, avertisseur, clochettes et gare.' },
  { id: 'voix', nom: 'Les voix', aide: 'La vache, les canards, la phrase dite à la porte des grands, et tout ce qui se lit tout haut : le guide de montage, le rangement, la mission…' },
  { id: 'ambiance', nom: 'L’ambiance', aide: 'Les oiseaux, les grillons et le moulin.' },
]
const VOLUMES: { id: Volume; nom: string }[] = [
  { id: 'normal', nom: 'Normal' },
  { id: 'doux', nom: 'Doux' },
  { id: 'coupe', nom: 'Coupé' },
]
const MOUVEMENTS = [
  { id: 'penche', nom: 'Le train penche dans les virages' },
  { id: 'secousses', nom: 'Le train tressaute' },
  { id: 'fumee', nom: 'La locomotive à vapeur fume' },
] as const

/** « Au calme » : doser les sons par famille, et arrêter un par un les mouvements du train. */
export function Calme() {
  const [prefs, setPrefs] = useState(lirePreferences)
  const lents = useAppuisLents((s) => s.lents)
  // Le relief ou « Chef de gare » en pause (issue 1078) : on n'en parle plus (issue 1087).
  const relief = !useSansRelief()
  const jeu = !useSansJeu()
  // L'appareil demande moins d'animations : il passe avant les réglages d'ici.
  const [reduit] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const garder = (changement: Partial<PreferencesTrain>) => {
    const suivant = { ...lirePreferences(), ...changement }
    ecrirePreferences(suivant)
    setPrefs(suivant)
  }
  return (
    <div className="calme">
      <p>{typo('Pour une oreille sensible, une main lente, ou pour le soir. Ces réglages restent sur cet appareil ; « Appuis lents » part aussi avec la copie de secours.')}</p>
      {FAMILLES.map((f) => (
        <fieldset key={f.id}>
          <legend>{f.nom}</legend>
          <p className="note">{typo(!jeu && f.sansJeu ? f.sansJeu : f.aide)}</p>
          <div className="choix">
            {VOLUMES.map((v) => (
              <label key={v.id}>
                <input type="radio" name={`volume-${f.id}`} checked={prefs.volumes[f.id] === v.id} onChange={() => garder({ volumes: { ...lirePreferences().volumes, [f.id]: v.id } })} />
                {v.nom}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset>
        <legend>Ce qui bouge sur le train</legend>
        {reduit && <p className="note">{typo('Votre appareil demande moins d’animations : le train reste déjà tranquille.')}</p>}
        {MOUVEMENTS.map((m) => (
          <label key={m.id}>
            <input type="checkbox" disabled={reduit} checked={!reduit && prefs[m.id]} onChange={(e) => garder({ [m.id]: e.target.checked })} />
            {m.nom}
          </label>
        ))}
        {(jeu || relief) && (
          <p className="note">
            {typo(
              `Sans « Le train tressaute », ${[
                jeu && 'à la fin d’un niveau de « Chef de gare », le train ne fait pas de tour et personne ne saute',
                relief && 'le paysage en relief ne réserve pas de surprise',
              ]
                .filter(Boolean)
                .join(' ; et ')}.`,
            )}
          </p>
        )}
        {relief && <p className="note">{typo('Mal au cœur dans la locomotive ? Le bouton « Vue douce », l’escargot près du klaxon, ralentit le train et tient l’horizon droit. Il vaut aussi pour le mode casque.')}</p>}
      </fieldset>
      <fieldset>
        <legend>Toucher l’écran</legend>
        <label data-appuis-lents>
          <input type="checkbox" checked={lents} aria-describedby="aide-appuis-lents" onChange={(e) => garderAppuisLents(e.target.checked)} />
          Appuis lents
        </label>
        <p className="note" id="aide-appuis-lents">
          {typo('Pour une main qui touche deux fois sans le vouloir : un second appui au même endroit ne compte pas s’il suit le premier de moins d’une seconde environ. Les « + » et « − » des comptes et le klaxon répondent toujours.')}
        </p>
      </fieldset>
    </div>
  )
}
