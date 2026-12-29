/** Le plan de « Décorer » en mots, pour qui ne le voit pas : ce qui est posé, où, et les places possibles. */
import { GENRES_POSES, type GenrePose } from './decor-pose'

type Ou = { x: number; y: number }
type Cadre = { minX: number; maxX: number; minY: number; maxY: number }

const NOMS: Record<GenrePose, [string, string]> = {
  gare: ['gare', 'gares'],
  arbre: ['arbre', 'arbres'],
  animal: ['vache', 'vaches'],
  tunnel: ['tunnel', 'tunnels'],
  passage: ['passage à niveau', 'passages à niveau'],
}

/** L'endroit sur l'écran, au tiers près : « en haut à gauche ». Le haut est du côté des y les plus grands. */
function endroit({ x, y }: Ou, c: Cadre): string {
  const tiers = (v: number, min: number, max: number) => (v < min + (max - min) / 3 ? -1 : v > max - (max - min) / 3 ? 1 : 0)
  const h = tiers(x, c.minX, c.maxX)
  const v = tiers(y, c.minY, c.maxY)
  return [v > 0 ? 'en haut' : v < 0 ? 'en bas' : '', h > 0 ? 'à droite' : h < 0 ? 'à gauche' : ''].filter(Boolean).join(' ') || 'au milieu'
}

/** « 2 à gauche, 1 au milieu » ; l'endroit seul quand il n'y en a qu'un. */
function endroits(liste: readonly Ou[], c: Cadre): string {
  const comptes = new Map<string, number>()
  for (const p of liste) comptes.set(endroit(p, c), (comptes.get(endroit(p, c)) ?? 0) + 1)
  return comptes.size === 1 ? [...comptes.keys()][0]! : [...comptes].map(([ou, n]) => `${n} ${ou}`).join(', ')
}

export function direPoses(poses: readonly (Ou & { genre: string })[], c: Cadre): string {
  const dits = GENRES_POSES.flatMap((genre) => {
    const siens = poses.filter((d) => d.genre === genre)
    return siens.length > 0 ? [`${siens.length} ${NOMS[genre][siens.length > 1 ? 1 : 0]} (${endroits(siens, c)})`] : []
  })
  return dits.length > 0 ? `Posé : ${dits.join(', ')}.` : 'Rien n’est encore posé.'
}

export function direPlaces(genre: 'tunnel' | 'passage', places: readonly Ou[], c: Cadre): string {
  if (places.length === 0) return `Plus de place libre pour le ${NOMS[genre][0]}.`
  return `Places possibles pour le ${NOMS[genre][0]} : ${places.length} (${endroits(places, c)}).`
}
