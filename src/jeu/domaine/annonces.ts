/** Ce qui vient devant le train, dit à qui ne voit pas la table : la gare, et l'aiguillage avec sa voie ouverte. Pur, sans interface. */
import { APPROCHE } from '../../domaine/gare'
import { gareSous, type Partie, type Rame } from './partie'
import { sensVoie, type SensVoie } from './places'
import { aiguillages, cleAiguillage, oppose } from './reseau'
import { distanceJusqua, longueurDe, suivant, type Troncon } from './trains'

export interface Annonce {
  /** Ce dont on parle : tant qu'elle reste, on ne le redit pas. */
  cle: string
  texte: string
}

/** Le temps d'entendre la phrase et d'appuyer, en secondes. « Arrêt » mène au quai dès qu'il est à portée d'approche. */
const POUR_ENTENDRE = 1.2
/** Pour changer un aiguillage, il faut aussi trouver son bouton. */
const POUR_CHOISIR = 3
const VOIES: Record<SensVoie, string> = { droit: 'tout droit', gauche: 'à gauche', droite: 'à droite' }

/** Le prochain aiguillage qui offre un choix au train, à `portee` au plus. */
function aiguillageDevant(p: Partie, r: Rame, portee: number): string | null {
  const copie = { ...p.aiguilles }
  let t: Troncon = r.chemin.at(-1)!
  let devant = r.chemin.reduce((s, x) => s + p.reseau.segments.get(x.seg)!.longueur, 0) - r.tete
  while (devant <= portee) {
    const seg = p.reseau.segments.get(t.seg)!
    const arrivee = t.sens === 1 ? seg.vers : seg.de
    const cote = oppose(arrivee.cote)
    if (p.reseau.noeuds.get(arrivee.noeud)![cote].length > 1) return cleAiguillage(arrivee.noeud, cote)
    const suite = suivant(p.reseau, copie, t)
    if (!suite) return null
    t = suite
    devant += p.reseau.segments.get(t.seg)!.longueur
  }
  return null
}

export function aVenir(p: Partie, r: Rame): Annonce[] {
  if (p.gagnee) return []
  if (r.vitesse === 0) {
    const g = gareSous(p, r)
    return g ? [{ cle: `quai ${g.id}`, texte: `Gare ${g.nom}, à quai.` }] : []
  }
  const dites: Annonce[] = []
  const moitie = longueurDe(r) / 2
  const portee = APPROCHE + r.vitesse * POUR_ENTENDRE
  let proche: { nom: string; id: string; d: number } | null = null
  for (const g of p.niveau.gares) {
    const d = distanceJusqua(p.reseau, p.aiguilles, r, g.seg, g.s, portee)
    if (d !== null && d + moitie > 3 && d + moitie <= portee && (!proche || d < proche.d)) proche = { nom: g.nom, id: g.id, d }
  }
  if (proche) dites.push({ cle: `gare ${proche.id}`, texte: `Gare ${proche.nom}, bientôt.` })
  const id = aiguillageDevant(p, r, r.vitesse * POUR_CHOISIR)
  if (id) {
    const tous = aiguillages(p.reseau)
    const rang = tous.findIndex((a) => a.id === id)
    const voie = p.aiguilles[id] ?? 0
    dites.push({ cle: `aiguillage ${id} ${voie}`, texte: `Aiguillage ${rang + 1} : ${VOIES[sensVoie(p.reseau, tous[rang]!, voie)]}.` })
  }
  return dites
}
