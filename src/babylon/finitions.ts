/**
 * Le bois travaillé de la nouvelle vue : ce qui fait qu'on reconnaît un jouet de bois, et non un bloc peint. Des roues
 * à disque de bois nu et vis d'acier, des cadres aux vitres de côté, des veines sur les flancs, une main courante de
 * laiton, des lattes sur le toit. Que de la peinture : tout se fond dans les lots qui existent, sans un dessin de plus.
 */
import type { ModeleLoco } from '../domaine/locomotives'
import { boite, deplacer, disque, pivoter, reunir, type Lot, type Matiere, type Solide } from './solides'
import type { Forme, Roue } from './vehicules'

export const BOIS_NU = '#dcb47a'
const peint = (couleur: string, rugosite = 0.7): Matiere => ({ couleur, rugosite, sorte: 'peinte' })
const BOIS = peint(BOIS_NU)
const VEINE = peint('#b98a50')
const LAITON = peint('#e3b23c', 0.35)
const ACIER = peint('#c3cad1', 0.35)
const CREUX_DE_ROUE = peint('#4a2f16', 0.8)

/** Un petit pavé qui ne porte pas d'ombre. */
const piece = (l: number, h: number, p: number, mat: Matiere, x: number, y: number, z: number): Solide => deplacer(boite(l, h, p, mat, false), x, y, z)
/** Un rond posé sur un flanc, tourné vers le dehors. */
const surLeFlanc = (rayon: number, pans: number, mat: Matiere, x: number, y: number, z: number): Solide =>
  deplacer(pivoter(disque(rayon, pans, mat), (Math.sign(x) * Math.PI) / 2), x, y, z)

/** Ajoute des formes à des lots sans en créer un de plus : chacune rejoint le lot peint de même ombre. */
function fondre(lots: readonly Lot[], ajouts: readonly Solide[]): Lot[] {
  const sortie = lots.map((l) => ({ ...l, positions: [...l.positions], normales: [...l.normales], teintes: [...l.teintes] }))
  for (const ajout of reunir(ajouts)) {
    const hote = sortie.find((l) => l.matiere === null && l.ombre === ajout.ombre) ?? sortie.find((l) => l.matiere === null)!
    for (const v of ajout.positions) hote.positions.push(v)
    for (const v of ajout.normales) hote.normales.push(v)
    for (const t of ajout.teintes) hote.teintes.push(t)
  }
  return sortie
}

const roulees = new WeakMap<Lot, Lot>()

/** Sur la face du dehors d'une roue (vers +x ; le train retourne celles de l'autre côté) : un disque de bois nu, la vis d'acier en son milieu et quatre trous qui la font voir tourner. */
function roue(forme: Lot, rayon: number): Lot {
  let finie = roulees.get(forme)
  if (finie) return finie
  const face = [
    surLeFlanc(rayon * 0.74, 10, BOIS, 2.36, 0, 0),
    surLeFlanc(rayon * 0.2, 6, ACIER, 2.56, 0, 0),
    ...[0, 1, 2, 3].map((i) => surLeFlanc(rayon * 0.14, 3, CREUX_DE_ROUE, 2.46, rayon * 0.48 * Math.cos((i * Math.PI) / 2), rayon * 0.48 * Math.sin((i * Math.PI) / 2))),
  ]
  finie = fondre([forme], face)[0]!
  roulees.set(forme, finie)
  return finie
}
const chausser = (roues: readonly Roue[]): Roue[] => roues.map((r) => ({ ...r, forme: roue(r.forme, r.rayon) }))

/** Les cadres de bois des vitres de côté : on les lit sur le verre lui-même, un par vitre. */
function cadres(caisse: readonly Lot[]): Solide[] {
  const vitres: { cote: number; x: number; y: [number, number]; z: [number, number] }[] = []
  for (const lot of caisse) {
    if (lot.matiere?.sorte !== 'vitre') continue
    for (let i = 0; i < lot.positions.length; i += 9) {
      // Seules les vitres qui regardent de côté : un pare-brise garde son verre nu.
      if (Math.abs(lot.normales[i]!) < 0.9) continue
      const axe = (k: number) => [0, 3, 6].map((s) => lot.positions[i + s + k]!)
      const cote = Math.sign(lot.normales[i]!)
      const v = { cote, x: Math.max(...axe(0).map((x) => x * cote)), y: [Math.min(...axe(1)), Math.max(...axe(1))] as [number, number], z: [Math.min(...axe(2)), Math.max(...axe(2))] as [number, number] }
      // Les triangles d'une même vitre se touchent : on les réunit, de proche en proche.
      for (let k = vitres.length - 1; k >= 0; k--) {
        const w = vitres[k]!
        if (w.cote !== cote || v.z[0] > w.z[1] + 0.05 || w.z[0] > v.z[1] + 0.05 || v.y[0] > w.y[1] + 0.05 || w.y[0] > v.y[1] + 0.05) continue
        v.x = Math.max(v.x, w.x)
        v.y = [Math.min(v.y[0], w.y[0]), Math.max(v.y[1], w.y[1])]
        v.z = [Math.min(v.z[0], w.z[0]), Math.max(v.z[1], w.z[1])]
        vitres.splice(k, 1)
      }
      vitres.push(v)
    }
  }
  return vitres.flatMap(({ cote, x, y: [bas, haut], z: [arriere, avant] }) => {
    if (haut - bas < 2 || avant - arriere < 2) return []
    const [ax, ym, zm, large] = [cote * (x + 0.15), (bas + haut) / 2, (arriere + avant) / 2, avant - arriere + 2]
    return [
      piece(0.7, 1.1, large, BOIS, ax, haut + 0.4, zm),
      piece(1, 1.3, large + 0.8, BOIS, ax, bas - 0.45, zm),
      piece(0.7, haut - bas, 1.1, BOIS, ax, ym, arriere - 0.45),
      piece(0.7, haut - bas, 1.1, BOIS, ax, ym, avant + 0.45),
    ]
  })
}

interface Flanc {
  /** Les vis : à `x` de l'axe, à la hauteur `y`, à ces places. */
  vis: { x: number; y: number; z: number[] }
  /** Les veines du bois : à `x` de l'axe, de `z0` à `z1`, à ces hauteurs. */
  veines: { x: number; y: number[]; z0: number; z1: number }
  /** La main courante de laiton. */
  rampe?: { x: number; y: number; z0: number; z1: number }
  /** Les lattes du toit, derrière l'œil et sous lui. */
  lattes?: { y: number; z0: number; z1: number; x?: number[] }
}

const FLANCS: Record<ModeleLoco, Flanc> = {
  electrique: { vis: { x: 14.85, y: 11.5, z: [-24, 24] }, veines: { x: 14.85, y: [10, 13.2], z0: -20, z1: 18 }, rampe: { x: 13.6, y: 27, z0: -3, z1: 22 }, lattes: { y: 44.1, z0: -27, z1: -7 } },
  vapeur: { vis: { x: 15.05, y: 16.8, z: [-17, 21] }, veines: { x: 14.05, y: [15, 23], z0: -28, z1: -12 }, rampe: { x: 11, y: 29, z0: -8, z1: 22 }, lattes: { y: 43.6, z0: -28, z1: -12 } },
  diesel: { vis: { x: 14.75, y: 13, z: [-18, 18] }, veines: { x: 14.7, y: [12, 37], z0: -12, z1: 12 }, rampe: { x: 15.8, y: 17, z0: -19, z1: 19 }, lattes: { y: 40.1, z0: -19, z1: 1, x: [-8, 8] } },
  grandeVitesse: { vis: { x: 14.75, y: 11, z: [-28, 0] }, veines: { x: 14.7, y: [18.5, 33], z0: -28, z1: 0 } },
  tramtrain: { vis: { x: 14.75, y: 10, z: [-20, 3] }, veines: { x: 14.7, y: [14.5, 17.5], z0: -20, z1: 2 } },
  regional: { vis: { x: 14.75, y: 12, z: [-25, 0] }, veines: { x: 14.65, y: [13, 37], z0: -26, z1: -19 } },
  marchandises: { vis: { x: 14.75, y: 14, z: [-25, 25] }, veines: { x: 14.7, y: [14.5, 23], z0: 8, z1: 26 } },
  autorail: { vis: { x: 14.75, y: 12, z: [-19, 19] }, veines: { x: 14.7, y: [18, 36], z0: -16, z1: 16 } },
}

function flancs({ vis, veines, rampe, lattes }: Flanc): Solide[] {
  const s: Solide[] = []
  for (const cote of [-1, 1]) {
    for (const z of vis.z) s.push(surLeFlanc(1.3, 8, ACIER, cote * vis.x, vis.y, z), surLeFlanc(0.45, 4, CREUX_DE_ROUE, cote * (vis.x + 0.05), vis.y, z))
    // Des veines de longueurs et de places différentes : un trait droit d'un bout à l'autre ferait un filet peint.
    veines.y.forEach((y, i) => {
      const long = veines.z1 - veines.z0
      s.push(piece(0.1, 0.45, long * 0.5, VEINE, cote * veines.x, y, veines.z0 + long * (i % 2 === 0 ? 0.25 : 0.7)))
      s.push(piece(0.1, 0.35, long * 0.3, VEINE, cote * veines.x, y + 1.1, veines.z0 + long * (i % 2 === 0 ? 0.7 : 0.25)))
    })
    if (rampe) {
      s.push(piece(0.8, 0.8, rampe.z1 - rampe.z0, LAITON, cote * rampe.x, rampe.y, (rampe.z0 + rampe.z1) / 2))
      for (const z of [rampe.z0 + 0.8, (rampe.z0 + rampe.z1) / 2, rampe.z1 - 0.8]) s.push(piece(1.8, 0.7, 0.9, LAITON, cote * (rampe.x - 0.7), rampe.y, z))
    }
  }
  if (lattes) for (const x of lattes.x ?? [-7, 0, 7]) s.push(piece(0.7, 0.35, lattes.z1 - lattes.z0, BOIS, x, lattes.y, (lattes.z0 + lattes.z1) / 2))
  return s
}

export function finirLocomotive(modele: ModeleLoco, forme: Forme): Forme {
  return { ...forme, caisse: fondre(forme.caisse, [...cadres(forme.caisse), ...flancs(FLANCS[modele])]), roues: chausser(forme.roues) }
}

/** Un wagon a les roues de sa locomotive : elles restent une seule forme pour toute la rame. */
export const finirWagon = (forme: Forme): Forme => ({ ...forme, roues: chausser(forme.roues) })
