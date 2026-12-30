import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { dejaDit, marquerDit, useHorsLigne, type HorsLigne } from '../etat/horsLigne'
import { dansSafari, installer, quelAppareil, refuserInstallation, safariMac, useInstallation, type Reponse } from '../etat/installation'
import { useMaj } from '../etat/maj'
import { useMagasin } from '../etat/magasin'
import { contenu } from '../domaine/copie'
import { creerGarde, sansRepetition } from './appui'
import { dire } from './CopieDonnees'
import { Icone } from './Icone'
import { typo } from './typo'

const ENCRE = '#1f2a25'
const ROUGE = '#d63a2f'

/** Le carré d'où sort une flèche : le dessin de « Partager » sur iPhone et iPad. */
const Partager = ({ x, y }: { x: number; y: number }) => (
  <path transform={`translate(${x} ${y})`} d="M7 10H3v16h18V10h-4M12 18V1M6.5 6.5L12 1l5.5 5.5" fill="none" stroke="#2a5fb0" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
)

/** Premier geste : « Partager », rangé sous le bouton de menu en bas de l'iPhone, en haut à droite sur l'iPad. */
function DessinPartager({ ipad }: { ipad: boolean }) {
  return ipad ? (
    <svg viewBox="0 0 200 150" aria-hidden="true">
      <rect x="4" y="4" width="192" height="142" rx="12" fill="#fff" stroke={ENCRE} strokeWidth="4" />
      <path d="M6 48h188" stroke="#c9d6cf" strokeWidth="2" />
      <rect x="50" y="17" width="78" height="18" rx="9" fill="#e4ece7" />
      <Partager x={151} y={12} />
      <circle cx="163" cy="26" r="20" fill="none" stroke={ROUGE} strokeWidth="4" />
      <rect x="22" y="64" width="70" height="60" rx="8" fill="#3f9a6f" />
      <path d="M106 72h68M106 90h68M106 108h42" stroke="#c9d6cf" strokeWidth="7" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 200 150" aria-hidden="true">
      <path d="M36 -10v140a16 16 0 0 0 16 16h96a16 16 0 0 0 16-16V-10z" fill="#fff" stroke={ENCRE} strokeWidth="4" />
      <rect x="50" y="6" width="42" height="30" rx="6" fill="#3f9a6f" />
      <rect x="47" y="112" width="72" height="20" rx="10" fill="#e4ece7" />
      <circle cx="140" cy="122" r="14" fill="#e4ece7" />
      <path d="M133 122h.01M140 122h.01M147 122h.01" stroke={ENCRE} strokeWidth="4" strokeLinecap="round" />
      <path d="M100 44h48a8 8 0 0 1 8 8v36a8 8 0 0 1-8 8l-8 9-8-9h-32a8 8 0 0 1-8-8V52a8 8 0 0 1 8-8z" fill="#eef6f0" stroke="#6f8a7c" strokeWidth="2" />
      <Partager x={112} y={55} />
      <circle cx="124" cy="69" r="20" fill="none" stroke={ROUGE} strokeWidth="4" />
    </svg>
  )
}

/** Second geste : dans la liste qui s'ouvre, la ligne au carré avec un plus. */
function DessinAjouter() {
  return (
    <svg viewBox="0 0 200 150" aria-hidden="true">
      <rect x="14" y="4" width="172" height="160" rx="14" fill="#fff" stroke={ENCRE} strokeWidth="4" />
      <path d="M30 26h64M30 44h96" stroke="#c9d6cf" strokeWidth="7" strokeLinecap="round" />
      <rect x="24" y="60" width="152" height="42" rx="10" fill="#eef6f0" stroke={ROUGE} strokeWidth="4" />
      <text x="34" y="86" fontSize="13" fontWeight="700" fill={ENCRE} textLength="104" lengthAdjust="spacingAndGlyphs">
        Sur l’écran d’accueil
      </text>
      <path d="M147 71h20v20h-20zM157 75.5v11M151.5 81h11" fill="none" stroke="#2a5fb0" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30 122h84" stroke="#c9d6cf" strokeWidth="7" strokeLinecap="round" />
    </svg>
  )
}

/** L'icône ouvre une caisse à part : ce qu'il y a ici se met à l'abri avant le premier geste. Rien ici, rien à en dire. */
function CopieDAbord() {
  const garde = useMagasin((m) => dire(contenu(m)) !== '')
  if (!garde) return null
  return (
    <p className="note copie-d-abord">
      {typo(
        'Avant de commencer : la nouvelle icône s’ouvre avec une caisse vide, car Safari ne lui passe ni vos rails ni vos circuits. Pour les retrouver, enregistrez d’abord une copie de secours dans les Réglages de cette page, puis reprenez-la dans ceux de la nouvelle icône.',
      )}
    </p>
  )
}

/** Les gestes de Safari, en images : Apple ne laisse aucune page proposer elle-même l'installation. */
function Gestes({ ipad }: { ipad: boolean }) {
  return (
    <div className="gestes">
      <CopieDAbord />
      {!dansSafari() && <p>{typo('Ouvrez d’abord TchouTchou dans Safari. Ensuite :')}</p>}
      <ol>
        <li>
          <DessinPartager ipad={ipad} />
          <p>
            {typo(
              ipad
                ? 'Touchez « Partager », le carré avec une flèche, en haut à droite.'
                : 'Touchez « Partager », le carré avec une flèche. S’il ne se voit pas, touchez d’abord le bouton de menu, à côté de l’adresse.',
            )}
          </p>
        </li>
        <li>
          <DessinAjouter />
          <p>{typo('Descendez dans la liste, touchez « Sur l’écran d’accueil », puis « Ajouter ».')}</p>
        </li>
      </ol>
      <p className="note">{typo('Ouvrez la nouvelle icône une première fois avec du réseau.')}</p>
    </div>
  )
}

type Suites = Record<Reponse | 'attente', string>
const SUITES: Suites = {
  attente: 'Le navigateur vous pose la question.',
  oui: 'L’installation est lancée : l’icône arrive avec vos autres applications.',
  non: 'D’accord, on n’en reparle pas. Le chemin reste dans Réglages.',
  souci: 'Le navigateur n’a pas pu ouvrir sa question. Le chemin reste dans Réglages.',
}

/** Déjà dans Réglages, on n'y renvoie pas : la marche à suivre est juste dessous. */
const SUITES_REGLAGES: Suites = { ...SUITES, non: 'D’accord, rien n’est installé.', souci: 'Le navigateur n’a pas pu ouvrir sa question.' }

/** Ce qui suit un appui. Le bouton touché disparaît : le focus va à la phrase qui le remplace. */
function useSuite(suites = SUITES) {
  const [suite, setSuite] = useState<Reponse | 'attente' | null>(null)
  const phrase = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (suite) phrase.current?.focus({ preventScroll: true })
  }, [suite])
  const lancer = () => {
    setSuite('attente')
    void installer().then(setSuite)
  }
  const dit = suite && (
    <p ref={phrase} tabIndex={-1} className="suite" role="status">
      {typo(suites[suite])}
    </p>
  )
  return { suite, dit, lancer, refuser: () => (refuserInstallation(), setSuite('non')) }
}

const estPomme = () => ['iphone', 'ipad'].includes(quelAppareil())
/** Ailleurs, on ne nomme pas l'appareil : une tablette peut se faire passer pour un ordinateur. */
const surEcranDAccueil = () => estPomme() || quelAppareil() === 'android'
const NOM_BOUTON = () => (surEcranDAccueil() ? 'Mettre sur l’écran d’accueil' : 'Installer TchouTchou')
const TITRE = () => (surEcranDAccueil() ? 'TchouTchou sur l’écran d’accueil' : 'Installer TchouTchou')

const useProposee = () => useInstallation(({ offre, installee, refuse }) => !installee && !refuse && (offre !== null || estPomme()))

/** Lancée par la ligne du haut : la carte arrive sous le doigt, un second appui n'y répond pas. */
const garde = creerGarde()

/**
 * La ligne courte en tête de l'écran, qui mène à la carte. Elle ne se décide qu'à l'ouverture de l'écran : une offre
 * qui arrive ensuite n'a que la carte. Une fois répondu, sa place reste, vide : rien ne remonte sous le doigt.
 */
export function AccesInstaller() {
  const proposee = useProposee()
  const [alOuverture] = useState(proposee)
  if (!alOuverture) return null
  const mener = (e: MouseEvent) => {
    garde.partir(e.timeStamp)
    const carte = document.querySelector<HTMLElement>('.installer')
    carte?.scrollIntoView({ block: 'start' })
    carte?.focus({ preventScroll: true })
  }
  return (
    <button type="button" className="acces-installer" style={proposee ? undefined : { visibility: 'hidden' }} onKeyDown={sansRepetition} onClick={mener}>
      <Icone nom="plus" />
      {typo(TITRE())}
    </button>
  )
}

/**
 * La proposition, en bas de « Mes rails » et de « Mes circuits » : les écrans du parent, et sous tout le reste,
 * pour ne rien pousser sous le doigt quand le navigateur se décide. Une réponse suffit, on n'y revient plus.
 */
export function Installer() {
  const offre = useInstallation((s) => s.offre)
  const proposee = useProposee()
  const { dit, lancer, refuser } = useSuite()
  const appareil = quelAppareil()
  if (!dit && !proposee) return null
  const tropTot = (e: MouseEvent) => {
    if (!garde.tropTot(e.timeStamp)) return
    e.preventDefault()
    e.stopPropagation()
  }
  return (
    <section className="avis installer" aria-label="Installer TchouTchou" tabIndex={-1} onClickCapture={tropTot}>
      {dit || (
        <>
          <p>
            <strong>{typo(TITRE())}</strong>
            <br />
            Une icône à toucher, comme vos autres applications.
          </p>
          {offre ? (
            <div className="actions">
              <button type="button" className="bouton" onClick={lancer}>
                {NOM_BOUTON()}
              </button>
              <button type="button" className="bouton discret" onClick={refuser}>
                Pas maintenant
              </button>
            </div>
          ) : (
            <>
              <details>
                <summary>Voir les deux gestes</summary>
                <Gestes ipad={appareil === 'ipad'} />
              </details>
              <button type="button" className="bouton discret" onClick={refuser}>
                Pas maintenant
              </button>
            </>
          )}
        </>
      )}
    </section>
  )
}

/** La place : la réserve que la construction annonce (« precache … KiB »), à revoir quand elle change nettement. */
const ETATS: Record<HorsLigne, string> = {
  pret: 'Prêt sans réseau : TchouTchou s’ouvre et marche sans Internet. Il en faut seulement pour compter avec des photos, demander à Claude et entendre les vrais sons du train ; sans réseau, l’application fabrique les siens. Il occupe environ 4,5 Mo sur cet appareil.',
  encours: 'Pas encore prêt : TchouTchou se garde sur cet appareil. Laissez-le ouvert encore un peu, avec du réseau.',
  manque: 'Pas encore prêt : tout n’a pas pu être gardé sur cet appareil. Rouvrez TchouTchou avec du réseau : il recommencera.',
  impossible: 'Ce navigateur ne garde pas TchouTchou : il faut du réseau pour l’ouvrir.',
}

/** Dans Réglages, le chemin reste toujours là, même après un refus. */
export function InstallerReglages() {
  const { offre, installee, offreVue } = useInstallation()
  const etat = useHorsLigne((s) => s.etat)
  const { suite, dit, lancer } = useSuite(SUITES_REGLAGES)
  const appareil = quelAppareil()
  return (
    <>
      <h2>{surEcranDAccueil() ? 'Sur l’écran d’accueil' : 'Installer TchouTchou'}</h2>
      <div className="installation">
        {dit}
        {suite === 'attente' || suite === 'oui' ? null : installee ? (
          <p>TchouTchou est installé sur cet appareil.</p>
        ) : offre ? (
          <button type="button" className="bouton" onClick={lancer}>
            {NOM_BOUTON()}
          </button>
        ) : appareil === 'iphone' || appareil === 'ipad' ? (
          <Gestes ipad={appareil === 'ipad'} />
        ) : offreVue ? (
          <p>{typo('Ce navigateur sait installer TchouTchou, mais il ne pose sa question qu’une fois par visite. Fermez la page et rouvrez-la : le bouton revient ici. Ou cherchez « Installer » ou « Ajouter à l’écran d’accueil » dans le menu du navigateur. Si rien n’y est, c’est peut-être déjà fait.')}</p>
        ) : safariMac() ? (
          <div className="gestes">
            <CopieDAbord />
            <p>{typo('Dans la barre de menus du Mac, choisissez « Fichier », puis « Ajouter au Dock ». Ouvrez ensuite la nouvelle icône une première fois avec du réseau.')}</p>
          </div>
        ) : appareil === 'android' || appareil === 'linux-tactile' ? (
          <p>{typo('Ouvrez le menu du navigateur et cherchez « Ajouter à l’écran d’accueil » ou « Installer l’application ». Si rien n’y est, ce navigateur ne sait pas le faire, ou c’est déjà fait.')}</p>
        ) : (
          <p>{typo('Ce navigateur ne propose pas d’installer TchouTchou, ou c’est déjà fait. La page marche de la même façon.')}</p>
        )}
      </div>
      <h2>Sans réseau</h2>
      <p className="installation etat-sans-reseau">{typo(ETATS[etat])}</p>
    </>
  )
}

/** Le temps de lire l'avis. L'état reste ensuite dans Réglages. */
const DUREE_AVIS = 5000
/** Ce que l'avis ne recouvre jamais : ce qui se touche, les titres et les cartes, dont celle de l'installation. */
const A_LAISSER = 'main :is(button, a, summary, input, select, textarea, label, h1, h2, .avis, .barre-suite, .barre-bas)'
const ECART = 6

/** L'avis touche-t-il quelque chose qu'il doit laisser ? */
const recouvre = (avis: DOMRect) =>
  [...document.querySelectorAll(A_LAISSER)].some((e) => {
    const r = e.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && r.left < avis.right && r.right > avis.left && r.top < avis.bottom && r.bottom > avis.top
  })

/** La place libre la plus basse au-dessus du menu, en pixels d'écran ; `null` s'il n'y en a pas. */
function placeLibre(avis: DOMRect): number | null {
  const menu = document.querySelector('nav.train')?.getBoundingClientRect().top ?? window.innerHeight
  const bas = Math.min(menu, window.innerHeight) - ECART
  let haut = bas - avis.height
  const genes = [...document.querySelectorAll(A_LAISSER)]
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0 && r.left < avis.right + ECART && r.right > avis.left - ECART)
  // On remonte au-dessus de chaque gêne, jusqu'à n'en toucher aucune.
  for (;;) {
    if (haut < ECART) return null
    const dessous = genes.filter((r) => r.top < haut + avis.height + ECART && r.bottom > haut - ECART)
    if (dessous.length === 0) return haut
    haut = Math.min(...dessous.map((r) => r.top)) - ECART - avis.height - 1
  }
}

function usePageVisible() {
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible')
  useEffect(() => {
    const suivre = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', suivre)
    return () => document.removeEventListener('visibilitychange', suivre)
  }, [])
  return visible
}

/**
 * « Prêt sans réseau », une seule fois. Jamais pendant un montage, page cachée, ni avec une nouvelle version à
 * annoncer. Interrompu, il n'est pas compté comme dit : il revient. Posé dans la page, là où il ne couvre aucun
 * bouton, il défile avec elle.
 */
export function PretSansReseau({ ici }: { ici: boolean }) {
  const pret = useHorsLigne((s) => s.etat === 'pret')
  const maj = useMaj((s) => s.prete)
  const vue = usePageVisible()
  if (!pret || !ici || maj || !vue) return null
  return <AvisPret />
}

function AvisPret() {
  const [fini, setFini] = useState(dejaDit)
  const [haut, setHaut] = useState<number | null>(null)
  const avis = useRef<HTMLParagraphElement>(null)
  const pose = haut !== null
  const finir = () => {
    marquerDit()
    setFini(true)
  }
  // Un instant après la région vide : un lecteur d'écran n'annonce que ce qui arrive dans une région déjà là.
  // Et la page change encore sous lui (les idées arrivent) : la place se vérifie tant qu'il est là.
  useEffect(() => {
    if (fini) return
    const placer = () => {
      const cadre = avis.current?.getBoundingClientRect()
      if (!cadre) return
      setHaut((avant) => {
        if (avant !== null && !recouvre(cadre)) return avant
        const libre = placeLibre(cadre)
        return libre === null ? null : libre + window.scrollY
      })
    }
    const veille = window.setInterval(placer, 300)
    return () => window.clearInterval(veille)
  }, [fini])
  useEffect(() => {
    if (!pose || fini) return
    const fin = window.setTimeout(finir, DUREE_AVIS)
    return () => window.clearTimeout(fin)
  }, [pose, fini])
  return (
    <div className="pret-sans-reseau" role="status" style={{ top: haut ?? 0 }}>
      {/* Un doigt qui le vise l'écarte, sans rien toucher d'autre. */}
      {!fini && (
        <p ref={avis} className={pose ? undefined : 'attend'} onClick={finir}>
          <Icone nom="pose" />
          Prêt sans réseau
        </p>
      )}
    </div>
  )
}
