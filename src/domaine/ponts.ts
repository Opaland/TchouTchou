/**
 * Des ponts en plus, quand « Je veux… » demande plus de rampes que la forme n'en porte. La fabrique de
 * formes pose un pont là où la voie se croise : le géant n'en a que deux, quelle que soit la caisse. Ici,
 * après coup, une ligne droite devient une bosse : la voie monte, passe, redescend. Une rampe a la
 * longueur d'une droite longue, la boucle se referme donc comme avant. Rien n'est jugé ici : `valider`
 * tranche ensuite, appuis de la caisse compris.
 */
import { tracer, type Catalogue, type Circuit, type Element } from './circuit'
import { contient, type Voulu } from './demande'
import { DESCEND, MONTE } from './formes'
import type { Inventaire } from './pieces'
import { LARGEUR_VOIE, PILIER_TUNNEL, pilierSurVoie, seCroise } from './validation'

/** Écart de longueur entre une rampe et la droite qu'elle remplace, que les joints absorbent. */
const JEU_RAMPE = 4

const compteRampes = (elements: Element[]) => elements.filter((e) => e.piece === 'rampe').length

/** Où commence une bosse de `n` pièces : des droites nues, au sol, sans rampe à côté ni pièce à dessin contre elle. */
function places(elements: Element[], cat: Catalogue, n: number): number[] {
  const total = elements.length
  const rampe = cat.get('rampe')?.longueur ?? 0
  const { poses } = tracer({ id: '', nom: '', elements }, cat)
  const piece = (i: number) => cat.get(elements[(i + total) % total]!.piece)
  const nue = (i: number) => piece(i)?.genre === 'droite' && !piece(i)?.habit && (poses[i]?.z ?? 0) <= 1
  const commeRampe = (i: number) => Math.abs((piece(i)?.longueur ?? 0) - rampe) <= JEU_RAMPE
  const tranquille = (i: number) => piece(i)?.genre !== 'rampe' && !piece(i)?.habit
  const sortie: number[] = []
  for (let i = 0; i + n <= total; i++) {
    if (!commeRampe(i) || !commeRampe(i + n - 1) || !tranquille(i - 1) || !tranquille(i + n)) continue
    if (Array.from({ length: n }, (_, k) => i + k).every(nue)) sortie.push(i)
  }
  return sortie
}

/**
 * Le circuit avec autant de rampes que demandé ; `null` s'il en a déjà assez, si la caisse n'en a pas
 * tant, ou si les droites manquent. Chaque bosse va là où elle laisse leur place aux tunnels demandés.
 */
export function ajouterPonts(elements: Element[], inv: Inventaire, cat: Catalogue, voulu: Voulu): Element[] | null {
  const voulues = voulu['rampe'] ?? 0
  const bosses = Math.ceil((voulues - compteRampes(elements)) / 2)
  if (bosses <= 0 || compteRampes(elements) + 2 * bosses > (inv['rampe'] ?? 0)) return null
  const tunnels = voulu[PILIER_TUNNEL] ?? 0
  const dejaHaut = tracer({ id: '', nom: '', elements }, cat).poses.filter((p) => p.z > 1).length
  const appuis = (inv['pilier'] ?? 0) + (inv[PILIER_TUNNEL] ?? 0) - dejaHaut
  if (appuis < bosses) return null
  // Une droite au sommet demande deux appuis ; quand ils sont comptés, les deux rampes se joignent sur un seul.
  let avecSommet = Math.min(bosses, appuis - bosses)
  let courant = elements
  for (let k = 0; k < bosses; k++) {
    let meilleur: { elements: Element[]; tunnels: number } | null = null
    for (const n of avecSommet > 0 ? [3, 2] : [2]) {
      const ici = places(courant, cat, n)
      // Réparties le long de la voie plutôt que serrées sur la première ligne droite.
      const debut = Math.floor((ici.length * k) / bosses)
      for (const i of [...ici.slice(debut), ...ici.slice(0, debut)]) {
        const essai = [...courant.slice(0, i), MONTE, ...courant.slice(i + 1, i + n - 1), DESCEND, ...courant.slice(i + n)]
        const c: Circuit = { id: '', nom: '', elements: essai }
        const abris = tunnels > 0 ? contient(c, cat, PILIER_TUNNEL, tunnels) : 0
        if (meilleur && abris <= meilleur.tunnels) continue
        // La voie qui passe sous un pont ne se soulève pas : elle toucherait celle du dessus.
        if (seCroise(c, cat, LARGEUR_VOIE) || pilierSurVoie(c, cat, LARGEUR_VOIE)) continue
        meilleur = { elements: essai, tunnels: abris }
        if (abris >= tunnels) break
      }
      if (meilleur && meilleur.tunnels >= tunnels) {
        if (n === 3) avecSommet--
        break
      }
    }
    if (!meilleur) return null
    courant = meilleur.elements
  }
  return courant
}
