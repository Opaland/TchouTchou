/**
 * Le temps qu'il fait dans la vue « En relief » : les mêmes choix, les mêmes ciels et la même pluie que « Chef de gare ».
 * La nuit reste à son bouton : sous la lune, on garde la neige, la pluie, la brume ou le vent.
 */
import '@babylonjs/core/Particles/particleSystemComponent'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { ParticleSystem } from '@babylonjs/core/Particles/particleSystem'
import type { Scene } from '@babylonjs/core/scene'
import { METEOS, type Meteo } from '../jeu/ambiance'
import { TEMPS, type Temps } from '../jeu/rendu/ciel'
import { precipitations, TOURS_DE_PLUIE } from '../jeu/rendu/effets'
import { mouillee, registre } from '../jeu/rendu/outils'
import type { Qualite } from '../jeu/rendu/qualite'

/** La boîte où ça tombe fait 180 de large : un plus grand pays l'étire d'autant. */
const BOITE = 180
/** Au-delà de cette largeur de pays, l'œil est si loin qu'il faut grossir ce qui tombe. */
const GRAIN = 60

export const meteoSuivante = (m: Meteo): Meteo => METEOS[(METEOS.indexOf(m) + 1) % METEOS.length]!

export function tempsDe(m: Meteo, nuit: boolean): Temps {
  if (!nuit) return TEMPS[m]
  if (m === 'beau') return TEMPS.nuit
  const { brume, neige, mouille } = TEMPS[m]
  return { ...TEMPS.nuit, brume: Math.max(brume, TEMPS.nuit.brume), neige, mouille }
}

/**
 * La densité de la brume, vue de `recul`. D'ordinaire elle se devine à peine ; par brouillard, elle voile autant de près
 * que de loin, sans jamais effacer la voie.
 */
export const brumeVue = (m: Meteo, t: Temps, recul: number) => (m === 'brouillard' ? 0.62 / recul : Math.min(t.brume * 0.4, 0.12 / recul))

/** La neige se pose, la pluie fait luire : ce que le temps change sur les matières, celles à naître comprises. */
export function habillerMeteo(scene: Scene, t: Temps) {
  const reg = registre(scene)
  Object.assign(reg.etat, { neige: t.neige, mouille: t.mouille })
  for (const m of reg.matieres.values()) (m as PBRMaterial).roughness = mouillee((m.metadata as { rugosite: number }).rugosite, t.mouille)
}

export interface OptionsAverses {
  /** Faux quand on veut moins d'animations : le ciel change, mais rien ne tombe ni ne vole. */
  anime: boolean
  /** La largeur du pays, en unités de la scène. */
  taille: number
  qualite: () => Qualite
}

/** La pluie, la neige ou les feuilles au vent, autour du point regardé. */
export function creerAverses(scene: Scene, centre: () => Vector3, o: OptionsAverses) {
  let meteo: Meteo = 'beau'
  let f: ParticleSystem | null = null
  const definir = (m: Meteo) => {
    meteo = m
    f?.dispose(false)
    f = null
    if (!o.anime || (m !== 'pluie' && m !== 'neige' && m !== 'vent')) return
    f = precipitations(scene, m, o.qualite(), centre().clone())
    const large = Math.max(1, o.taille / BOITE)
    for (const coin of [f.minEmitBox, f.maxEmitBox]) {
      coin.x *= large
      coin.z *= large
    }
    // On le regarde de loin : gouttes, flocons et feuilles grossissent avec le pays, sinon ils se perdent.
    const grain = Math.max(1, o.taille / GRAIN)
    f.minSize *= grain
    f.maxSize *= grain
    // À l'ouverture, il pleut ou il neige déjà : rien à montrer en attendant.
    for (let i = 0; i < TOURS_DE_PLUIE; i++) f.animate(true)
  }
  return {
    definir,
    /** Le niveau de rendu a descendu : moins de gouttes. */
    refaire: () => definir(meteo),
    /** À chaque image : l'averse reste autour de ce qu'on regarde. */
    suivre: () => {
      if (f) (f.emitter as Vector3).set(centre().x, 0, centre().z)
    },
    compte: () => f?.getActiveCount() ?? 0,
    detruire: () => {
      f?.dispose(false)
      f = null
    },
  }
}
