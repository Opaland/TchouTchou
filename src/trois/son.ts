import type { ModeleLoco } from '../domaine/locomotives'
import type { CoinVivant } from '../babylon/vie'
import { GAINS, lirePreferences } from '../etat/preferences'
import {
  aRedemander,
  avanceDuRythme,
  avertisseurLibre,
  AVERTISSEURS,
  BAISSE,
  boucler,
  CALCULES,
  CARILLON,
  gainAllure,
  hertz,
  intervalleEchappement,
  lectureCarillon,
  MIX,
  MOTEURS,
  prochainCoup,
  RAPPEL,
  SONS,
  sonsUtiles,
  vitesseDeLecture,
  VOLUMES,
  type Besoins,
  type IdSon,
} from '../domaine/sons'

/** Où en est chaque enregistrement : demandé, prêt à jouer, ou resté introuvable. */
export type EtatFichier = 'attente' | 'pret' | 'echec'

/** Ce que le son dit de lui-même, pour les parcours de test. */
export interface SondeSon {
  /** Les seuls fichiers demandés jusqu'ici. */
  fichiers: Partial<Record<IdSon, EtatFichier>>
  /** Le moteur de la locomotive choisie : enregistrement en boucle, ou calcul. */
  moteur: 'synthese' | 'fichier'
  /** Vitesse de lecture de la boucle du moteur ; 0 quand le moteur est calculé. */
  lecture: number
  /** Coups d'échappement enregistrés déjà lancés. */
  echappements: number
  /** D'où venait le dernier coup d'avertisseur. */
  avertisseur: 'synthese' | 'fichier' | null
  carillons: number
  /** « Toc » rendus à un appui fait pendant que l'avertisseur sonnait. */
  rappels: number
  clochettes: number
  sonnettes: number
  /** Bruits du paysage entendus : un appui pendant que la bête crie encore n'en ajoute pas. */
  paysages: number
  /** Le dernier bruit du paysage joué. */
  cri: string
  /** Passages devant la gare entendus. */
  tintements: number
  notes: number[]
  /** Fois où l'on a entendu des voyageurs monter. */
  montees: number
}

/**
 * Les bruits du train (Web Audio) : de vrais enregistrements, servis par le site,
 * demandés seulement quand on en a besoin, puis rangés sur l'appareil. Le
 * navigateur fabrique un repli tant qu'un fichier n'est pas là, ou s'il ne vient
 * jamais. Le contexte audio n'est créé qu'à l'appel de `creerSon`, donc après un geste
 * de l'utilisateur.
 */
export interface SonTrain {
  /** Vitesse du train rapportée à sa vitesse la plus grande : 0 à l'arrêt, 1 à fond. */
  definirVitesse: (ratio: number) => void
  definirModele: (modele: ModeleLoco) => void
  /** Sifflet, klaxon, corne ou cloche, selon la locomotive. */
  avertir: () => void
  /** On vient de demander l'arrêt (ou de repartir) : le carillon de gare sonne quand le train s'immobilise. */
  definirArretDemande: (demande: boolean) => void
  /** Oiseaux le jour, grillons la nuit, train arrêté aussi. */
  definirAmbiance: (active: boolean, nuit: boolean) => void
  /** Ce que la voie porte : les sons de la clochette et du passage à niveau sont alors demandés. */
  definirVoie: (voie: Pick<Besoins, 'clochette' | 'passage'>) => void
  /** La locomotive passe sur le rail à clochette. */
  clochetteDuRail: () => void
  /** Le train arrive sur un passage à niveau : la sonnette, pendant `duree` secondes. */
  sonnette: (duree: number) => void
  /** La vache meugle, le mouton bêle, les canards cancanent, les ailes du moulin soufflent. */
  paysage: (coin: CoinVivant | 'mouton') => void
  /** Le train passe devant la gare : une clochette. */
  tinter: () => void
  /** Une clochette de la voie, à la hauteur donnée (numéro MIDI). */
  clochette: (hauteur: number) => void
  /** Des voyageurs montent : un petit « hop » par voyageur, de plus en plus haut, sur les notes du carillon. Rien à voir avec le carillon, qui sonne à tout arrêt. */
  monter: (combien: number) => void
  sonde: () => SondeSon
  /** Onglet en arrière-plan : on se tait. */
  definirPause: (pause: boolean) => void
  fermer: () => void
}

type Fabrique = typeof AudioContext

function fabrique(): Fabrique | undefined {
  const w = window as Window & { webkitAudioContext?: Fabrique }
  return window.AudioContext ?? w.webkitAudioContext
}

export function sonDisponible(): boolean {
  return Boolean(fabrique())
}

interface Enregistrement {
  echantillons: Float32Array<ArrayBuffer>
  frequence: number
}

/** Les enregistrements déjà reçus et décodés : couper puis remettre le son ne les redemande pas. */
const recus = new Map<IdSon, Enregistrement>()

/** Les enregistrements qui tournent en boucle : les moteurs et l'ambiance. */
const EN_BOUCLE = new Set<IdSon>([...Object.values(MOTEURS).filter((id) => id !== null), 'ambianceOiseaux', 'ambianceGrillons'])

/** Secondes que dure chaque avertisseur calculé. */
const DUREE_REPLI: Record<ModeleLoco, number> = { electrique: 0.5, vapeur: 0.95, diesel: 1.05, grandeVitesse: 0.9, tramtrain: 1, regional: 1.1, marchandises: 1.35, autorail: 0.6 }

/**
 * Les sons déjà entendus sont rangés sur l'appareil par la page elle-même, pour rejouer sans
 * réseau. Le service worker n'y est pour rien : il ne garde que l'application. Un fichier
 * modifié doit changer de nom.
 */
const RANGEMENT = 'sons-du-train'

async function ouvrirRangement(): Promise<Cache | null> {
  try {
    if (!('caches' in window)) return null
    const rangement = await caches.open(RANGEMENT)
    // Un son remplacé a changé de nom : l'ancien fichier ne reste pas sur l'appareil.
    for (const requete of await rangement.keys()) {
      const nom = requete.url.split('/').pop()
      if (!SONS.some((s) => s.fichier === nom)) await rangement.delete(requete)
    }
    return rangement
  } catch {
    // Navigation privée ou stockage refusé : on se passe du rangement.
    return null
  }
}

/** La réponse est arrivée, mais on ne peut rien en faire : fichier illisible, ou absent du site. */
class SonAbime extends Error {}

async function decoder(ctx: BaseAudioContext, id: IdSon, octets: ArrayBuffer): Promise<Enregistrement> {
  const decode = await ctx.decodeAudioData(octets)
  const brut = decode.getChannelData(0)
  const echantillons = EN_BOUCLE.has(id) ? boucler(brut, decode.sampleRate) : brut.slice()
  if (echantillons.length === 0) throw new Error('son vide')
  return { echantillons: new Float32Array(echantillons), frequence: decode.sampleRate }
}

async function recevoir(ctx: BaseAudioContext, id: IdSon, fichier: string): Promise<Enregistrement> {
  const deja = recus.get(id)
  if (deja) return deja
  const adresse = `${import.meta.env.BASE_URL}sons/${fichier}`
  const rangement = await ouvrirRangement()
  const range = await rangement?.match(adresse).catch(() => undefined)
  try {
    const reponse = range ?? (await fetch(adresse))
    // Le site répond que le fichier n'existe pas : insister chaque minute n'y changerait rien.
    if (reponse.status === 404 || reponse.status === 410) throw new SonAbime(`son absent du site : ${fichier}`)
    if (!reponse.ok) throw new Error(`son introuvable : ${fichier}`)
    const aRanger = range ? null : reponse.clone()
    // Une connexion coupée en route échoue ici : ce n'est pas le fichier qui est abîmé.
    const octets = await reponse.arrayBuffer()
    const enregistrement = await decoder(ctx, id, octets).catch((cause) => {
      throw new SonAbime(`son illisible : ${fichier}`, { cause })
    })
    recus.set(id, enregistrement)
    // Rangé seulement une fois décodé : un fichier abîmé ne reste pas sur l'appareil.
    if (aRanger) void rangement?.put(adresse, aRanger).catch(() => undefined)
    return enregistrement
  } catch (erreur) {
    if (range) void rangement?.delete(adresse).catch(() => undefined)
    throw erreur
  }
}

/** Une cloche douce, calculée : la note et son octave, plus discrète, qui s'éteignent. */
function sonnerCloche(ctx: BaseAudioContext, midi: number, debut: number, duree: number, volume: number, vers: AudioNode) {
  const enveloppe = ctx.createGain()
  enveloppe.gain.setValueAtTime(0, debut)
  enveloppe.gain.linearRampToValueAtTime(volume, debut + 0.012)
  enveloppe.gain.exponentialRampToValueAtTime(0.0001, debut + duree)
  enveloppe.connect(vers)
  for (const [rang, part] of [[1, 1], [2, 0.22]] as const) {
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.value = hertz(midi) * rang
    const g = ctx.createGain()
    g.gain.value = part
    o.connect(g).connect(enveloppe)
    o.start(debut)
    o.stop(debut + duree + 0.05)
  }
}

/** Le carillon de gare : quatre notes de cloche, au rythme de TchouTchou. `bronze` : la cloche enregistrée ; tant qu'elle manque, la cloche calculée. */
function sonnerCarillon(ctx: BaseAudioContext, bronze: AudioBuffer | undefined, vers: AudioNode, versCalcule: AudioNode) {
  const t = ctx.currentTime + 0.25
  for (const n of CARILLON) {
    const debut = t + n.debut
    if (!bronze) {
      sonnerCloche(ctx, n.midi, debut, n.duree, 0.2, versCalcule)
      continue
    }
    const source = ctx.createBufferSource()
    source.buffer = bronze
    source.playbackRate.value = lectureCarillon(n.midi)
    const g = ctx.createGain()
    g.gain.setValueAtTime(VOLUMES.carillon, debut)
    g.gain.setTargetAtTime(0, debut + n.duree * 0.7, n.duree * 0.2)
    source.connect(g).connect(vers)
    source.start(debut)
    source.stop(debut + n.duree + 0.6)
  }
}

/**
 * Le carillon seul, sans train : pour fêter un défi réussi. `ctx` est créé par qui l'appelle, pendant un geste :
 * un téléphone ne laisse pas sonner un son né tout seul.
 */
export function preparerCarillon(ctx: AudioContext): () => void {
  let bronze: AudioBuffer | undefined
  recevoir(ctx, 'carillonCloche', SONS.find((s) => s.id === 'carillonCloche')!.fichier)
    .then(({ echantillons, frequence }) => {
      const tampon = ctx.createBuffer(1, echantillons.length, frequence)
      tampon.copyToChannel(echantillons, 0)
      bronze = tampon
    })
    // Sans réseau, ou page quittée entre-temps : la cloche calculée la remplace.
    .catch(() => undefined)
  return () => {
    // Relu à chaque fois : le bouton muet et « Au calme » se règlent sur un autre écran.
    const { son, volumes } = lirePreferences()
    const gain = son ? GAINS[volumes.train] : 0
    if (gain === 0) return
    const vers = ctx.createGain()
    vers.gain.value = gain
    vers.connect(ctx.destination)
    const calcule = ctx.createGain()
    calcule.gain.value = CALCULES.carillon
    calcule.connect(vers)
    sonnerCarillon(ctx, bronze, vers, calcule)
  }
}

export function creerSon(modeleInitial: ModeleLoco, depart: Partial<Omit<Besoins, 'modele'>> = {}): SonTrain | null {
  const Contexte = fabrique()
  if (!Contexte) return null
  let ctx: AudioContext
  try {
    ctx = new Contexte()
  } catch {
    return null
  }
  let modele = modeleInitial
  // Champ par champ : `depart` peut porter plus (les préférences entières, avec leur modèle de départ).
  const besoins = { train: depart.train ?? true, ambiance: depart.ambiance ?? false, nuit: depart.nuit ?? false, clochette: depart.clochette ?? false, passage: depart.passage ?? false }
  let vitesse = 0
  let ferme = false

  // Le limiteur n'agit que sur les crêtes : les niveaux, eux, sont réglés à la mesure (`MIX`, `VOLUMES`).
  const sortie = ctx.createGain()
  const limiteur = ctx.createDynamicsCompressor()
  limiteur.threshold.value = -8
  limiteur.knee.value = 0
  limiteur.ratio.value = 20
  limiteur.attack.value = 0.003
  // Une petite marge après le limiteur : avec tout à la fois, les crêtes restent sous −1 dB.
  const marge = ctx.createGain()
  marge.gain.value = 0.93
  sortie.connect(limiteur).connect(marge).connect(ctx.destination)
  const bus = (gain: number, vers: AudioNode) => {
    const g = ctx.createGain()
    g.gain.value = gain
    g.connect(vers)
    return g
  }
  // Les trois familles d'« Au calme ». Lues à la création : on les règle sur un autre écran.
  const { volumes } = lirePreferences()
  const roulant = bus(GAINS[volumes.train], sortie)
  const voixHautes = bus(GAINS[volumes.voix], sortie)
  const dehors = bus(GAINS[volumes.ambiance], sortie)
  // Tout ce qui roule baisse pendant l'avertisseur, et suit la vitesse.
  const baisse = bus(1, roulant)
  const allure = bus(1, baisse)
  const moteur = bus(MIX[modele].moteur, allure)
  const repli = bus(MIX[modele].repliMoteur, allure)
  const roues = bus(VOLUMES.roues, allure)
  // Les bruits calculés de la gare et du paysage, chacun à son niveau.
  const calcules = {
    gare: bus(CALCULES.gare, roulant),
    hop: bus(CALCULES.hop, roulant),
    ferme: bus(CALCULES.ferme, voixHautes),
    etang: bus(CALCULES.etang, voixHautes),
    moulin: bus(CALCULES.moulin, dehors),
    carillon: bus(CALCULES.carillon, roulant),
    air: bus(CALCULES.air, roulant),
  }

  // Une seconde de souffle, réutilisée pour tous les bruits.
  const tampon = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const grains = tampon.getChannelData(0)
  for (let i = 0; i < grains.length; i++) grains[i] = Math.random() * 2 - 1

  // Le moteur : deux oscillateurs et un souffle continus, réglés selon le modèle et la vitesse.
  const grave = ctx.createOscillator()
  const aigu = ctx.createOscillator()
  const filtreMoteur = ctx.createBiquadFilter()
  filtreMoteur.type = 'lowpass'
  const gainMoteur = ctx.createGain()
  gainMoteur.gain.value = 0
  grave.connect(filtreMoteur)
  aigu.connect(filtreMoteur)
  filtreMoteur.connect(gainMoteur).connect(repli)
  // Un tremblement lent donne son grondement à la diesel.
  const tremblement = ctx.createOscillator()
  const profondeur = ctx.createGain()
  profondeur.gain.value = 0
  tremblement.connect(profondeur).connect(gainMoteur.gain)
  const souffle = ctx.createBufferSource()
  souffle.buffer = tampon
  souffle.loop = true
  const filtreSouffle = ctx.createBiquadFilter()
  filtreSouffle.type = 'bandpass'
  const gainSouffle = ctx.createGain()
  gainSouffle.gain.value = 0
  souffle.connect(filtreSouffle).connect(gainSouffle).connect(repli)
  for (const source of [grave, aigu, tremblement, souffle]) source.start()

  // Les enregistrements : demandés quand on en a besoin, joués dès qu'ils sont là.
  const etats: Partial<Record<IdSon, EtatFichier>> = {}
  const tampons: Partial<Record<IdSon, AudioBuffer>> = {}
  /** Une boucle qui tourne en silence tant que ce n'est pas son tour. */
  const boucles: Partial<Record<IdSon, { source: AudioBufferSourceNode; gain: GainNode }>> = {}
  let lecture = 0
  let echappements = 0
  let dernierAvertisseur: SondeSon['avertisseur'] = null
  let carillons = 0
  let clochettes = 0
  let sonnettes = 0
  /** Les sons en échec : combien de fois (dont arrivés illisibles, ou absents du site), et depuis quand (infini pendant qu'on les redemande). */
  const echoues: Partial<Record<IdSon, { echecs: number; abimes: number; depuis: number }>> = {}
  const aReprendre = (id: IdSon) => {
    const rate = echoues[id]
    return rate !== undefined && aRedemander(rate.echecs, ctx.currentTime - rate.depuis, rate.abimes)
  }
  const charger = () => {
    for (const id of sonsUtiles({ modele, ...besoins })) {
      if (etats[id] && !aReprendre(id)) continue
      const rate = echoues[id]
      // Redemandé, il reste « en échec » jusqu'à son arrivée : le repli continue de le remplacer.
      if (rate) rate.depuis = Infinity
      else etats[id] = 'attente'
      recevoir(ctx, id, SONS.find((s) => s.id === id)!.fichier)
        .then(({ echantillons, frequence }) => {
          if (ferme) return
          const tampon = ctx.createBuffer(1, echantillons.length, frequence)
          tampon.copyToChannel(echantillons, 0)
          tampons[id] = tampon
          if (EN_BOUCLE.has(id)) {
            const source = ctx.createBufferSource()
            source.buffer = tampon
            source.loop = true
            const gain = bus(0, id === 'ambianceOiseaux' || id === 'ambianceGrillons' ? dehors : moteur)
            source.connect(gain)
            source.start()
            boucles[id] = { source, gain }
          }
          etats[id] = 'pret'
          delete echoues[id]
          regler()
        })
        .catch((erreur) => {
          // Fichier absent, abîmé, ou réseau coupé : le bruit calculé le remplace.
          etats[id] = 'echec'
          const avant = echoues[id]
          echoues[id] = { echecs: (avant?.echecs ?? 0) + 1, abimes: (avant?.abimes ?? 0) + (erreur instanceof SonAbime ? 1 : 0), depuis: ctx.currentTime }
        })
    }
  }

  /** Joue un enregistrement une fois. */
  const jouer = (tampon: AudioBuffer, quand: number, volume: number, vitesseLecture = 1, vers: AudioNode = roulant) => {
    const source = ctx.createBufferSource()
    source.buffer = tampon
    source.playbackRate.value = vitesseLecture
    source.connect(bus(volume, vers))
    source.start(quand)
    return source
  }

  const regler = () => {
    if (ferme) return
    const t = ctx.currentTime
    const v = Math.max(0, Math.min(1.2, vitesse))
    const vers = (p: AudioParam, valeur: number) => p.setTargetAtTime(valeur, t, 0.12)
    const roule = v > 0.01 ? 1 : 0
    vers(moteur.gain, MIX[modele].moteur)
    vers(repli.gain, MIX[modele].repliMoteur)
    vers(allure.gain, gainAllure(v))
    // La boucle enregistrée de cette locomotive, si elle est arrivée : jouée plus vite quand le train accélère.
    const idBoucle = MOTEURS[modele]
    const boucle = idBoucle && boucles[idBoucle]
    const idAmbiance = besoins.ambiance ? (besoins.nuit ? 'ambianceGrillons' : 'ambianceOiseaux') : null
    for (const [id, b] of Object.entries(boucles)) {
      if (id === 'ambianceOiseaux' || id === 'ambianceGrillons') b.gain.gain.setTargetAtTime(id === idAmbiance ? VOLUMES[id === 'ambianceOiseaux' ? 'oiseaux' : 'grillons'] : 0, t, 0.4)
      else if (id !== idBoucle) vers(b.gain.gain, 0)
    }
    lecture = boucle ? vitesseDeLecture(v) : 0
    if (boucle) {
      vers(boucle.source.playbackRate, lecture)
      vers(boucle.gain.gain, roule)
      vers(gainMoteur.gain, 0)
      vers(profondeur.gain, 0)
      vers(gainSouffle.gain, 0)
    } else if (modele === 'electrique') {
      // Ronron de moteur à piles : la note monte avec la vitesse.
      grave.type = 'sawtooth'
      aigu.type = 'triangle'
      vers(grave.frequency, 70 + v * 150)
      vers(aigu.frequency, 140 + v * 300)
      vers(filtreMoteur.frequency, 500 + v * 700)
      vers(gainMoteur.gain, roule * (0.075 + v * 0.09))
      vers(profondeur.gain, 0)
      vers(filtreSouffle.frequency, 2500)
      vers(gainSouffle.gain, 0)
    } else if (modele === 'vapeur') {
      // Le teuf-teuf est rythmé plus bas ; ici un léger souffle de vapeur continu.
      grave.type = 'sine'
      aigu.type = 'sine'
      vers(gainMoteur.gain, 0)
      vers(profondeur.gain, 0)
      vers(filtreSouffle.frequency, 1800)
      // Avec le « tchou » enregistré, pas de souffle continu : il le couvrait.
      vers(gainSouffle.gain, tampons.vapeurEchappement ? 0 : roule * (0.25 + v * 0.3))
    } else if (modele === 'diesel' || modele === 'autorail') {
      // L'autorail a un moteur diesel lui aussi, plus petit : le même grondement, plus haut.
      const taille = modele === 'autorail' ? 1.4 : 1
      grave.type = 'sawtooth'
      aigu.type = 'square'
      vers(grave.frequency, (42 + v * 26) * taille)
      vers(aigu.frequency, (63 + v * 39) * taille)
      vers(filtreMoteur.frequency, 1400 + v * 400)
      vers(gainMoteur.gain, roule * (0.07 + v * 0.045))
      vers(tremblement.frequency, (7 + v * 9) * taille)
      vers(profondeur.gain, roule * 0.03)
      vers(filtreSouffle.frequency, 300)
      vers(gainSouffle.gain, roule * 0.015)
    } else if (modele === 'tramtrain') {
      // Tram-train : un bourdon électrique doux, et le chant aigu des moteurs qui monte avec la vitesse.
      grave.type = 'sawtooth'
      aigu.type = 'sine'
      vers(grave.frequency, 90 + v * 160)
      vers(aigu.frequency, 360 + v * 640)
      vers(filtreMoteur.frequency, 600 + v * 900)
      vers(gainMoteur.gain, roule * (0.07 + v * 0.08))
      vers(profondeur.gain, 0)
      vers(filtreSouffle.frequency, 2500)
      vers(gainSouffle.gain, 0)
    } else if (modele === 'regional') {
      // Train régional : un moteur électrique plus grave, et un peu d'air le long des caisses hautes.
      grave.type = 'sawtooth'
      aigu.type = 'triangle'
      vers(grave.frequency, 60 + v * 110)
      vers(aigu.frequency, 180 + v * 330)
      vers(filtreMoteur.frequency, 450 + v * 600)
      vers(gainMoteur.gain, roule * (0.075 + v * 0.09))
      vers(profondeur.gain, 0)
      vers(filtreSouffle.frequency, 2200)
      vers(gainSouffle.gain, roule * v * 0.05)
    } else if (modele === 'marchandises') {
      // Locomotive de marchandises : un gros bourdon électrique, lourd et lent.
      grave.type = 'sawtooth'
      aigu.type = 'sawtooth'
      vers(grave.frequency, 50 + v * 60)
      vers(aigu.frequency, 100 + v * 120)
      vers(filtreMoteur.frequency, 1200 + v * 500)
      vers(gainMoteur.gain, roule * (0.08 + v * 0.07))
      vers(profondeur.gain, 0)
      vers(filtreSouffle.frequency, 300)
      vers(gainSouffle.gain, 0)
    } else {
      // Train à grande vitesse : un sifflement aigu de moteur et l'air qui file.
      grave.type = 'sine'
      aigu.type = 'triangle'
      vers(grave.frequency, 420 + v * 900)
      vers(aigu.frequency, 630 + v * 1350)
      vers(filtreMoteur.frequency, 4000)
      vers(gainMoteur.gain, roule * (0.05 + v * 0.09))
      vers(profondeur.gain, 0)
      vers(filtreSouffle.frequency, 3200 + v * 2500)
      vers(gainSouffle.gain, roule * v * 0.15)
    }
  }

  /** Un coup bref de souffle filtré : clac sur un joint de rail, ou teuf de vapeur. */
  const coup = (quand: number, frequence: number, duree: number, volume: number, q = 4, vers: AudioNode = roulant) => {
    const source = ctx.createBufferSource()
    source.buffer = tampon
    // Le départ est tiré au hasard : sans boucle, un long souffle (le sifflet) s'arrêtait net au bout du tampon.
    source.loop = true
    const filtre = ctx.createBiquadFilter()
    filtre.type = 'bandpass'
    filtre.frequency.value = frequence
    filtre.Q.value = q
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, quand)
    gain.gain.linearRampToValueAtTime(volume, quand + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, quand + duree)
    source.connect(filtre).connect(gain).connect(vers)
    source.start(quand, Math.random() * 0.8)
    source.stop(quand + duree + 0.02)
    return source
  }

  // Le rythme : on prépare les prochains coups un peu à l'avance, et d'autant plus que l'appareil
  // peine. Sur un téléphone lent, la page reste occupée plus longtemps que l'écart entre deux coups.
  let prochainClac = 0
  let prochainTeuf = 0
  /** Les coups de vapeur déjà préparés : le coup calculé alterne deux hauteurs, « teuf, tchou ». */
  let teufs = 0
  let dernierePasse = 0
  let ecartEntrePasses = 0
  /** Les coups préparés qui n'ont pas encore sonné : on les retire si le train s'arrête ou change. */
  let clacsAVenir: { source: AudioBufferSourceNode; quand: number }[] = []
  let teufsAVenir: { source: AudioBufferSourceNode; quand: number; enregistre: boolean }[] = []
  const retirer = (coups: { source: AudioBufferSourceNode; quand: number; enregistre?: boolean }[], t: number) => {
    for (const c of coups) {
      if (c.quand <= t) continue
      c.source.stop()
      if (c.enregistre) echappements--
    }
  }
  const battre = () => {
    if (ferme || ctx.state !== 'running') return
    const t = ctx.currentTime
    const v = Math.max(0, Math.min(1.2, vitesse))
    // L'écart entre deux passes, tel qu'il vient d'être : il retombe peu à peu quand l'appareil souffle.
    ecartEntrePasses = Math.max(dernierePasse ? t - dernierePasse : 0, ecartEntrePasses * 0.8)
    dernierePasse = t
    const horizon = t + avanceDuRythme(ecartEntrePasses)
    clacsAVenir = clacsAVenir.filter((c) => c.quand > t)
    teufsAVenir = teufsAVenir.filter((c) => c.quand > t)
    if (v <= 0.01 || modele !== 'vapeur') {
      retirer(teufsAVenir, t)
      teufsAVenir = []
      prochainTeuf = 0
    }
    if (v <= 0.01) {
      retirer(clacsAVenir, t)
      clacsAVenir = []
      prochainClac = 0
      return
    }
    const intervalleClac = 0.55 / (0.25 + v)
    prochainClac = prochainCoup(prochainClac, t, intervalleClac)
    while (prochainClac < horizon) {
      // Clac-clac : les deux essieux passent le joint l'un après l'autre.
      // Le joint enregistré, jamais deux fois tout à fait pareil.
      const volume = 0.7 + v * 0.3
      const second = prochainClac + 0.045 + 0.06 / (0.4 + v)
      const joint = tampons.rouesJoint
      const clac = (quand: number, frequence: number, force: number) =>
        joint ? jouer(joint, quand, volume * force, 0.94 + Math.random() * 0.12, roues) : coup(quand, frequence, 0.05, volume * force, 4, roues)
      clacsAVenir.push({ source: clac(prochainClac, 950, 1), quand: prochainClac })
      clacsAVenir.push({ source: clac(second, 760, 0.8), quand: second })
      prochainClac += intervalleClac
    }
    if (modele === 'vapeur') {
      const tchou = tampons.vapeurEchappement
      const intervalle = intervalleEchappement(v)!
      prochainTeuf = prochainCoup(prochainTeuf, t, intervalle)
      while (prochainTeuf < horizon) {
        if (tchou) {
          // Le vrai coup d'échappement, un peu plus sec quand la machine va vite.
          // Hauteur et force varient un peu d'un coup à l'autre : ce n'est pas une boucle.
          const source = jouer(tchou, prochainTeuf, 0.85 + Math.random() * 0.3, (0.9 + v * 0.25) * (0.96 + Math.random() * 0.08), moteur)
          teufsAVenir.push({ source, quand: prochainTeuf, enregistre: true })
          echappements++
        } else {
          teufsAVenir.push({ source: coup(prochainTeuf, teufs % 2 ? 420 : 520, 0.16, 3 + v * 1.5, 1.2, repli), quand: prochainTeuf, enregistre: false })
        }
        teufs++
        prochainTeuf += intervalle
      }
    }
  }
  // Le réseau revient : les sons manquants se redemandent sans attendre la fin du délai, qui repart du début.
  const auRetourDuReseau = () => {
    for (const rate of Object.values(echoues)) {
      rate.echecs = 1
      rate.abimes = 0
      if (rate.depuis !== Infinity) rate.depuis = -Infinity
    }
  }
  window.addEventListener('online', auRetourDuReseau)
  const horloge = window.setInterval(() => {
    // L'heure du son n'avance pas en pause : on ne redemande rien pour un train qu'on n'écoute pas.
    if (!ferme && (Object.keys(echoues) as IdSon[]).some(aReprendre)) charger()
    battre()
  }, 70)

  /** Une note tenue, avec attaque et extinction douces. */
  const note = (vers: AudioNode, type: OscillatorType, frequence: number, debut: number, duree: number, volume: number, glisse = 0) => {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(frequence * (1 - glisse), debut)
    o.frequency.exponentialRampToValueAtTime(frequence, debut + 0.08)
    const filtre = ctx.createBiquadFilter()
    filtre.type = 'lowpass'
    filtre.frequency.value = Math.max(900, frequence * 3)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, debut)
    g.gain.linearRampToValueAtTime(volume, debut + 0.03)
    g.gain.setValueAtTime(volume, debut + duree - 0.08)
    g.gain.linearRampToValueAtTime(0, debut + duree)
    o.connect(filtre).connect(g).connect(vers)
    o.start(debut)
    o.stop(debut + duree + 0.05)
  }

  /** Un coup de cloche : des notes pures qui ne s'accordent pas tout à fait, frappées d'un coup, puis qui s'éteignent. */
  const tinter = (vers: AudioNode, debut: number, frequence: number, volume: number) => {
    for (const [rang, part, duree] of [[1, 1, 0.7], [2.76, 0.45, 0.45], [5.4, 0.2, 0.25]] as const) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = frequence * rang
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, debut)
      g.gain.linearRampToValueAtTime(volume * part, debut + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, debut + duree)
      o.connect(g).connect(vers)
      o.start(debut)
      o.stop(debut + duree + 0.02)
    }
  }

  const cloche = (midi: number, debut: number, duree: number, volume: number, vers: AudioNode) => sonnerCloche(ctx, midi, debut, duree, volume, vers)

  const carillon = () => {
    // En pause, il attendrait le retour pour sonner, longtemps après l'arrêt.
    if (ctx.state !== 'running') return
    sonnerCarillon(ctx, tampons.carillonCloche, roulant, calcules.carillon)
    carillons++
  }
  let montees = 0
  let tintements = 0
  /** Les dernières clochettes jouées. */
  const notes: number[] = []
  let paysages = 0
  let cri = ''
  /** L'heure où chaque bête se tait. */
  const finCris: Record<string, number> = {}
  /** Une voix de bête, calculée : une corde vocale (dents de scie) qui glisse d'une hauteur à l'autre, dans une bouche (filtre). */
  const voix = (debut: number, hauteurs: [number, number, number], duree: number, bouche: number, volume: number, vers: AudioNode) => {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(hauteurs[0], debut)
    o.frequency.linearRampToValueAtTime(hauteurs[1], debut + duree * 0.35)
    o.frequency.linearRampToValueAtTime(hauteurs[2], debut + duree)
    const filtre = ctx.createBiquadFilter()
    filtre.type = 'bandpass'
    filtre.Q.value = 1.4
    // La bouche s'ouvre puis se referme : « meu », « coin ».
    filtre.frequency.setValueAtTime(bouche * 0.5, debut)
    filtre.frequency.linearRampToValueAtTime(bouche, debut + duree * 0.4)
    filtre.frequency.linearRampToValueAtTime(bouche * 0.6, debut + duree)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, debut)
    g.gain.linearRampToValueAtTime(volume, debut + Math.min(0.12, duree * 0.3))
    g.gain.setValueAtTime(volume, debut + duree * 0.7)
    g.gain.linearRampToValueAtTime(0, debut + duree)
    o.connect(filtre).connect(g).connect(vers)
    o.start(debut)
    o.stop(debut + duree + 0.02)
  }
  let arretDemande = false
  let aRoule = false

  /** L'avertisseur qui sonne : son volume, et l'heure où il se tait. */
  let corne: GainNode | null = null
  let finAvertisseur = 0
  let finSonnette = 0
  /** Le dernier « toc » d'un appui de trop. */
  let dernierRappel = -Infinity
  let rappels = 0
  const baisser = (debut: number, duree: number) => {
    baisse.gain.cancelScheduledValues(debut)
    baisse.gain.setTargetAtTime(BAISSE.niveau, debut, BAISSE.descente)
    baisse.gain.setTargetAtTime(1, debut + duree, BAISSE.remontee)
  }

  charger()

  const reprendre = () => {
    if (!ferme && ctx.state === 'suspended' && !document.hidden) void ctx.resume().catch(() => undefined)
  }

  return {
    definirVitesse(ratio) {
      const v = Number.isFinite(ratio) ? ratio : 0
      if (v > 0.05) aRoule = true
      else if (v < 0.005) {
        // Le train qu'on a demandé d'arrêter vient de s'immobiliser : il est « en gare ».
        if (arretDemande && aRoule) carillon()
        arretDemande = false
        aRoule = false
      }
      // Appelé à chaque image : on ne retouche les réglages que si la vitesse a bougé.
      if (Math.abs(v - vitesse) < 0.01 && (v === 0) === (vitesse === 0)) return
      vitesse = v
      regler()
    },
    definirModele(m) {
      if (m !== modele && corne) {
        // L'avertisseur de l'autre train se tait avec lui.
        corne.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
        corne = null
        finAvertisseur = 0
        baisser(ctx.currentTime, 0)
      }
      modele = m
      charger()
      regler()
    },
    definirAmbiance(active, nuit) {
      besoins.ambiance = active
      besoins.nuit = nuit
      charger()
      regler()
    },
    definirVoie(voie) {
      Object.assign(besoins, voie)
      charger()
    },
    clochetteDuRail() {
      // Comme `clochette` : en pause, les coups s'entasseraient et partiraient tous ensemble au retour.
      if (ferme || ctx.state !== 'running') return
      clochettes++
      const t = ctx.currentTime + 0.01
      if (tampons.clochette) jouer(tampons.clochette, t, VOLUMES.clochette)
      else tinter(roulant, t, 1960, VOLUMES.clochette * 0.5)
    },
    sonnette(duree) {
      if (ferme || ctx.state !== 'running') return
      const t = ctx.currentTime + 0.01
      if (t < finSonnette) return
      sonnettes++
      finSonnette = t + duree
      const enregistre = tampons.passageANiveau
      if (!enregistre) {
        for (let d = 0; d < duree; d += 0.4) tinter(roulant, t + d, 880, VOLUMES.passage * 0.5)
        return
      }
      const g = ctx.createGain()
      g.gain.setValueAtTime(VOLUMES.passage, t)
      g.gain.setTargetAtTime(0, finSonnette - 0.4, 0.12)
      g.connect(roulant)
      const source = ctx.createBufferSource()
      source.buffer = enregistre
      source.connect(g)
      source.start(t)
      source.stop(finSonnette + 0.2)
    },
    avertir() {
      if (ferme) return
      reprendre()
      if (!avertisseurLibre(ctx.currentTime, finAvertisseur)) {
        // Un second avertisseur ne s'empile pas, mais le doigt est entendu : un petit « toc » de bois.
        if (ctx.state !== 'running' || ctx.currentTime - dernierRappel < RAPPEL.ecart) return
        dernierRappel = ctx.currentTime
        coup(ctx.currentTime + 0.01, RAPPEL.hauteur, RAPPEL.duree, RAPPEL.volume)
        rappels++
        return
      }
      const t = ctx.currentTime + 0.02
      const enregistre = tampons[AVERTISSEURS[modele]]
      dernierAvertisseur = enregistre ? 'fichier' : 'synthese'
      const duree = enregistre ? enregistre.duration : DUREE_REPLI[modele]
      const v = bus(enregistre ? MIX[modele].avertisseur : MIX[modele].repliAvertisseur, roulant)
      corne = v
      finAvertisseur = t + duree
      baisser(t, duree)
      if (enregistre) {
        jouer(enregistre, t, 1, 1, v)
      } else if (modele === 'vapeur') {
        // Sifflet à vapeur : trois notes ensemble et du souffle, « tchouuu ».
        for (const f of [523, 659, 784]) note(v, 'sine', f, t, 0.9, 0.12, 0.06)
        coup(t, 2400, 0.9, 0.05, 0.6, v)
      } else if (modele === 'diesel') {
        // Corne grave à deux tons, tenue.
        for (const f of [277, 349]) note(v, 'sawtooth', f, t, 1, 0.14)
      } else if (modele === 'tramtrain') {
        // Cloche de tram : « ding ding ».
        tinter(v, t, 1245, 0.22)
        tinter(v, t + 0.3, 1245, 0.22)
      } else if (modele === 'regional') {
        // Trompe à deux notes, la grave puis l'aiguë.
        note(v, 'sawtooth', 370, t, 0.4, 0.15)
        note(v, 'sawtooth', 466, t + 0.44, 0.6, 0.15)
      } else if (modele === 'marchandises') {
        // Corne de grosse locomotive : deux notes très graves ensemble, longtemps.
        for (const f of [196, 247]) note(v, 'sawtooth', f, t, 1.3, 0.15)
      } else if (modele === 'autorail') {
        // « Tut-tut » : deux coups brefs, à deux notes.
        for (const f of [392, 494]) {
          note(v, 'sawtooth', f, t, 0.18, 0.13)
          note(v, 'sawtooth', f, t + 0.26, 0.28, 0.13)
        }
      } else if (modele === 'grandeVitesse') {
        // Deux tons aigus l'un après l'autre.
        note(v, 'square', 880, t, 0.35, 0.17)
        note(v, 'square', 698, t + 0.38, 0.5, 0.17)
      } else {
        // Petit klaxon de jouet : « tut tut ».
        note(v, 'square', 740, t, 0.16, 0.22)
        note(v, 'square', 740, t + 0.24, 0.22, 0.22)
      }
    },
    definirArretDemande(demande) {
      arretDemande = demande
    },
    paysage(coin) {
      if (ferme) return
      const t = ctx.currentTime + 0.02
      // Des appuis répétés font sauter la vache, mais son cri ne s'empile pas sur lui-même.
      const [vise, duree] = coin === 'ferme' || coin === 'vache' ? (['meuh', 1.15] as const) : coin === 'mouton' ? (['bêê', 0.8] as const) : coin === 'etang' ? (['coin-coin', 0.54] as const) : (['souffle', 1.36] as const)
      if (t < (finCris[vise] ?? 0)) return
      finCris[vise] = t + duree
      cri = vise
      if (vise === 'meuh') voix(t, [118, 165, 104], duree, 620, 0.5, calcules.ferme)
      // Le bêlement : de brèves secousses de voix, plus haut que la vache.
      else if (vise === 'bêê') for (const i of [0, 1, 2, 3, 4]) voix(t + i * 0.12, [390, 420, 360], 0.13, 1100, 0.32, calcules.ferme)
      else if (vise === 'coin-coin') for (const i of [0, 1, 2]) voix(t + i * 0.2, [430, 390, 300], 0.14, 1500, 0.3, calcules.etang)
      else {
        for (const i of [0, 1, 2, 3, 4]) coup(t + i * (0.16 + i * 0.03), 420 - i * 30, 0.24, 0.3 - i * 0.04, 1.2, calcules.moulin)
      }
      paysages++
    },
    tinter() {
      if (ferme || ctx.state !== 'running') return
      // Une seule clochette, plus haute que le carillon de gare : celui qui passe, et celui qui s'arrête, se distinguent.
      cloche(88, ctx.currentTime + 0.02, 0.9, 0.12, calcules.gare)
      tintements++
    },
    clochette(hauteur) {
      // En pause, l'horloge du son est arrêtée : les notes s'empileraient et partiraient toutes ensemble au retour.
      if (ferme || ctx.state !== 'running') return
      cloche(hauteur, ctx.currentTime + 0.02, 1.1, 0.2, calcules.air)
      notes.push(hauteur)
      if (notes.length > 32) notes.shift()
    },
    monter(combien) {
      if (ferme || combien <= 0 || ctx.state !== 'running') return
      const t = ctx.currentTime + 0.05
      for (let i = 0; i < Math.min(3, combien); i++) note(calcules.hop, 'triangle', hertz([81, 85, 88][i]!), t + i * 0.2, 0.17, 0.16)
      montees++
    },
    sonde: () => ({
      fichiers: { ...etats },
      moteur: lecture > 0 ? 'fichier' : 'synthese',
      lecture,
      echappements,
      avertisseur: dernierAvertisseur,
      carillons,
      rappels,
      clochettes,
      sonnettes,
      montees,
      tintements,
      notes: [...notes],
      paysages,
      cri,
    }),
    definirPause(pause) {
      if (ferme) return
      if (pause) void ctx.suspend().catch(() => undefined)
      else reprendre()
    },
    fermer() {
      if (ferme) return
      ferme = true
      window.clearInterval(horloge)
      window.removeEventListener('online', auRetourDuReseau)
      void ctx.close().catch(() => undefined)
    },
  }
}
