import { creerAlea, melanger } from './alea'
import type { Catalogue, Circuit } from './circuit'
import { totalMateriel, type Materiel } from './materiel'
import { totalVoie, type Inventaire } from './pieces'
import { appuisPoses, tunnelsPoses } from './validation'

/**
 * « Donne-moi une mission » : trois ou quatre étapes à jouer sur le tapis avec le vrai train. Une mission ne demande
 * que ce qui est là : les endroits du circuit monté, et les wagons que la famille a comptés.
 */
export interface EtapeMission {
  /** Des pièces et des véhicules, ou des `SIGNES`. Deux étapes différentes n'ont jamais les mêmes : qui ne lit pas les distingue. */
  images: string[]
  texte: string
}
export type Mission = EtapeMission[]

/** Ce qui n'est pas dans la caisse : le train pas compté, le pont entier, et un signe par geste. */
export const SIGNES = ['train', 'pont', 'tour', 'lentement', 'arrivee', 'charger', 'decharger', 'monter', 'descendre', 'vers'] as const

const LIEUX: Record<string, string> = {
  tunnel: 'Passe dans le tunnel.',
  rampe: 'Monte sur le pont.',
  'pont-arcs': 'Passe sur le petit pont à arcs.',
  'grand-pont': 'Passe sur le grand pont.',
  'passage-a-niveau': 'Ralentis au passage à niveau.',
  'clochette-brio': 'Fais sonner le rail à clochette.',
  'plaque-tournante': 'Arrête-toi sur la plaque tournante.',
}
/** L'image d'un endroit, quand ce n'est pas sa pièce toute seule. */
const IMAGES: Record<string, string[]> = { rampe: ['pont'], 'passage-a-niveau': ['passage-a-niveau', 'lentement'] }
const GARAGES = ['aiguillage-gauche', 'aiguillage-droit']
const CONNUS = ['gare', ...Object.keys(LIEUX), ...GARAGES]

/**
 * Les endroits où l'on peut envoyer le train. `sorties` : ce que le circuit a fait sortir ; `manque` : ce que le guide
 * n'a pas trouvé. Caisse vide (circuit reçu par un lien) : les rails sont là puisqu'on les a montés, mais rien ne dit
 * qu'il y ait une gare ou un tunnel.
 */
export function lieuxDuCircuit(c: Circuit, cat: Catalogue, inventaire: Inventaire, sorties: Inventaire, manque: Inventaire = {}): string[] {
  const connue = totalVoie(inventaire, cat) > 0
  // Un tunnel mis en travers sous le pont, à la place d'un pilier, ne se traverse pas.
  const seTraverse = () => appuisPoses(c, cat, inventaire).some((a) => a.genre === 'tunnel') || tunnelsPoses(c, cat, inventaire, sorties['tunnel']) > 0
  return CONNUS.filter((id) => {
    const n = sorties[id] ?? 0
    if (n === 0 || (manque[id] ?? 0) > 0) return false
    if (!connue) return cat.get(id)?.voie === true
    // Un pont à qui il manque une rampe ne se monte pas ; des autres, un seul suffit.
    if ((inventaire[id] ?? 0) < (id === 'rampe' ? n : 1)) return false
    return id !== 'tunnel' || seTraverse()
  })
}

/** Au-delà, un petit train de bois se décroche plus qu'il ne roule. */
const ACCROCHES_MAX = 3
const NOMS = { wagon: ['1 wagon', 'wagons'], voiture: ['1 voiture', 'voitures'] } as const

/** Les façons de commencer : ce qu'on accroche, et ce que la gare en fait. */
function departs(m: Materiel): Array<{ etape: EtapeMission; charge: EtapeMission; decharge: EtapeMission }> {
  const accroches = (['wagon', 'voiture'] as const).flatMap((genre) => {
    const plein = Math.min(ACCROCHES_MAX, m[genre])
    return [plein, plein - 1].filter((n) => n > 0).map((n) => {
      const quoi = n > 1 ? `${n} ${NOMS[genre][1]}` : NOMS[genre][0]
      return {
        etape: {
          images: [...(m.locomotive > 0 ? ['locomotive'] : []), ...Array<string>(n).fill(genre)],
          texte: m.locomotive > 0 ? `Accroche ${quoi} à ta locomotive.` : `Pose ${quoi} sur les rails.`,
        },
        charge: genre === 'wagon' ? { images: ['gare', 'charger'], texte: 'Va à la gare et charge ton train.' } : { images: ['gare', 'monter'], texte: 'Va à la gare : les voyageurs montent.' },
        decharge: genre === 'wagon' ? { images: ['gare', 'decharger'], texte: 'Reviens à la gare et décharge ton train.' } : { images: ['gare', 'descendre'], texte: 'Reviens à la gare : les voyageurs descendent.' },
      }
    })
  })
  if (accroches.length > 0) return accroches
  const seule = totalMateriel(m) > 0
  return [
    {
      etape: { images: [seule ? 'locomotive' : 'train'], texte: seule ? 'Pose ta locomotive sur les rails.' : 'Pose ton train sur les rails.' },
      charge: { images: ['gare'], texte: 'Va à la gare et arrête-toi.' },
      decharge: { images: ['gare', 'arrivee'], texte: 'Reviens à la gare.' },
    },
  ]
}

/** Toutes les missions possibles, toujours dans le même ordre, bien mélangées : deux qui se suivent ne se ressemblent pas trop. */
export function missions(lieux: readonly string[], materiel: Materiel): Mission[] {
  const gare = lieux.includes('gare')
  const passages: EtapeMission[] = lieux.filter((id) => LIEUX[id]).map((id) => ({ images: IMAGES[id] ?? [id], texte: LIEUX[id]! }))
  const tours: EtapeMission[] = [
    { images: ['tour', 'lentement'], texte: 'Fais un tour tout doucement.' },
    { images: ['tour', 'tour'], texte: 'Fais deux tours sans t’arrêter.' },
  ]
  const toutes: Mission[] = []

  const garage = lieux.find((id) => GARAGES.includes(id))
  if (garage && materiel.locomotive > 0 && materiel.wagon > 0) {
    for (const milieu of passages.length > 0 ? passages : tours) {
      toutes.push([
        { images: ['wagon', garage], texte: 'Gare 1 wagon sur la branche de l’aiguillage.' },
        milieu,
        { images: ['locomotive', 'vers', 'wagon'], texte: 'Reviens chercher le wagon.' },
        gare ? { images: ['wagon', 'gare'], texte: 'Amène-le à la gare.' } : { images: ['wagon', 'tour'], texte: 'Fais un tour avec lui.' },
      ])
    }
  }

  const seuls = passages.length > 0 ? passages : tours
  const paires = passages.length > 1 ? passages.flatMap((a, i) => passages.slice(i + 1).map((b) => [a, b])) : passages.length === 1 ? tours.map((t) => [passages[0]!, t]) : [tours]
  for (const { etape, charge, decharge } of departs(materiel)) {
    if (gare) for (const milieu of seuls) toutes.push([etape, charge, milieu, decharge])
    else for (const deux of paires) toutes.push([etape, ...deux, { images: ['arrivee'], texte: 'Reviens à ton point de départ.' }])
  }
  return melanger(creerAlea(74), toutes)
}
