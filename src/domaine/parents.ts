import { compter, enBiais, nombreDeRails, type Catalogue, type Circuit } from './circuit'
import { LARGEUR_VOIE, seCroise } from './validation'

/**
 * Le coin des parents : ce qu'un adulte peut dire pendant le montage pour faire parler de l'espace
 * (dessus, dessous, après, entre, plus long). Tout vient du circuit affiché : rien n'y est demandé qui n'y soit pas.
 */
export interface PhraseParent {
  /** Ce que fait l'adulte : « Demandez », « Dites », ou « Montrez…, puis demandez ». */
  geste: string
  /** Ce qu'il dit à l'enfant. */
  phrase: string
  /** De quoi savoir si l'enfant a raison. */
  reponse: string
}

const PHRASES = 3
/** En dessous, deux droites se ressemblent trop pour demander laquelle est la plus longue. En millimètres. */
const ECART_VISIBLE = 20

export function phrasesDesParents(c: Circuit, cat: Catalogue, largeur = LARGEUR_VOIE): PhraseParent[] {
  const { elements } = c
  const n = elements.length
  if (n < 2) return []
  const piece = (i: number) => cat.get(elements[(i + n) % n]!.piece)
  /** Le nom d'une pièce au milieu d'une phrase ; le « Y » d'un aiguillage reste une lettre. */
  const nom = (id: string) => {
    const dit = cat.get(id)?.nom ?? id
    return dit.startsWith('Y ') ? dit : dit.charAt(0).toLowerCase() + dit.slice(1)
  }
  const nomDuRail = (i: number) => nom(elements[(i + n) % n]!.piece)
  const croise = elements.some(enBiais)
  const phrases: PhraseParent[] = []

  const monte = elements.findIndex((e) => e.piece === 'rampe' && e.sens !== -1)
  const petitPont = elements.findIndex((e) => cat.get(e.piece)?.habit === 'pont-arcs' || cat.get(e.piece)?.habit === 'grand-pont')
  if (monte >= 0 && seCroise(c, cat, largeur, true)) {
    phrases.push({ geste: 'Montrez le pont sur le plan, puis demandez', phrase: 'Quand le train passe ici, il est dessus ou dessous ?', reponse: 'les deux, à chaque tour : la voie passe aussi sous le pont' })
  } else if (monte >= 0) {
    const suivante = elements[(monte + 1) % n]!
    phrases.push({ geste: 'Demandez', phrase: 'Quelle pièce va juste après la première rampe qui monte ?', reponse: suivante.piece === 'rampe' && suivante.sens === -1 ? 'la rampe qui descend' : nomDuRail(monte + 1) })
  } else if (petitPont >= 0) {
    phrases.push({ geste: 'Demandez', phrase: 'Quelles pièces sont à côté du pont, avant et après ?', reponse: `${nomDuRail(petitPont - 1)} avant, ${nomDuRail(petitPont + 1)} après` })
  }

  const courbes = elements.filter((e) => cat.get(e.piece)?.genre === 'courbe')
  const droite = courbes.filter((e) => e.sens === -1).length
  const gauche = courbes.length - droite
  if (gauche > 0 && droite > 0) {
    phrases.push({ geste: 'Demandez', phrase: `Il y a ${courbes.length} courbes. Combien tournent à gauche, combien à droite ?`, reponse: `${gauche} à gauche et ${droite} à droite, dans le sens où l’on pose les rails` })
  } else if (courbes.length > 1) {
    phrases.push({ geste: 'Demandez', phrase: `Les ${courbes.length} courbes tournent-elles toutes du même côté ?`, reponse: `oui, à ${gauche > 0 ? 'gauche' : 'droite'}, dans le sens où l’on pose les rails` })
  }

  const droites = Object.keys(compter(c))
    .flatMap((id) => (cat.get(id)?.genre === 'droite' && !cat.get(id)?.habit ? [{ id, longueur: cat.get(id)?.longueur ?? 0 }] : []))
    .sort((a, b) => b.longueur - a.longueur)
  const [longue, courte] = [droites[0], droites.at(-1)]
  if (longue && courte && longue.longueur - courte.longueur >= ECART_VISIBLE) {
    phrases.push({ geste: `Montrez une ${nom(courte.id)} et une ${nom(longue.id)}, puis demandez`, phrase: 'Laquelle est la plus longue ?', reponse: `la ${nom(longue.id)}` })
  }

  const entre = elements.findIndex((e, i) => cat.get(e.piece)?.genre === 'droite' && !enBiais(e) && piece(i - 1)?.genre === 'courbe' && piece(i + 1)?.genre === 'courbe')
  if (entre >= 0) phrases.push({ geste: 'Dites', phrase: 'Cherche une pièce qui va entre deux courbes.', reponse: `par exemple : ${nomDuRail(entre)}` })

  // De quoi compléter un circuit tout simple : vrai pour toute boucle.
  const rails = nombreDeRails(elements)
  // Si ce premier rail est la rampe, la première question a déjà demandé ce qui la suit.
  if (!croise && monte !== 0) phrases.push({ geste: 'Montrez le premier rail, puis demandez', phrase: 'Quelle pièce vient juste après ?', reponse: nomDuRail(1) })
  phrases.push({ geste: 'Demandez', phrase: `Il y a ${rails} rails. Sommes-nous avant ou après la moitié ?`, reponse: `la moitié, c’est ${Math.floor(rails / 2)} rails posés` })
  return phrases.slice(0, PHRASES)
}
