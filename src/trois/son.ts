import type { ModeleLoco } from '../domaine/locomotives'
import type { CoinVivant } from './decor'
import { avanceDuRythme, boucler, CARILLON, hertz, intervalleEchappement, prochainCoup, SONS, vitesseDeLecture, type IdSon } from '../domaine/sons'

/** Où en est chaque enregistrement : demandé, prêt à jouer, ou resté introuvable. */
export type EtatFichier = 'attente' | 'pret' | 'echec'

/** Ce que le son dit de lui-même, pour les parcours de test. */
export interface SondeSon {
  fichiers: Record<IdSon, EtatFichier>
  /** Le moteur de la locomotive choisie : enregistrement en boucle, ou calcul. */
  moteur: 'synthese' | 'fichier'
  /** Vitesse de lecture de la boucle du moteur ; 0 quand le moteur est calculé. */
  lecture: number
  /** Coups d'échappement enregistrés déjà lancés. */
  echappements: number
  /** D'où venait le dernier coup d'avertisseur. */
  avertisseur: 'synthese' | 'fichier' | null
  carillons: number
  /** Bruits du paysage entendus, un par appui. */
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
 * Les bruits du train (Web Audio). Les locomotives à vapeur, diesel et à grande
 * vitesse jouent de vrais enregistrements, servis par le site, demandés ici
 * seulement, à l'ouverture du son, puis rangés sur l'appareil ; le reste est fabriqué par le navigateur, qui
 * sert aussi de repli tant qu'un fichier n'est pas là, ou s'il ne vient jamais.
 * Le contexte audio n'est créé qu'à l'appel de `creerSon`, donc après un geste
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
  /** La vache meugle, les canards cancanent, les ailes du moulin soufflent. */
  paysage: (coin: CoinVivant) => void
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

// Volumes des enregistrements, réglés à la mesure pour que les locomotives s'entendent à des niveaux voisins.
const VOLUME_DIESEL = 0.65
const VOLUME_GRANDE_VITESSE = 0.65
const VOLUME_ECHAPPEMENT = 0.6
const VOLUME_AVERTISSEUR = 0.55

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

/** Les boucles de moteur, et la locomotive qu'elles font tourner. */
const BOUCLES: Partial<Record<ModeleLoco, IdSon>> = { diesel: 'dieselMoteur', grandeVitesse: 'grandeVitesseSouffle' }
const EN_BOUCLE = new Set<IdSon>(Object.values(BOUCLES))

/**
 * Les sons déjà entendus sont rangés sur l'appareil par la page elle-même, pour rejouer sans
 * réseau. Le service worker n'y est pour rien : il ne garde que l'application. Un fichier
 * modifié doit changer de nom.
 */
const RANGEMENT = 'sons-du-train'

async function ouvrirRangement(): Promise<Cache | null> {
  try {
    return 'caches' in window ? await caches.open(RANGEMENT) : null
  } catch {
    // Navigation privée ou stockage refusé : on se passe du rangement.
    return null
  }
}

async function recevoir(ctx: BaseAudioContext, id: IdSon, fichier: string): Promise<Enregistrement> {
  const deja = recus.get(id)
  if (deja) return deja
  const adresse = `${import.meta.env.BASE_URL}sons/${fichier}`
  const rangement = await ouvrirRangement()
  const range = await rangement?.match(adresse).catch(() => undefined)
  try {
    const reponse = range ?? (await fetch(adresse))
    if (!reponse.ok) throw new Error(`son introuvable : ${fichier}`)
    const aRanger = range ? null : reponse.clone()
    const decode = await ctx.decodeAudioData(await reponse.arrayBuffer())
    const brut = decode.getChannelData(0)
    const echantillons = EN_BOUCLE.has(id) ? boucler(brut, decode.sampleRate) : brut.slice()
    if (echantillons.length === 0) throw new Error(`son vide : ${fichier}`)
    const enregistrement = { echantillons: new Float32Array(echantillons), frequence: decode.sampleRate }
    recus.set(id, enregistrement)
    // Rangé seulement une fois décodé : un fichier abîmé ne reste pas sur l'appareil.
    if (aRanger) void rangement?.put(adresse, aRanger).catch(() => undefined)
    return enregistrement
  } catch (erreur) {
    if (range) void rangement?.delete(adresse).catch(() => undefined)
    throw erreur
  }
}

export function creerSon(modeleInitial: ModeleLoco): SonTrain | null {
  const Contexte = fabrique()
  if (!Contexte) return null
  let ctx: AudioContext
  try {
    ctx = new Contexte()
  } catch {
    return null
  }
  let modele = modeleInitial
  let vitesse = 0
  let ferme = false

  // Volume doux : c'est une ambiance, pas une alarme. Les gains de chaque modèle, plus bas, sont
  // réglés à la mesure pour que tous les trains s'entendent à des niveaux voisins.
  const sortie = ctx.createGain()
  sortie.gain.value = 0.32
  const limiteur = ctx.createDynamicsCompressor()
  sortie.connect(limiteur).connect(ctx.destination)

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
  filtreMoteur.connect(gainMoteur).connect(sortie)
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
  souffle.connect(filtreSouffle).connect(gainSouffle).connect(sortie)
  for (const source of [grave, aigu, tremblement, souffle]) source.start()

  // Les enregistrements : demandés maintenant, joués dès qu'ils sont là.
  const etats = Object.fromEntries(SONS.map((s) => [s.id, 'attente'])) as Record<IdSon, EtatFichier>
  const tampons: Partial<Record<IdSon, AudioBuffer>> = {}
  /** Une boucle de moteur qui tourne en silence tant que ce n'est pas sa locomotive qui roule. */
  const boucles: Partial<Record<IdSon, { source: AudioBufferSourceNode; gain: GainNode }>> = {}
  let lecture = 0
  let echappements = 0
  let dernierAvertisseur: SondeSon['avertisseur'] = null
  let carillons = 0
  for (const s of SONS) {
    recevoir(ctx, s.id, s.fichier)
      .then(({ echantillons, frequence }) => {
        if (ferme) return
        const tampon = ctx.createBuffer(1, echantillons.length, frequence)
        tampon.copyToChannel(echantillons, 0)
        tampons[s.id] = tampon
        if (EN_BOUCLE.has(s.id)) {
          const source = ctx.createBufferSource()
          source.buffer = tampon
          source.loop = true
          const gain = ctx.createGain()
          gain.gain.value = 0
          source.connect(gain).connect(sortie)
          source.start()
          boucles[s.id] = { source, gain }
        }
        etats[s.id] = 'pret'
        regler()
      })
      .catch(() => {
        // Fichier absent, abîmé, ou réseau coupé : cette locomotive garde son bruit calculé.
        etats[s.id] = 'echec'
      })
  }

  /** Joue un enregistrement une fois. */
  const jouer = (tampon: AudioBuffer, quand: number, volume: number, vitesseLecture = 1) => {
    const source = ctx.createBufferSource()
    source.buffer = tampon
    source.playbackRate.value = vitesseLecture
    const gain = ctx.createGain()
    gain.gain.value = volume
    source.connect(gain).connect(sortie)
    source.start(quand)
    return source
  }

  const regler = () => {
    if (ferme) return
    const t = ctx.currentTime
    const v = Math.max(0, Math.min(1.2, vitesse))
    const vers = (p: AudioParam, valeur: number) => p.setTargetAtTime(valeur, t, 0.12)
    const roule = v > 0.01 ? 1 : 0
    // La boucle enregistrée de cette locomotive, si elle est arrivée : jouée plus vite quand le train accélère.
    const idBoucle = BOUCLES[modele]
    const boucle = idBoucle && boucles[idBoucle]
    for (const [id, b] of Object.entries(boucles)) if (id !== idBoucle) vers(b.gain.gain, 0)
    lecture = boucle ? vitesseDeLecture(v) : 0
    if (boucle) {
      vers(boucle.source.playbackRate, lecture)
      vers(boucle.gain.gain, roule * (modele === 'diesel' ? VOLUME_DIESEL : VOLUME_GRANDE_VITESSE) * (0.6 + v * 0.5))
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
      vers(gainSouffle.gain, roule * (0.25 + v * 0.3))
    } else if (modele === 'diesel' || modele === 'autorail') {
      // L'autorail a un moteur diesel lui aussi, plus petit : le même grondement, plus haut.
      const taille = modele === 'autorail' ? 1.4 : 1
      grave.type = 'sawtooth'
      aigu.type = 'square'
      vers(grave.frequency, (42 + v * 26) * taille)
      vers(aigu.frequency, (63 + v * 39) * taille)
      vers(filtreMoteur.frequency, (170 + v * 160) * taille)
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
      vers(filtreMoteur.frequency, 320 + v * 380)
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
  const coup = (quand: number, frequence: number, duree: number, volume: number, q = 4) => {
    const source = ctx.createBufferSource()
    source.buffer = tampon
    const filtre = ctx.createBiquadFilter()
    filtre.type = 'bandpass'
    filtre.frequency.value = frequence
    filtre.Q.value = q
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, quand)
    gain.gain.linearRampToValueAtTime(volume, quand + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, quand + duree)
    source.connect(filtre).connect(gain).connect(sortie)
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
      const volume = 0.1 + v * 0.16
      const second = prochainClac + 0.045 + 0.06 / (0.4 + v)
      clacsAVenir.push({ source: coup(prochainClac, 950, 0.05, volume), quand: prochainClac })
      clacsAVenir.push({ source: coup(second, 760, 0.05, volume * 0.8), quand: second })
      prochainClac += intervalleClac
    }
    if (modele === 'vapeur') {
      const tchou = tampons.vapeurEchappement
      const intervalle = intervalleEchappement(v) ?? 1
      prochainTeuf = prochainCoup(prochainTeuf, t, intervalle)
      while (prochainTeuf < horizon) {
        if (tchou) {
          // Le vrai coup d'échappement, un peu plus sec quand la machine va vite.
          const source = jouer(tchou, prochainTeuf, VOLUME_ECHAPPEMENT * (0.7 + v * 0.3), 0.9 + v * 0.25)
          teufsAVenir.push({ source, quand: prochainTeuf, enregistre: true })
          echappements++
        } else {
          teufsAVenir.push({ source: coup(prochainTeuf, teufs % 2 ? 420 : 520, 0.16, 3 + v * 1.5, 1.2), quand: prochainTeuf, enregistre: false })
        }
        teufs++
        prochainTeuf += intervalle
      }
    }
  }
  const horloge = window.setInterval(battre, 70)

  /** Une note tenue, avec attaque et extinction douces. */
  const note = (type: OscillatorType, frequence: number, debut: number, duree: number, volume: number, glisse = 0) => {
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
    o.connect(filtre).connect(g).connect(sortie)
    o.start(debut)
    o.stop(debut + duree + 0.05)
  }

  /** Un coup de cloche : des notes pures qui ne s'accordent pas tout à fait, frappées d'un coup, puis qui s'éteignent. */
  const tinter = (debut: number, frequence: number, volume: number) => {
    for (const [rang, part, duree] of [[1, 1, 0.7], [2.76, 0.45, 0.45], [5.4, 0.2, 0.25]] as const) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = frequence * rang
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, debut)
      g.gain.linearRampToValueAtTime(volume * part, debut + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, debut + duree)
      o.connect(g).connect(sortie)
      o.start(debut)
      o.stop(debut + duree + 0.02)
    }
  }

  /** Une cloche douce : la note et son octave, plus discrète, qui s'éteignent. */
  const cloche = (midi: number, debut: number, duree: number, volume: number) => {
    const enveloppe = ctx.createGain()
    enveloppe.gain.setValueAtTime(0, debut)
    enveloppe.gain.linearRampToValueAtTime(volume, debut + 0.012)
    enveloppe.gain.exponentialRampToValueAtTime(0.0001, debut + duree)
    enveloppe.connect(sortie)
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

  /** Le carillon de gare : quatre notes de cloche, composées pour l'application. */
  const carillon = () => {
    const t = ctx.currentTime + 0.25
    for (const n of CARILLON) cloche(n.midi, t + n.debut, n.duree, 0.2)
    carillons++
  }
  let montees = 0
  let tintements = 0
  /** Les dernières clochettes jouées. */
  const notes: number[] = []
  let paysages = 0
  let cri = ''
  /** Une voix de bête, calculée : une corde vocale (dents de scie) qui glisse d'une hauteur à l'autre, dans une bouche (filtre). */
  const voix = (debut: number, hauteurs: [number, number, number], duree: number, bouche: number, volume: number) => {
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
    o.connect(filtre).connect(g).connect(sortie)
    o.start(debut)
    o.stop(debut + duree + 0.02)
  }
  let arretDemande = false
  let aRoule = false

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
      modele = m
      regler()
    },
    avertir() {
      if (ferme) return
      reprendre()
      const t = ctx.currentTime + 0.02
      const enregistre = modele === 'vapeur' ? tampons.vapeurSifflet : modele === 'diesel' ? tampons.dieselCorne : undefined
      dernierAvertisseur = enregistre ? 'fichier' : 'synthese'
      if (enregistre) {
        jouer(enregistre, t, VOLUME_AVERTISSEUR)
      } else if (modele === 'vapeur') {
        // Sifflet à vapeur : trois notes ensemble et du souffle, « tchouuu ».
        for (const f of [523, 659, 784]) note('sine', f, t, 0.9, 0.12, 0.06)
        coup(t, 2400, 0.9, 0.05, 0.6)
      } else if (modele === 'diesel') {
        // Corne grave à deux tons, tenue.
        for (const f of [277, 349]) note('sawtooth', f, t, 1, 0.14)
      } else if (modele === 'tramtrain') {
        // Cloche de tram : « ding ding ».
        tinter(t, 1245, 0.22)
        tinter(t + 0.3, 1245, 0.22)
      } else if (modele === 'regional') {
        // Trompe à deux notes, la grave puis l'aiguë.
        note('sawtooth', 370, t, 0.4, 0.15)
        note('sawtooth', 466, t + 0.44, 0.6, 0.15)
      } else if (modele === 'marchandises') {
        // Corne de grosse locomotive : deux notes très graves ensemble, longtemps.
        for (const f of [196, 247]) note('sawtooth', f, t, 1.3, 0.15)
      } else if (modele === 'autorail') {
        // « Tut-tut » : deux coups brefs, à deux notes.
        for (const f of [392, 494]) {
          note('sawtooth', f, t, 0.18, 0.13)
          note('sawtooth', f, t + 0.26, 0.28, 0.13)
        }
      } else if (modele === 'grandeVitesse') {
        // Deux tons aigus l'un après l'autre.
        note('square', 880, t, 0.35, 0.17)
        note('square', 698, t + 0.38, 0.5, 0.17)
      } else {
        // Petit klaxon de jouet : « tut tut ».
        note('square', 740, t, 0.16, 0.22)
        note('square', 740, t + 0.24, 0.22, 0.22)
      }
    },
    definirArretDemande(demande) {
      arretDemande = demande
    },
    paysage(coin) {
      if (ferme) return
      const t = ctx.currentTime + 0.02
      if (coin === 'ferme') {
        voix(t, [118, 165, 104], 1.15, 620, 0.5)
        cri = 'meuh'
      } else if (coin === 'etang') {
        for (const i of [0, 1, 2]) voix(t + i * 0.2, [430, 390, 300], 0.14, 1500, 0.3)
        cri = 'coin-coin'
      } else {
        for (const i of [0, 1, 2, 3, 4]) coup(t + i * (0.16 + i * 0.03), 420 - i * 30, 0.24, 0.3 - i * 0.04, 1.2)
        cri = 'souffle'
      }
      paysages++
    },
    tinter() {
      if (ferme || ctx.state !== 'running') return
      // Une seule clochette, plus haute que le carillon de gare : celui qui passe, et celui qui s'arrête, se distinguent.
      cloche(88, ctx.currentTime + 0.02, 0.9, 0.12)
      tintements++
    },
    clochette(hauteur) {
      // En pause, l'horloge du son est arrêtée : les notes s'empileraient et partiraient toutes ensemble au retour.
      if (ferme || ctx.state !== 'running') return
      cloche(hauteur, ctx.currentTime + 0.02, 1.1, 0.2)
      notes.push(hauteur)
      if (notes.length > 32) notes.shift()
    },
    monter(combien) {
      if (ferme || combien <= 0) return
      const t = ctx.currentTime + 0.05
      for (let i = 0; i < Math.min(3, combien); i++) note('triangle', hertz([81, 85, 88][i]!), t + i * 0.2, 0.17, 0.16)
      montees++
    },
    sonde: () => ({
      fichiers: { ...etats },
      moteur: lecture > 0 ? 'fichier' : 'synthese',
      lecture,
      echappements,
      avertisseur: dernierAvertisseur,
      carillons,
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
      void ctx.close().catch(() => undefined)
    },
  }
}
