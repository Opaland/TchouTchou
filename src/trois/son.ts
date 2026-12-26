import type { ModeleLoco } from '../domaine/locomotives'

/**
 * Les bruits du train, fabriqués par le navigateur (Web Audio) : aucun fichier
 * son. Le contexte audio n'est créé qu'à l'appel de `creerSon`, donc après un
 * geste de l'utilisateur.
 */
export interface SonTrain {
  /** Vitesse du train rapportée à sa vitesse la plus grande : 0 à l'arrêt, 1 à fond. */
  definirVitesse: (ratio: number) => void
  definirModele: (modele: ModeleLoco) => void
  /** Sifflet, klaxon, corne ou cloche, selon la locomotive. */
  avertir: () => void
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

  const regler = () => {
    if (ferme) return
    const t = ctx.currentTime
    const v = Math.max(0, Math.min(1.2, vitesse))
    const vers = (p: AudioParam, valeur: number) => p.setTargetAtTime(valeur, t, 0.12)
    const roule = v > 0.01 ? 1 : 0
    if (modele === 'electrique') {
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
      // Train rapide : un sifflement aigu de moteur et l'air qui file.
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
  }

  // Le rythme : on prépare les prochains coups un peu à l'avance.
  let prochainClac = 0
  let prochainTeuf = 0
  const battre = () => {
    if (ferme || ctx.state !== 'running') return
    const t = ctx.currentTime
    const v = Math.max(0, Math.min(1.2, vitesse))
    if (v <= 0.01) {
      prochainClac = 0
      prochainTeuf = 0
      return
    }
    if (prochainClac < t) prochainClac = t + 0.05
    while (prochainClac < t + 0.2) {
      // Clac-clac : les deux essieux passent le joint l'un après l'autre.
      const volume = 0.1 + v * 0.16
      coup(prochainClac, 950, 0.05, volume)
      coup(prochainClac + 0.045 + 0.06 / (0.4 + v), 760, 0.05, volume * 0.8)
      prochainClac += 0.55 / (0.25 + v)
    }
    if (modele === 'vapeur') {
      if (prochainTeuf < t) prochainTeuf = t + 0.05
      let n = 0
      while (prochainTeuf < t + 0.2) {
        coup(prochainTeuf, n % 2 ? 420 : 520, 0.16, 3 + v * 1.5, 1.2)
        prochainTeuf += 0.34 / (0.3 + v)
        n++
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

  const reprendre = () => {
    if (!ferme && ctx.state === 'suspended' && !document.hidden) void ctx.resume().catch(() => undefined)
  }

  return {
    definirVitesse(ratio) {
      const v = Number.isFinite(ratio) ? ratio : 0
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
      if (modele === 'vapeur') {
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
      } else if (modele === 'rapide') {
        // Deux tons aigus l'un après l'autre.
        note('square', 880, t, 0.35, 0.17)
        note('square', 698, t + 0.38, 0.5, 0.17)
      } else {
        // Petit klaxon de jouet : « tut tut ».
        note('square', 740, t, 0.16, 0.22)
        note('square', 740, t + 0.24, 0.22, 0.22)
      }
    },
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
