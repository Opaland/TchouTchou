/** Un pilote pour les tests : il ne fait que ce qu'un joueur peut faire. */
import { avancer, basculer, commander, gareSous, inverser, rame, type Partie } from '../../src/jeu/domaine/partie'
import { distanceJusqua, longueurDe } from '../../src/jeu/domaine/trains'

const PAS = 0.05

export function attendre(p: Partie, fini: () => boolean, max = 60): void {
  for (let i = 0; i < max / PAS; i++) {
    if (p.gagnee || fini()) return
    avancer(p, PAS)
  }
  if (!fini()) throw new Error(`Rien après ${max} s (niveau ${p.niveau.id}, ${p.temps.toFixed(0)} s) : ${JSON.stringify(p.rames.map((r) => ({ id: r.id, v: r.vitesse, chemin: r.chemin.map((t) => t.seg), tete: Math.round(r.tete) })))} livres=${p.livres} boums=${p.boums}`)
}

/** Roule jusqu'à la gare et s'y arrête. */
export function aller(p: Partie, train: string, gare: string): void {
  const g = p.niveau.gares.find((x) => x.id === gare)!
  attendre(p, () => {
    const r = rame(p, train)
    if (gareSous(p, r)?.id === gare && r.vitesse < 1) return true
    const d = distanceJusqua(p.reseau, p.aiguilles, r, g.seg, g.s, 6000)
    const reste = d === null ? null : d + longueurDe(r) / 2
    if (reste !== null && reste > -20 && reste < 300) commander(p, train, r.vitesse < 1 ? 1 : -1)
    else commander(p, train, 3)
    return false
  })
  commander(p, train, -1)
  attendre(p, () => rame(p, train).vitesse < 1)
}

/** Choisit la voie d'un aiguillage, en attendant qu'il soit libre. */
export function voie(p: Partie, id: string, segment: string): void {
  attendre(p, () => {
    const [noeud, cote] = id.split(':') as [string, 'avant' | 'arriere']
    const voies = p.reseau.noeuds.get(noeud)![cote]
    if (voies[p.aiguilles[id]!]!.segment === segment) return true
    basculer(p, id)
    return false
  }, 30)
}

const pause = (p: Partie, s: number) => {
  for (let i = 0; i < s / PAS; i++) avancer(p, PAS)
}

const SOLUTIONS: Record<string, (p: Partie) => void> = {
  depart: (p) => {
    aller(p, 'rouge', 'ville')
    aller(p, 'rouge', 'plage')
  },
  'trois-gares': (p) => {
    for (const g of ['ville', 'plage', 'ferme', 'ville', 'plage']) {
      if (p.gagnee) return
      aller(p, 'rouge', g)
    }
  },
  colline: (p) => {
    for (const g of ['ville', 'colline', 'ville']) aller(p, 'rouge', g)
  },
  aiguillage: (p) => {
    voie(p, 'p:avant', 'evitement')
    aller(p, 'rouge', 'ferme')
    aller(p, 'rouge', 'ville')
    voie(p, 'p:avant', 'evitement')
    aller(p, 'rouge', 'ferme')
    aller(p, 'rouge', 'ville')
  },
  'wagon-oublie': (p) => {
    voie(p, 'q:avant', 'cul-de-sac')
    commander(p, 'rouge', 1)
    attendre(p, () => p.atteles === 1)
    expectArret(p)
    inverser(p, 'rouge')
    // On recule jusqu'à être sorti du cul-de-sac, puis on repart dans l'autre sens.
    commander(p, 'rouge', 1)
    attendre(p, () => !rame(p, 'rouge').chemin.some((t) => t.seg === 'cul-de-sac'))
    commander(p, 'rouge', -1)
    attendre(p, () => rame(p, 'rouge').vitesse < 1)
    inverser(p, 'rouge')
    voie(p, 'q:avant', 'bas-est')
    aller(p, 'rouge', 'ville')
    aller(p, 'rouge', 'foret')
  },
  'deux-boucles': (p) => {
    for (const g of ['ville', 'plage', 'ferme', 'ville']) {
      voie(p, 'm:avant', g === 'ferme' ? 'traverse' : 'bas-est')
      aller(p, 'rouge', g)
    }
  },
  'train-lent': (p) => {
    // On se gare sur l'évitement, on rouvre la voie du milieu, et le train gris passe.
    voie(p, 'p:avant', 'evitement')
    aller(p, 'rouge', 'ville')
    voie(p, 'p:avant', 'bas')
    attendrePassage(p, 'haut')
    voie(p, 'r:avant', 'evitement-haut')
    aller(p, 'rouge', 'plage')
    voie(p, 'r:avant', 'haut')
    attendrePassage(p, 'ouest')
    voie(p, 'p:avant', 'evitement')
    aller(p, 'rouge', 'ville')
  },
  croisement: (p) => {
    voie(p, 'p:avant', 'evitement')
    aller(p, 'rouge', 'ville')
    attendrePassage(p, 'bas')
    voie(p, 'r:avant', 'evitement-haut')
    aller(p, 'rouge', 'plage')
  },
  'deux-trains': (p) => {
    voie(p, 'p:avant', 'evitement')
    aller(p, 'rouge', 'ville')
    voie(p, 'r:avant', 'evitement-haut')
    aller(p, 'bleu', 'plage')
    aller(p, 'rouge', 'ferme')
    aller(p, 'bleu', 'foret')
  },
  'chef-de-gare': (p) => {
    voie(p, 'q:avant', 'cul-de-sac')
    commander(p, 'rouge', 1)
    attendre(p, () => p.atteles === 1)
    pause(p, 0.5)
    inverser(p, 'rouge')
    commander(p, 'rouge', 1)
    attendre(p, () => !rame(p, 'rouge').chemin.some((t) => t.seg === 'cul-de-sac'))
    commander(p, 'rouge', -1)
    attendre(p, () => rame(p, 'rouge').vitesse < 1)
    inverser(p, 'rouge')
    voie(p, 'q:avant', 'bas-est')
    voie(p, 'r:avant', 'haut')
    voie(p, 'p:avant', 'evitement')
    aller(p, 'rouge', 'ville')
    aller(p, 'rouge', 'ferme')
    aller(p, 'bleu', 'foret')
    // Le bleu se range sur la voie du milieu, pour laisser le rouge passer par l'évitement.
    voie(p, 'p:avant', 'bas')
    commander(p, 'bleu', 1)
    // Au milieu de la voie : près d'un aiguillage, il gênerait encore le rouge.
    attendre(p, () => rame(p, 'bleu').chemin.every((t) => t.seg === 'bas') && rame(p, 'bleu').tete > 340)
    commander(p, 'bleu', -1)
    attendre(p, () => rame(p, 'bleu').vitesse < 1)
    voie(p, 'p:avant', 'evitement')
    aller(p, 'rouge', 'ville')
  },
}

/** Attend que le train gris soit venu sur ce segment, puis l'ait quitté. */
function attendrePassage(p: Partie, segment: string): void {
  attendre(p, () => rame(p, 'gris').chemin.some((t) => t.seg === segment))
  attendre(p, () => !rame(p, 'gris').chemin.some((t) => t.seg === segment))
}

function expectArret(p: Partie): void {
  attendre(p, () => rame(p, 'rouge').vitesse < 1, 5)
}

export function resoudre(p: Partie): void {
  const s = SOLUTIONS[p.niveau.id]
  if (!s) throw new Error(`Pas de solution écrite pour ${p.niveau.id}`)
  s(p)
}
