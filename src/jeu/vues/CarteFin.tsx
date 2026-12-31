/** La carte « Bravo ! » : ce qui a été gagné, et à qui le tour. */
import { useRef, useState, type MouseEvent } from 'react'
import { useJeuTranquille } from '../../etat/jeuTranquille'
import { lirePreferences } from '../../etat/preferences'
import { delaiDappui } from '../../vues/appui'
import { typo } from '../../vues/typo'
import type { bilan } from '../domaine/partie'
import type { Joueur } from '../progression'
import { Etoiles } from './Etoiles'
import { DELAI_MEME_GESTE } from './garde'
import { Picto } from './Picto'

interface Animal {
  id: Joueur
  nom: string
  dessin: string
}

export interface Relais {
  /** Ceux qui ont déjà des étoiles : on leur passe la main d'un seul appui. */
  connus: ReadonlyArray<Animal>
  /** Les autres animaux, que personne n'a encore pris sur cet appareil. */
  libres: ReadonlyArray<Animal>
  /** Le niveau repart, pour lui. */
  passer: (j: Joueur) => void
}

interface Props {
  joueur?: { nom: string; dessin: string }
  etoiles: number
  /** Le record à rappeler, quand la partie était moins bonne. */
  record: number | null
  bilan: ReturnType<typeof bilan>
  relais?: Relais
  /** Combien de secondes dure la fête : les confettis s'arrêtent avec elle. */
  duree: number
  suivant?: () => void
  rejouer: () => void
  retour: () => void
}

/** Des phrases courtes : un enfant qui déchiffre doit pouvoir les lire. */
function lignes({ boums, temps, limite, sansChoc, aTemps }: Props['bilan']): Array<[reussie: boolean, texte: string]> {
  const s = (n: number) => `${n}\u00a0s`
  return [
    [true, 'Mission réussie'],
    [sansChoc, sansChoc ? 'Aucun « Boum ! »' : `${boums} « Boum ! » : il en faut zéro`],
    [aTemps, aTemps ? `${s(temps)} : dans les ${s(limite)}` : `${s(temps)} : il fallait ${s(limite)}`],
  ]
}

/** Une chute dure 2,6 s ; chaque confetti part 0,23 s plus avancé que le précédent (voir jeu.css). */
const chutes = (duree: number, i: number) => Math.max(1, Math.floor((duree + i * 0.23) / 2.6))

/** Le bouton que la carte met sous la touche Entrée : une fois, quand il arrive. */
const viser = (b: HTMLButtonElement | null) => b?.focus({ preventScroll: true })

export function CarteFin({ joueur, etoiles, record, bilan, relais, duree, suivant, rejouer, retour }: Props) {
  const [confettis] = useState(() => lirePreferences().secousses)
  const tranquille = useJeuTranquille()
  const [animaux, setAnimaux] = useState<'jamais' | 'ouverts' | 'refermes'>('jamais')
  // Les boutons changent sous le doigt : le second appui d'un double appui ne doit pas en toucher un autre,
  // ni emporter le foyer du clavier.
  const change = useRef(-Infinity)
  const montrer = (e: { timeStamp: number }, etat: 'ouverts' | 'refermes') => {
    change.current = e.timeStamp
    setAnimaux(etat)
  }
  const sansDoubleAppui = (e: MouseEvent) => {
    if (e.detail > 0 && e.timeStamp - change.current < delaiDappui(DELAI_MEME_GESTE)) {
      e.stopPropagation()
      e.preventDefault()
    }
  }
  // Un seul animal libre : il se choisit d'un appui comme les autres, sans liste à ouvrir.
  const seul = relais?.libres.length === 1
  const connus = [...(relais?.connus ?? []), ...(seul ? relais!.libres : [])]
  const libres = seul ? [] : (relais?.libres ?? [])
  const arrivee = animaux === 'jamais' ? viser : undefined
  const passerA = (liste: ReadonlyArray<Animal>, premier?: typeof viser) =>
    relais && liste.map((j, i) => (
      <button key={j.id} type="button" className="bouton" ref={i === 0 ? premier : undefined} aria-label={`Au tour de ${j.nom}`} onClick={() => relais.passer(j.id)}>
        <span aria-hidden="true">{j.dessin}</span>
        <Picto nom="encore" />
      </button>
    ))

  return (
    <div className="jeu-voile" role="dialog" aria-modal="true" aria-labelledby="jeu-bravo">
      {/* « Le train tressaute » arrêté dans « Au calme » : la fête du jeu ne remue pas non plus. */}
      {confettis && <div className="jeu-confettis" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ '--i': i, '--chutes': chutes(duree, i) } as React.CSSProperties} />)}</div>}
      <div className="jeu-bravo" onMouseDownCapture={sansDoubleAppui} onClickCapture={sansDoubleAppui}>
        <div className="jeu-vainqueur">
          {joueur && <span role="img" aria-label={joueur.nom}>{joueur.dessin}</span>}
          <h2 id="jeu-bravo">Bravo !</h2>
        </div>
        {!tranquille && <p className="jeu-etoiles" aria-label={`${etoiles} étoiles sur 3`}>{'★'.repeat(etoiles)}<span>{'☆'.repeat(3 - etoiles)}</span></p>}
        {animaux === 'ouverts' ? (
          <div className="jeu-suite jeu-tour" role="group" aria-labelledby="jeu-tour" onKeyDown={(e) => e.key === 'Escape' && montrer(e, 'refermes')}>
            <h3 id="jeu-tour">À qui le tour ?</h3>
            <div className="jeu-relais">{passerA([...connus, ...libres], viser)}</div>
            <button type="button" className="bouton" onClick={(e) => montrer(e, 'refermes')}>Fermer</button>
          </div>
        ) : (
          <>
            {!tranquille && record && <p className="jeu-record"><span aria-hidden="true">🏆 Ton record : </span><Etoiles n={record} label="Ton record" /></p>}
            {/* Une ligne par étoile : ce qui l'a donnée, ou ce qu'il fallait faire. « Jeu tranquille » : ni étoile, ni temps à battre. */}
            {tranquille ? <p className="jeu-bilan">Mission réussie.</p> : (
              <ul className="jeu-bilan">
                {lignes(bilan).map(([reussie, texte]) => (
                  <li key={texte}>
                    <span className="jeu-etoiles" role="img" aria-label={reussie ? 'Étoile gagnée' : 'Étoile manquée'}>{reussie ? '★' : <span>☆</span>}</span>
                    {typo(texte)}
                  </li>
                ))}
              </ul>
            )}
            {/* Collés au bas de la carte : à texte agrandi, le bilan défile dessous, eux restent sous le doigt. */}
            <div className="jeu-suite">
              {suivant && <button type="button" className="bouton principal" ref={arrivee} onClick={suivant}>Niveau suivant</button>}
              {/* Sans lire : la même flèche que « Rejouer », et l'animal de celui qui prend la main. */}
              {relais && (
                <div className="jeu-relais" role="group" aria-label="Passer la main">
                  {passerA(connus)}
                  {/* La première fois à deux, l'autre enfant n'a pas d'étoiles : ce bouton montre tous les animaux. */}
                  {libres.length > 0 && (
                    <button type="button" className="bouton jeu-autres" ref={animaux === 'refermes' ? viser : undefined} aria-label={connus.length > 0 ? 'Un autre animal' : 'À qui le tour ?'} onClick={(e) => montrer(e, 'ouverts')}>
                      {libres.map((j) => <span key={j.id} aria-hidden="true">{j.dessin}</span>)}
                      <Picto nom="plus" />
                    </button>
                  )}
                </div>
              )}
              {/* Ensemble : s'il faut une rangée de plus, « Retour » n'y va pas seul. */}
              <div className="jeu-apres">
                <button type="button" className="bouton" ref={suivant ? undefined : arrivee} onClick={rejouer}><Picto nom="encore" />Rejouer</button>
                <button type="button" className="bouton" onClick={retour}>Retour</button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
