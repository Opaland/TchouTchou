import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SonTrain } from '../../src/trois/son'

/** L'heure du son, avancée à la main. */
let heure = 0
let decoder: () => Promise<unknown>

let etat: AudioContextState
/** Les bruits soufflés et les notes lancés depuis le dernier relevé. */
let souffles: { boucle: boolean; duree: number }[]
let notes: number

/** Un nœud qui accepte tout : le son n'est pas écouté ici, on compte seulement ce qui est demandé. */
function muet(): unknown {
  return new Proxy(function () {}, {
    get: (_, nom) => (nom === 'then' ? undefined : nom === Symbol.toPrimitive ? () => 0 : muet()),
    apply: () => muet(),
    set: () => true,
  })
}

class Contexte {
  constructor() {
    return new Proxy(this, {
      get: (_, nom) => {
        if (nom === 'currentTime') return heure
        if (nom === 'sampleRate') return 100
        if (nom === 'state') return etat
        if (nom === 'createOscillator') return () => { notes++; return muet() }
        if (nom === 'createBufferSource')
          return () => {
            const source = { loop: false, buffer: null, debut: 0, playbackRate: muet(), connect: () => muet(), start(quand = 0) { this.debut = quand }, stop(fin: number) { souffles.push({ boucle: this.loop, duree: fin - this.debut }) } }
            return source
          }
        if (nom === 'createBuffer') return (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n), copyToChannel: () => {} })
        if (nom === 'decodeAudioData') return () => decoder()
        return muet()
      },
    })
  }
}

const bonSon = () => Promise.resolve({ sampleRate: 100, getChannelData: () => new Float32Array(100).fill(0.1) })
const abime = () => Promise.reject(new Error('illisible'))

let son: SonTrain | null = null
let reseau: boolean
let demandes: string[]

const klaxons = () => demandes.filter((a) => a.endsWith('piles-klaxon.mp3')).length
/** Laisse passer `secondes` à l'heure du son, l'horloge du train comprise. */
async function attendre(secondes: number) {
  heure += secondes
  await vi.advanceTimersByTimeAsync(200)
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  heure = 0
  demandes = []
  reseau = true
  etat = 'running'
  souffles = []
  notes = 0
  decoder = bonSon
  vi.stubGlobal('AudioContext', Contexte)
  vi.stubGlobal('fetch', async (adresse: string) => {
    demandes.push(adresse)
    if (!reseau) throw new TypeError('réseau coupé')
    return new Response('son')
  })
})

afterEach(() => {
  son?.fermer()
  son = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function creer() {
  const { creerSon } = await import('../../src/trois/son')
  son = creerSon('electrique')!
  await attendre(0)
  return son
}

it('pour les seuls bruits du paysage, rien n’est demandé au réseau : la vache est calculée', async () => {
  const { creerSon } = await import('../../src/trois/son')
  son = creerSon('vapeur', { train: false })!
  await attendre(0)
  son.paysage('vache')
  await attendre(1)
  expect(son.sonde()).toMatchObject({ paysages: 1, cri: 'meuh', fichiers: {} })
  expect(demandes).toEqual([])
})

describe('un son resté introuvable', () => {
  it('au retour du réseau, est redemandé tout de suite', async () => {
    reseau = false
    await creer()
    for (const delai of [2, 10, 30]) await attendre(delai)
    expect(klaxons()).toBe(4)
    // Le prochain essai est à une minute.
    await attendre(5)
    expect(klaxons()).toBe(4)
    reseau = true
    window.dispatchEvent(new Event('online'))
    await attendre(0)
    expect(klaxons()).toBe(5)
    expect(son!.sonde().fichiers.pilesKlaxon).toBe('pret')
  })

  it('le réseau revenu à moitié, les délais repartent du début', async () => {
    reseau = false
    await creer()
    for (const delai of [2, 10, 30]) await attendre(delai)
    window.dispatchEvent(new Event('online'))
    await attendre(0)
    expect(klaxons()).toBe(5)
    await attendre(10)
    expect(klaxons()).toBe(6)
  })

  it('le son coupé, le retour du réseau ne demande plus rien', async () => {
    reseau = false
    await creer()
    son!.fermer()
    const avant = demandes.length
    reseau = true
    window.dispatchEvent(new Event('online'))
    await attendre(61)
    expect(demandes.length).toBe(avant)
  })
})

describe('un fichier durablement abîmé', () => {
  it('n’est plus retéléchargé après trois arrivées illisibles', async () => {
    decoder = abime
    await creer()
    for (let i = 0; i < 6; i++) await attendre(61)
    expect(klaxons()).toBe(3)
  })

  it('vide, il compte comme abîmé', async () => {
    decoder = () => Promise.resolve({ sampleRate: 100, getChannelData: () => new Float32Array(0) })
    await creer()
    for (let i = 0; i < 6; i++) await attendre(61)
    expect(klaxons()).toBe(3)
  })

  it('au retour du réseau, il a de nouveau sa chance : un portail de connexion répondait peut-être à sa place', async () => {
    decoder = abime
    await creer()
    for (let i = 0; i < 6; i++) await attendre(61)
    decoder = bonSon
    window.dispatchEvent(new Event('online'))
    await attendre(0)
    expect(klaxons()).toBe(4)
    expect(son!.sonde().fichiers.pilesKlaxon).toBe('pret')
  })

  it('un réseau coupé, lui, ne fait jamais renoncer', async () => {
    reseau = false
    await creer()
    for (let i = 0; i < 6; i++) await attendre(61)
    expect(klaxons()).toBe(7)
  })
})

it('un fichier absent du site n’est plus redemandé après trois essais ; une panne du serveur, si', async () => {
  let statut = 404
  vi.stubGlobal('fetch', async (adresse: string) => {
    demandes.push(adresse)
    return new Response('', { status: statut })
  })
  await creer()
  for (let i = 0; i < 6; i++) await attendre(61)
  expect(klaxons()).toBe(3)
  statut = 503
  window.dispatchEvent(new Event('online'))
  for (let i = 0; i < 6; i++) await attendre(61)
  expect(klaxons()).toBe(9)
})

it('le souffle du sifflet calculé dure jusqu’au bout, où que commence le tirage', async () => {
  reseau = false
  const { creerSon } = await import('../../src/trois/son')
  son = creerSon('vapeur')!
  await attendre(0)
  souffles = []
  son.avertir()
  // Le tampon dure une seconde et se lit à partir d'un point tiré au hasard : seul un tampon qui boucle suffit toujours.
  expect(souffles.filter((s) => s.duree > 0.8)).toEqual([{ boucle: true, duree: expect.any(Number) }])
})

it('des appuis répétés n’empilent pas les cris ; chaque bête a le sien', async () => {
  const s = await creer()
  for (let i = 0; i < 5; i++) s.paysage('ferme')
  s.paysage('vache')
  s.paysage('etang')
  s.paysage('etang')
  expect(s.sonde().paysages).toBe(2)
  await attendre(1.3)
  s.paysage('vache')
  expect(s.sonde()).toMatchObject({ paysages: 3, cri: 'meuh' })
})

it.each(['doux', 'coupe'] as const)('« Les voix » sur « %s » règle la vache et les canards', async (volume) => {
  // Seul le dosage des voix change : tout ce qui passe par un autre volume garde le sien.
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ volumes: { voix: volume } }), setItem: () => {} })
  const liens = new Map<object, object>()
  const gains: Array<{ gain: { value: number } }> = []
  const cris: object[] = []
  const brancher = (noeud: object) => Object.assign(noeud, { connect: (vers: object) => (liens.set(noeud, vers), vers) })
  const param = () => ({ value: 1, setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} })
  class Branche {
    constructor() {
      const base = new Contexte() as unknown as Record<string, () => unknown>
      return new Proxy(base, {
        get: (_, nom: string) => {
          if (nom === 'createGain') return () => { const g = brancher({ gain: param() }) as unknown as { gain: { value: number } }; gains.push(g); return g }
          if (nom === 'createBiquadFilter') return () => brancher({ frequency: param(), Q: param() })
          if (nom === 'createOscillator') return () => { const o = brancher({ frequency: param(), start: () => {}, stop: () => {} }); cris.push(o); return o }
          return base[nom]
        },
      })
    }
  }
  vi.stubGlobal('AudioContext', Branche)
  const { creerSon } = await import('../../src/trois/son')
  const { GAINS } = await import('../../src/etat/preferences')
  /** Le produit de tous les volumes traversés depuis le cri jusqu'au haut-parleur, celui de la famille compris. */
  const traverse = (depart: object) => {
    const chemin: number[] = []
    for (let n = liens.get(depart); n; n = liens.get(n)) if (gains.includes(n as never)) chemin.push((n as { gain: { value: number } }).gain.value)
    return chemin
  }
  for (const bete of ['vache', 'etang'] as const) {
    son = creerSon('vapeur', { train: false })!
    cris.length = 0
    son.paysage(bete)
    expect(cris.length, bete).toBeGreaterThan(0)
    for (const cri of cris) expect(traverse(cri), bete).toContain(GAINS[volume])
    son.fermer()
  }
})

it('son en pause, ni les voyageurs ni le carillon ne s’entassent pour le retour', async () => {
  const s = await creer()
  const arriver = () => {
    s.definirVitesse(0.5)
    s.definirArretDemande(true)
    s.definirVitesse(0)
    s.monter(3)
  }
  etat = 'suspended'
  notes = 0
  arriver()
  expect(notes).toBe(0)
  expect(s.sonde()).toMatchObject({ carillons: 0, montees: 0 })
  etat = 'running'
  arriver()
  expect(notes).toBeGreaterThan(0)
  expect(s.sonde()).toMatchObject({ carillons: 1, montees: 1 })
})
