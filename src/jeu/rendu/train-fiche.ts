/** La locomotive choisie et les wagons de « Mes rails », aux formes d'« En relief », à la taille des trains du jeu. */
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { GenreVehicule } from '../../domaine/materiel'
import type { ModeleLoco } from '../../domaine/locomotives'
import { parTeinte, peindre, versAvant } from '../../babylon/peindre'
import { bornes, type Lot } from '../../babylon/solides'
import { construireLocomotive, construireWagon, placerBielle, type Forme } from '../../babylon/vehicules'
import { LONGUEURS } from '../domaine/trains'
import { peinture, U as MM } from './outils'
import type { Objet } from './vehicules'
import { placeVisage, visage } from './visage'

/** Les jouets d'« En relief » sont à la taille du bois ; les trains du jeu, plus gros pour se voir. */
const GROSSIR = 1.7
/** Au-dessus du point d'appui du véhicule, en centimètres : le dessus du rail. */
const SUR_LE_RAIL = 0.4

export function trainFiche(scene: Scene, modele: ModeleLoco, genres: readonly GenreVehicule[], place = 1): Objet[] {
  const formes: Forme[] = genres.map((g, i) => (g === 'locomotive' ? construireLocomotive(modele) : construireWagon(modele, i - 1, g)))
  // Une seule échelle pour toute la rame : la plus grande qui tient dans la place que le jeu donne à chacun.
  // Sur un petit circuit les places sont plus courtes : le grossissement descend jusqu'à la taille d'« En relief ».
  const tient = formes.map((v, i) => ((LONGUEURS[genres[i] === 'locomotive' ? 'locomotive' : 'wagon'] - 6) * place) / ((v.avant ?? (i === 0 ? 30 : 24)) + (v.arriere ?? (i === 0 ? 30 : 24))))
  const echelle = Math.max(1, Math.min(GROSSIR, ...tient))
  return formes.map((v, i) => {
    const tete = genres[i] === 'locomotive'
    const racine = new TransformNode(tete ? 'locomotive' : 'wagon', scene)
    const caisse = new TransformNode('caisse', scene)
    caisse.parent = racine
    caisse.position.y = SUR_LE_RAIL
    const maillages: Mesh[] = []
    const U = MM * echelle
    // Les passagers dépassent du chargement ou du toit : des bonshommes plantés, comme sur un jouet.
    const caisseDe = bornes(v.caisse)
    const assise = Math.max(3, SUR_LE_RAIL + caisseDe.max[1] * U - 1.4)
    const poste = { avance: caisseDe.max[2] * U * 0.5, haut: Math.max(9.2, SUR_LE_RAIL + caisseDe.max[1] * U + 2.8) }
    // Une matière par couleur : à la nuit tombée, le jeu éclaircit chacune dans sa teinte.
    const montrer = (lot: Lot, parent: TransformNode) => {
      for (const [teinte, l] of parTeinte(lot)) {
        const matiere =
          lot.matiere?.sorte === 'phare' ? peinture(scene, '#fff2c4', { genre: 'lampe' })
          : lot.matiere ? peinture(scene, teinte, { genre: 'vitre', train: true })
          : peinture(scene, teinte, { genre: 'mat', train: true })
        const m = peindre(scene, `${genres[i]!}-${matiere.name}`, l, matiere, { echelle: U, teintes: false })
        m.metadata = { ombre: lot.ombre }
        m.parent = parent
        maillages.push(m)
      }
    }
    const roues = v.roues.map(({ x, z, rayon, forme }) => {
      const essieu = new TransformNode('roue', scene)
      essieu.parent = caisse
      const [avance, haut, cote] = versAvant([x, rayon, z])
      essieu.position.set(avance * U, haut * U, cote * U)
      montrer(forme, essieu)
      return { essieu, rayon: rayon * U }
    })
    const { bielle } = v
    const barre = bielle && new TransformNode('bielle', scene)
    const suivre = (chemin: number) => {
      if (!bielle || !barre) return
      const [haut, avance] = placerBielle(bielle, chemin)
      barre.position.set(avance * U, haut * U, 0)
    }
    if (bielle && barre) {
      barre.parent = caisse
      montrer(bielle.forme, barre)
      suivre(0)
    }
    for (const m of maillages) m.metadata = { menu: true }
    for (const lot of v.caisse) montrer(lot, caisse)
    const nez = tete ? placeVisage(maillages) : null
    const repere = (nom: string, x: number, y: number) => {
      const n = new TransformNode(nom, scene)
      n.parent = caisse
      n.position.set(x, y, 0)
      return n
    }
    let chemin = 0
    return {
      racine,
      maillages,
      loco: tete,
      assise,
      gabarit: echelle / GROSSIR,
      ...(tete ? { poste } : {}),
      ...(nez ? { visage: visage(scene, racine, nez) } : {}),
      assis: repere('assis', 0, 0),
      ...(tete ? { phare: repere('phare', ((v.avant ?? 30) + 1) * U, 20 * U) } : {}),
      ...(v.cheminee ? { cheminee: repere('bouche', v.cheminee[2] * U, v.cheminee[1] * U) } : {}),
      rouler: (distance: number) => {
        chemin += distance
        for (const { essieu, rayon } of roues) essieu.rotation.z = -chemin / rayon
        suivre(chemin / U)
      },
    }
  })
}
