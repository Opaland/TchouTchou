import { useEffect, useRef, useState } from 'react'
import { contenu, COPIE_MAX, ecrireCopie, lireCopie, nomDeFichier, type Conforts, type Contenu, type RaisonRefus } from '../domaine/copie'
import { completer, type Completion, type Reste } from '../domaine/recuperation'
import type { Donnees } from '../domaine/sauvegarde'
import type { Effacee } from '../etat/decote'
import { annulerAppuisLents, appuisLents, reprendreAppuisLents } from '../etat/appuisLents'
import { annulerConforts, confortsEnPlus, lesConforts, reprendreConforts } from '../etat/conforts'
import { useEquipe } from '../etat/equipe'
import { copieAnnulable, useMagasin } from '../etat/magasin'
import { annulerReprise, jeuACopier, lireJeu, reprendreJeu } from '../jeu/progression'
import { effacerSauvegardes, remettreSauvegardes, sauvegardesDeCote, type Abimee } from './abimees'
import { sansRepetition, useDeuxGestes } from './appui'
import { telecharger } from './telecharger'
import { typo } from './typo'

const REFUS: Record<RaisonRefus, string> = {
  vide: 'Ce fichier est vide. Rien n’a été changé.',
  'trop-gros': 'Ce fichier est trop gros pour être une copie de TchouTchou. Rien n’a été changé.',
  illisible: 'Ce fichier ne se lit pas : ce n’est pas une copie de TchouTchou, ou elle est abîmée. Rien n’a été changé.',
  etranger: 'Ce fichier n’est pas une copie de TchouTchou. Rien n’a été changé.',
  'trop-recent': 'Cette copie vient d’une version plus récente de l’application. Rechargez la page pour la mettre à jour, puis recommencez. Rien n’a été changé.',
  'rien-a-relire': 'Plus rien ne peut être relu de cette sauvegarde abîmée. Rien n’a été changé. Gardez tout de même le fichier.',
}

/** Ce qui ne tient qu'une fois : l'appareil garde le sien. */
const RESTES: Record<Reste, string> = { piece: 'le plan de la pièce', cotes: 'les mesures des rails', atelier: 'le circuit en cours dans l’atelier' }

const enumerer = (parts: string[]) => (parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}`)

/** Ce que l'ajout apporterait, dit comme le reste ; chaîne vide si tout est déjà là. */
function apport(ici: Donnees, { donnees }: Completion): string {
  const a = contenu(ici)
  const b = contenu(donnees)
  const plus: Contenu = {
    caisses: (b.caisses ?? 1) - (a.caisses ?? 1),
    rails: b.rails - a.rails, autres: b.autres - a.autres, vehicules: b.vehicules - a.vehicules, circuits: b.circuits - a.circuits,
    profils: (b.profils ?? 0) - (a.profils ?? 0), defis: b.defis - a.defis, etoiles: b.etoiles - a.etoiles, ecartes: b.ecartes - a.ecartes, decors: b.decors - a.decors, decorsAilleurs: (b.decorsAilleurs ?? 0) - (a.decorsAilleurs ?? 0), piece: b.piece && !a.piece, enCours: b.enCours && !a.enCours,
  }
  const detail = [
    JSON.stringify(ici.cotes) !== JSON.stringify(donnees.cotes) ? 'vos mesures de rails' : '',
    donnees.decors !== ici.decors && b.decors <= a.decors && (b.decorsAilleurs ?? 0) <= (a.decorsAilleurs ?? 0) ? 'des décors' : '',
    donnees.favoris.filter((f) => f.monte).length - ici.favoris.filter((f) => f.monte).length > b.circuits - a.circuits ? 'des marques « monté »' : '',
  ]
  return enumerer([dire(plus), ...detail].filter(Boolean))
}

const pluriel = (n: number, mot: string, suite = '') => `${n} ${mot}${n > 1 ? 's' : ''}${suite && ` ${suite}${n > 1 ? 's' : ''}`}`

/** « 86 rails, 4 circuits gardés et une pièce dessinée » ; chaîne vide s'il n'y a rien. */
export function dire(c: Contenu): string {
  const parts = [
    c.caisses ? pluriel(c.caisses, 'caisse') : '',
    c.rails > 0 ? pluriel(c.rails, 'rail') : '',
    c.autres > 0 ? pluriel(c.autres, 'autre', 'pièce') : '',
    c.vehicules > 0 ? pluriel(c.vehicules, 'véhicule') : '',
    c.circuits > 0 ? pluriel(c.circuits, 'circuit', 'gardé') : '',
    c.profils ? `${pluriel(c.profils, 'profil')} par enfant` : '',
    c.decors > 0 ? pluriel(c.decors, 'décor', 'posé') : '',
    (c.decorsAilleurs ?? 0) > 0 ? `${pluriel(c.decorsAilleurs!, 'décor')} de circuits non gardés` : '',
    c.piece ? 'une pièce dessinée' : '',
    c.defis > 0 ? `${c.defis} ${c.defis > 1 ? 'défis réussis' : 'défi réussi'}` : '',
    c.etoiles > 0 ? `${pluriel(c.etoiles, 'étoile')} de circuits retirés` : '',
    c.ecartes > 0 ? pluriel(c.ecartes, 'circuit', 'écarté') : '',
    c.enCours ? 'un circuit en cours dans l’atelier' : '',
  ].filter(Boolean)
  return enumerer(parts)
}

/** Tous les décors, ceux des circuits qu'on ne garde plus compris. */
const enTout = (d: Donnees) => Object.values(d.decors).reduce((s, l) => s + l.length, 0)

/** Vingt caisses au plus : combien, dans la sauvegarde relue, n'ont pas de place ; chaîne vide si toutes entrent. */
const deTrop = (n: number, une: string, plusieurs: string) => (n > 0 ? ` L’application garde vingt caisses au plus : ${pluriel(n, 'caisse')} ${n > 1 ? plusieurs : une}.` : '')

const aDesEtoiles = (jeu: unknown) => typeof jeu === 'object' && jeu !== null && Object.keys(jeu).some((k) => k !== 'recus')

/** La reprise ajoute les étoiles du jeu sans en retirer : elle ne les « remplace » pas comme le reste. */
const AJOUTEES = 's’ajoutent à celles de l’appareil, sans rien en retirer.'

const leJour = (date: number) => new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/**
 * Tout est gardé sur l'appareil, et nulle part ailleurs : sans copie, un ménage du navigateur ou un
 * changement de téléphone emporte la caisse et les circuits. Un fichier les fait passer d'un appareil à l'autre.
 */
export function CopieDonnees() {
  const etat = useMagasin()
  const { reprendreCopie, completerCopie, annulerCopie, remettreANeuf } = etat
  const annulable = copieAnnulable(etat)
  const ajout = etat.avantCopie?.ajout
  const neuf = etat.avantCopie?.neuf
  const [aNeuf, setANeuf] = useState(false)
  const questionNeuf = useRef<HTMLDivElement>(null)
  const boutonNeuf = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!aNeuf) return
    questionNeuf.current?.scrollIntoView({ block: 'nearest' })
    questionNeuf.current?.focus({ preventScroll: true })
  }, [aNeuf])
  const [lue, setLue] = useState<{ donnees: Donnees; date: number | null; jeu: unknown; appuisLents?: boolean; conforts?: Conforts; abimee?: true } | null>(null)
  // `tour` change à chaque message, même répété : le même refus deux fois de suite se voit et s'annonce de nouveau.
  const [message, setMessage] = useState<{ ok: boolean; texte: string; tour: number; focus: boolean } | null>(null)
  const fichier = useRef<HTMLInputElement>(null)
  const reprendre = useRef<HTMLButtonElement>(null)
  const question = useRef<HTMLDivElement>(null)
  const retour = useRef<HTMLDivElement>(null)
  /** `focus` : la réponse à une question posée. Le clavier la suit, puisque les boutons de la question ont disparu. */
  const direMessage = (ok: boolean, texte: string, focus = false) => setMessage((m) => ({ ok, texte, focus, tour: (m?.tour ?? 0) + 1 }))

  // La question, puis le message, viennent sous les yeux et sous le clavier : pas sous le menu du bas.
  useEffect(() => {
    if (!lue) return
    question.current?.scrollIntoView({ block: 'nearest' })
    question.current?.focus()
  }, [lue])
  useEffect(() => {
    if (!message) return
    retour.current?.scrollIntoView({ block: 'nearest' })
    if (message.focus) retour.current?.focus()
  }, [message])

  /** `suite` : la question d'une copie à reprendre reste posée, on met seulement cet appareil à l'abri avant d'y répondre. */
  const enregistrer = (suite = false) => {
    const maintenant = Date.now()
    const donnees = useMagasin.getState()
    const nom = nomDeFichier(maintenant, { nom: donnees.nomCaisse, autres: donnees.autresCaisses.length })
    telecharger(ecrireCopie(donnees, maintenant, jeuACopier(), appuisLents(), lesConforts()), 'application/json', nom)
    if (!suite) setLue(null)
    const quoi = dire(contenu(donnees))
    const etoiles = aDesEtoiles(lireJeu())
    // « Il ne contient que… » puis « les étoiles sont avec » se contredirait : une seule phrase dit tout.
    const dedans = quoi
      ? `Il contient ${quoi}, et vos mesures de rails.${etoiles ? ' Les étoiles du jeu sont avec.' : ''}`
      : etoiles
        ? 'Il contient les étoiles du jeu et vos mesures de rails : la caisse est vide.'
        : 'Il ne contient que vos mesures de rails : la caisse est vide.'
    direMessage(true, `Le fichier ${nom} part avec vos téléchargements. ${dedans}`)
  }

  const choisir = async (f: File | undefined) => {
    if (!f) return
    setLue(null)
    // On ne lit pas en mémoire un fichier qui ne peut pas être une copie.
    const lecture = f.size > COPIE_MAX ? ({ ok: false, raison: 'trop-gros' } as const) : lireCopie(await f.text().catch(() => ''), Date.now())
    if (!lecture.ok) {
      direMessage(false, REFUS[lecture.raison])
      reprendre.current?.focus()
      return
    }
    setMessage(null)
    setLue({ donnees: lecture.donnees, date: lecture.date, jeu: lecture.jeu, appuisLents: lecture.appuisLents, conforts: lecture.conforts, abimee: lecture.abimee })
  }

  const ajouter = () => {
    if (!lue) return
    useEquipe.getState().oublierAvant()
    const ici = useMagasin.getState()
    const quoi = apport(ici, completer(ici, lue.donnees))
    const { sansPlace, caissesSansPlace } = completerCopie(lue.donnees)
    // Rien de la reprise d'avant ne doit s'annuler avec cet ajout : les étoiles du jeu n'y sont pas.
    reprendreJeu(undefined)
    reprendreAppuisLents(false)
    reprendreConforts()
    const plein = sansPlace > 0 ? ` La boîte est pleine : ${pluriel(sansPlace, 'circuit')} n’y ${sansPlace > 1 ? 'sont' : 'est'} pas entré${sansPlace > 1 ? 's' : ''}.` : ''
    const refusees = plein + deTrop(caissesSansPlace, 'n’est pas entrée', 'ne sont pas entrées')
    direMessage(true, `C’est ajouté : ${quoi}.${refusees}${refusees && ' Gardez le fichier.'}`, true)
    setLue(null)
  }

  const remplacer = () => {
    if (!lue) return
    // Reprise juste après une remise à neuf, l'annuler ramène ce qu'il y avait avant elle : les prénoms aussi.
    if (!(annulable && neuf)) useEquipe.getState().oublierAvant()
    reprendreCopie(lue.donnees)
    reprendreJeu(lue.jeu)
    reprendreAppuisLents(lue.appuisLents === true)
    reprendreConforts(lue.conforts)
    const quoi = dire(contenu(lue.donnees))
    direMessage(true, quoi ? `La copie est en place : ${quoi}, avec ses mesures de rails.` : 'La copie est en place : la caisse est vide.', true)
    setLue(null)
  }

  const toutANeuf = () => {
    useEquipe.getState().mettreANeuf(Boolean(annulable && neuf))
    remettreANeuf()
    // Les étoiles du jeu et les réglages restent : rien d'une reprise d'avant ne doit s'annuler avec ceci.
    reprendreJeu(undefined)
    reprendreAppuisLents(false)
    reprendreConforts()
    setLue(null)
    setANeuf(false)
    direMessage(true, 'C’est remis à neuf : la caisse, « Mes circuits », la pièce et l’atelier sont vides.', true)
  }

  const abimees = sauvegardesDeCote()
  const enregistrerAbimee = ({ texte, fichier: nom }: Abimee) => {
    telecharger(texte, 'text/plain', nom)
    direMessage(true, `Le fichier ${nom} part avec vos téléchargements.`)
  }

  // Les copies effacées restent sous la main tant qu'on reste sur cet écran.
  const [effacees, setEffacees] = useState<Effacee[]>([])
  const effacement = useDeuxGestes()
  const effacer = () => {
    setEffacees(effacerSauvegardes())
    direMessage(true, abimees.length > 1 ? `Les ${abimees.length} sauvegardes abîmées sont effacées.` : 'La sauvegarde abîmée est effacée.', true)
  }
  const remettre = () => {
    const toutes = remettreSauvegardes(effacees)
    if (toutes) setEffacees([])
    direMessage(toutes, toutes ? 'C’est annulé : rien n’est effacé.' : 'La place manque sur cet appareil pour les remettre. Restez sur cet écran : libérez de la place, puis recommencez.', true)
  }

  const ici = dire(contenu(etat))
  // Seule la sauvegarde de l'application se relit : les étoiles et les réglages du train, non.
  const aide = [
    abimees.some((a) => a.sorte === 'application') ? ' « Reprendre une copie » en relit ce qui peut l’être, sans rien retirer.' : '',
    abimees.some((a) => a.sorte !== 'application') ? ' Les fichiers des étoiles du jeu et du train, eux, ne se relisent pas.' : '',
  ].join('')
  const dedans = lue ? dire(contenu(lue.donnees)) : ''
  const etoilesLues = aDesEtoiles(lue?.jeu)
  const apporte = dedans
    ? `contient ${dedans}, et ses mesures de rails.${etoilesLues ? ` Les étoiles du jeu sont avec : elles ${AJOUTEES}` : ''}`
    : etoilesLues
      ? `ne contient pas de caisse : seulement des mesures de rails et les étoiles du jeu. Ces étoiles ${AJOUTEES}`
      : 'ne contient pas de caisse : seulement des mesures de rails.'
  const allumera = [...(lue?.appuisLents && !appuisLents() ? ['« Appuis lents »'] : []), ...confortsEnPlus(lue?.conforts)]
  const fait = lue?.abimee ? completer(etat, lue.donnees) : null
  const nouveau = fait ? apport(etat, fait) : ''
  const restes = fait?.reste.length ? ` Ce que cet appareil a déjà reste tel quel : ${enumerer(fait.reste.map((r) => RESTES[r]))}.` : ''
  const caissesEnTrop = fait ? deTrop(fait.caissesSansPlace, 'n’entrera pas', 'n’entreront pas') : ''
  const neRienChanger = () => {
    setLue(null)
    direMessage(true, 'Rien n’a été changé.')
    reprendre.current?.focus()
  }

  return (
    <div className="copie">
      <p>
        {typo(
          'Tout reste sur cet appareil, et nulle part ailleurs. Une copie dans un fichier fait passer toutes vos caisses et leurs noms, les mesures, la pièce, les circuits gardés et leurs décors sur un autre appareil, ou les sauve d’un ménage du navigateur.',
        )}
      </p>
      <div className="actions">
        <button type="button" className="bouton" onClick={() => enregistrer()}>
          Enregistrer une copie
        </button>
        <button ref={reprendre} type="button" className="bouton" onClick={() => fichier.current?.click()}>
          Reprendre une copie
        </button>
        <input
          ref={fichier}
          type="file"
          accept="application/json,.json,text/plain,.txt"
          hidden
          aria-label="Fichier de copie"
          onChange={(e) => {
            void choisir(e.target.files?.[0])
            // Le même fichier doit pouvoir être choisi deux fois de suite.
            e.target.value = ''
          }}
        />
      </div>
      {abimees.length > 0 && (
        <div className="avis sauvegarde-abimee">
          <p>
            {typo(`Une sauvegarde abîmée a été mise de côté, pour ne rien perdre. Enregistrez-la dans un fichier et gardez-le.${aide}`)}
          </p>
          <div className="actions">
            {abimees.map((a) => (
              <button key={a.fichier} type="button" className="bouton" onClick={() => enregistrerAbimee(a)}>
                {a.bouton}
              </button>
            ))}
            <button type="button" className="bouton discret" {...effacement.props} onClick={(e) => effacement.appuyer(e, effacer)}>
              {effacement.arme ? 'Oui, effacer pour de bon' : abimees.length > 1 ? `Effacer les ${abimees.length} sauvegardes abîmées` : 'Effacer la sauvegarde abîmée'}
            </button>
          </div>
        </div>
      )}
      {effacees.length > 0 && (
        <div className="avis sauvegardes-effacees">
          <p>{typo('Tant que vous restez sur cet écran, l’effacement se rattrape.')}</p>
          <div className="actions">
            <button type="button" className="bouton" onClick={remettre}>
              Annuler l’effacement
            </button>
          </div>
        </div>
      )}
      {lue && !fait && (
        <div ref={question} className="avis question-copie" role="group" aria-label="Reprendre cette copie ?" tabIndex={-1}>
          <p>
            {typo(`Cette copie${lue.date ? ` du ${leJour(lue.date)}` : ''} ${apporte}${allumera.length > 0 ? ` Elle allumera aussi ${enumerer(allumera)}.` : ''}`)}
          </p>
          <p>
            <strong>{typo(ici ? `${etat.autresCaisses.length > 0 && lue.donnees.autresCaisses.length === 0 ? 'Elle ne contient qu’une seule caisse. ' : ''}${enTout(etat) > 0 && enTout(lue.donnees) === 0 ? 'Elle n’a aucun décor. ' : ''}Elle remplacera tout ce qu’il y a sur cet appareil : ${ici}, et vos mesures de rails.` : annulable && neuf ? 'Cet appareil vient d’être vidé : après cette copie, vous pourrez encore retrouver ce qu’il avait avant.' : 'Cet appareil est vide : rien ne sera perdu.')}</strong>
          </p>
          <div className="actions">
            <button type="button" className="bouton principal" onClick={remplacer}>
              Remplacer par la copie
            </button>
            {ici && (
              <button type="button" className="bouton" onClick={() => enregistrer(true)}>
                Enregistrer d’abord cet appareil
              </button>
            )}
            <button
              type="button"
              className="bouton discret"
              onClick={neRienChanger}
            >
              Ne rien changer
            </button>
          </div>
        </div>
      )}
      {fait && (
        <div ref={question} className="avis question-copie" role="group" aria-label="Reprendre cette sauvegarde abîmée ?" tabIndex={-1}>
          <p>{typo(`Ce fichier est une sauvegarde abîmée. Tout n’a peut-être pas pu être relu : gardez-le.${restes}${caissesEnTrop}`)}</p>
          <p>
            <strong>{typo(nouveau ? `Sans rien retirer de cet appareil, elle y ajoutera : ${nouveau}.` : 'Tout ce qui peut y être ajouté est déjà sur cet appareil.')}</strong>
          </p>
          <div className="actions">
            {nouveau && (
              <button type="button" className="bouton principal" onClick={ajouter}>
                Ajouter ce qui a été relu
              </button>
            )}
            <button type="button" className="bouton discret" onClick={neRienChanger}>
              {nouveau ? 'Ne rien changer' : 'Fermer'}
            </button>
          </div>
        </div>
      )}
      {/* La région existe toujours : un lecteur d'écran annonce ce qui y arrive, pas ce qui naît avec elle. */}
      <div ref={retour} className="retour-copie" role="status" tabIndex={-1}>
        {message && (
          <p key={message.tour} className={message.ok ? 'avis' : 'avis alerte'}>
            {typo(message.texte)}
          </p>
        )}
      </div>
      {annulable && (
        <div className="avis annulation-copie">
          <p>{typo(`${neuf ? 'Vous avez vidé' : ajout ? 'Une sauvegarde abîmée a complété' : 'Une copie a remplacé'} ce qu’il y avait sur cet appareil. Tant que vous ne changez rien et que la page reste ouverte, cela se rattrape.`)}</p>
          <div className="actions">
            <button
              type="button"
              className="bouton"
              onClick={() => {
                annulerCopie()
                annulerReprise()
                annulerAppuisLents()
                annulerConforts()
                useEquipe.getState().rendre()
                const quoi = dire(contenu(useMagasin.getState()))
                direMessage(true, quoi ? `C’est annulé : cet appareil a retrouvé ${quoi}, et ses mesures.` : 'C’est annulé : cet appareil est de nouveau vide.', true)
              }}
            >
              {neuf ? 'Tout remettre comme avant' : ajout ? 'Annuler cet ajout' : 'Annuler ce remplacement'}
            </button>
          </div>
        </div>
      )}
      <h3>Pour un autre groupe, ou un autre enfant</h3>
      {!aNeuf ? (
        <>
          <p>{typo('Vider la caisse ne retire que les rails et les trains. Ici, on repart de zéro.')}</p>
          <div className="actions">
            <button ref={boutonNeuf} type="button" className="bouton discret" onClick={() => setANeuf(true)}>
              Tout remettre à neuf
            </button>
          </div>
        </>
      ) : (
        <div ref={questionNeuf} className="avis alerte question question-neuf" role="group" aria-labelledby="titre-neuf" tabIndex={-1}>
          <h4 id="titre-neuf">{typo('Tout remettre à neuf ?')}</h4>
          <p>
            <strong>{typo(ici ? `Partiront : ${ici}.` : 'Il n’y a ni rail ni circuit gardé sur cet appareil.')}</strong>
            {typo(' Partiront aussi le montage en cours, les prénoms du montage à deux et la mémoire des idées déjà vues.')}
          </p>
          <p>{typo('Resteront : les mesures des rails, les étoiles du jeu de la gare et les réglages.')}</p>
          <div className="actions">
            <button
              type="button"
              className="bouton"
              onClick={() => {
                setANeuf(false)
                requestAnimationFrame(() => boutonNeuf.current?.focus())
              }}
            >
              Non, ne rien changer
            </button>
            {ici && (
              <button type="button" className="bouton" onClick={() => enregistrer(true)}>
                Enregistrer d’abord une copie
              </button>
            )}
            <button type="button" className="bouton" onKeyDown={sansRepetition} onClick={toutANeuf}>
              Oui, tout remettre à neuf
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
