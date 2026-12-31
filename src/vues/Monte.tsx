import { useRef, useState } from 'react'
import type { Circuit } from '../domaine/circuit'
import { libelleMonte, trouver } from '../domaine/montes'
import { FAVORIS_MAX, type Monte } from '../domaine/sauvegarde'
import { useJeuTranquille } from '../etat/jeuTranquille'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'
import { useFocusRecu } from './appui'
import { typo } from './typo'

/** La marque « déjà monté » : un drapeau et des mots, jamais la couleur seule. */
export function MarqueMonte({ monte, court = false }: { monte: Monte; court?: boolean }) {
  const [maintenant] = useState(() => Date.now())
  if (useJeuTranquille()) return null
  return (
    <p className="marque-monte">
      <Icone nom="drapeau" />
      {court ? 'Déjà monté' : typo(libelleMonte(monte, maintenant))}
    </p>
  )
}

/**
 * Le gros bouton. Il ne retire jamais rien : un petit doigt qui retape dessus,
 * vite ou lentement, ne perd ni le drapeau ni le compte des fois.
 * Juste après l'appui il reste en place, enfoncé et sans effet ; à la visite
 * suivante il dit « Monté encore une fois », et le retrait passe par un lien discret.
 */
export function BoutonMonte({ circuit, monte }: { circuit: Circuit; monte: Monte | undefined }) {
  const { marquage, marquerMonte, retirerMonte } = useMagasin()
  const vientDeMarquer = marquage?.id === circuit.id && marquage.sens === 'monte' && !marquage.annule
  const encore = Boolean(monte) && !vientDeMarquer
  const gros = useRef<HTMLButtonElement>(null)
  const recu = useFocusRecu()
  const fois = monte?.fois ?? 0
  if (useJeuTranquille()) return null
  return (
    <>
      <button
        type="button"
        ref={gros}
        className="bouton monte"
        aria-disabled={vientDeMarquer || undefined}
        onClick={(e) => {
          if (!vientDeMarquer && !recu.ignore(e)) marquerMonte(circuit)
        }}
      >
        <Icone nom={vientDeMarquer ? 'pose' : 'drapeau'} />
        {encore ? 'Monté encore une fois' : typo('On l’a monté !')}
      </button>
      {encore && (
        <button
          type="button"
          className="bouton discret enlever-drapeau"
          onClick={() => {
            retirerMonte(circuit)
            // Ce bouton s'en va : au clavier, le focus va à son voisin, qui n'obéit pas au second Entrée du même geste.
            recu.arriver()
            gros.current?.focus({ preventScroll: true })
          }}
        >
          {/* Les montages partent avec le drapeau : on le dit avant, pas seulement après. */}
          {fois > 1 ? typo(`Enlever le drapeau et ses ${fois} montages`) : 'Enlever le drapeau'}
        </button>
      )}
    </>
  )
}

/** La boîte pleine s'adresse au parent : c'est lui qui range, on le vouvoie. */
export const BOITE_PLEINE = typo(`La boîte est pleine : ${FAVORIS_MAX} circuits gardés. Enlevez-en un dans « Mes circuits » pour garder celui-ci.`)

/** Les confettis de la fête : six pastilles aux couleurs des wagons du menu. */
const CONFETTIS = ['rouge', 'jaune', 'bleu', 'vert', 'jaune', 'rouge'] as const

/**
 * La petite fête qui suit « On l'a monté ! », avec de quoi se rattraper : le
 * drapeau se plante, un train entier passe, quelques confettis tombent. Sans
 * animation (réglage de l'appareil), tout est là, posé.
 * Le cadre annoncé est toujours là, vide : c'est son contenu qui change, et
 * « Annuler » reste hors de lui pour ne pas être lu avec le bravo. Après
 * « Annuler », le cadre garde sa taille : ce qui est dessous ne remonte pas
 * sous le doigt. `rappel` : une ligne de plus sous le bravo (pièces manquantes).
 * `muet` : la voix de l'appareil dit déjà le bravo, un lecteur d'écran ne le lit pas par-dessus.
 * `sansTrain` : un petit train roule déjà à l'écran, la fête n'en fait pas passer un second.
 */
export function Fete({ circuit, rappel, sansTrain, muet }: { circuit: Circuit; rappel?: string; sansTrain?: boolean; muet?: boolean }) {
  const { marquage, annulerMarquage, collection } = useMagasin()
  const tranquille = useJeuTranquille()
  // « Jeu tranquille » : pas de fête, mais la boîte pleine se dit toujours.
  const ici = marquage?.id === circuit.id && !(tranquille && marquage.sens !== 'plein') ? marquage : null
  const enFete = ici?.sens === 'monte' && !ici.annule
  // Décidé quand la fête commence : le petit train mis en pause ensuite n'en fait pas surgir un second.
  const [choix, setChoix] = useState({ enFete, seul: sansTrain })
  if (choix.enFete !== enFete) setChoix({ enFete, seul: sansTrain })
  // Le drapeau enlevé emporte le compte des fois : on le dit, tant qu'« Annuler » peut encore le rendre.
  const perdues = ici?.sens === 'retire' ? (trouver(ici.avant, circuit)?.monte?.fois ?? 0) : 0
  const retrait = perdues > 1 ? `Tu as enlevé le drapeau et ses ${perdues} montages.` : 'Tu as enlevé le drapeau.'
  return (
    <div className={ici ? `avis fete ${ici.sens === 'plein' ? 'alerte' : 'bravo'}${enFete ? ' fetee' : ''}` : 'fete'}>
      <div role="status" aria-live={muet && ici?.sens !== 'plein' ? 'off' : undefined}>
        {ici?.sens === 'monte' && (
          <div className={choix.seul ? 'decor seul' : 'decor'} aria-hidden="true">
            {enFete && (
              <>
                {/* Venu de la planche, c'est son étoile qu'on gagne. */}
                <span className={collection ? 'fanion gagnee' : 'fanion'}>
                  <Icone nom={collection ? 'etoile' : 'drapeau'} />
                </span>
                {/* Vide, il garde sa place parmi ses voisins : les confettis se rangent par leur rang. */}
                <span className="convoi">
                  {!choix.seul && (
                    <>
                      <Icone nom="wagon" />
                      <Icone nom="wagon" />
                      <Icone nom="locomotive" />
                    </>
                  )}
                </span>
                {CONFETTIS.map((teinte, i) => (
                  <span key={i} className={`confetti ${teinte}`} />
                ))}
              </>
            )}
          </div>
        )}
        {ici && (
          <p>
            {ici.sens === 'plein' ? (
              <strong>{BOITE_PLEINE}</strong>
            ) : (
              <>
                <strong>{typo(ici.annule ? 'C’est annulé.' : ici.sens === 'monte' ? 'Bravo, tu l’as monté !' : retrait)}</strong>
                {ici.sens === 'monte' && !ici.annule && typo(collection ? ' Ton étoile est allumée.' : ' Il est rangé dans « Mes circuits ».')}
              </>
            )}
          </p>
        )}
        {ici?.sens === 'monte' && rappel && <p className="rappel">{rappel}</p>}
      </div>
      {ici && ici.sens !== 'plein' && (
        <button type="button" className="bouton" aria-disabled={ici.annule || undefined} onClick={() => !ici.annule && annulerMarquage()}>
          Annuler
        </button>
      )}
    </div>
  )
}
