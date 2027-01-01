/**
 * Les circuits de rêve (issue 447) : de grands circuits choisis d'avance, que la famille n'a pas
 * forcément de quoi monter. On dit seulement ce qui manquerait. Ils ont été trouvés par notre propre
 * recherche, et sont gardés ici sous leur signature : aucun plan de fabricant.
 */
import type { Catalogue, Circuit } from './circuit'
import type { Inventaire } from './pieces'
import { decoder } from './solveur'
import { manquantes, TOLERANCE_DEFAUT, valider } from './validation'

export interface Reve {
  cle: string
  circuit: Circuit
}

const REVES: Array<{ cle: string; nom: string; code: string }> = [
  { cle: 'pont', nom: 'Le grand passe-dessous', code: 'CDDCDDLLLLCGGLGGLLGGCMLNDD' },
  { cle: 'voyage', nom: 'Le grand voyage', code: 'CCDDLLCDDLCDDLCCMLNggggCggggCGGLLL' },
  // Ceux-ci demandent des pièces d'autres coffrets compatibles que ceux proposés dans « Mes rails ».
  { cle: 'etoile', nom: 'L’étoile aux ponts', code: 'AADDDLGCCDDDLGCCDDDLGTODDDLG' },
  { cle: 'gare', nom: 'Le tour de la plaque tournante', code: 'CCLCDLDDGDGLDDLCKUPUQDLDDGDGLDDL' },
  // Pour une grande caisse (issue 802) : rien que des courbes, des droites et un pont, comme à la maison.
  { cle: 'promenade', nom: 'La longue promenade', code: 'LLCCDDLLLLLLCCGGLLGGCCLLLLLLDDGGGGLLCCDDLLLLLLCCGGLLGGCCLLLLLLDDGGGG' },
  { cle: 'passerelle', nom: 'Les deux grands ponts', code: 'LLCDDLLLCGGLLCCGGCLLLDDMLNCCDDLLDDLLDDLLLLGGLLCDDLLLCGGLLCCGGCLLLDDMLNCCDDLLDDLLDDLLLLGG' },
  { cle: 'geant', nom: 'Le géant du salon', code: 'DDLLLLLLCCGGGGCCLLLLLLDDDDLLLLLCCCGGGGCCCLLLLLDDGGGGDDLLLLLLCCGGGGCCLLLLLLDDDDLLLLLCCCGGGGCCCLLLLLDDGGGG' },
]

/** Ceux qui se referment avec les longueurs de la famille : un rêve impossible à monter n'en est pas un. */
export function reves(cat: Catalogue, largeur: number): Reve[] {
  return REVES.flatMap(({ cle, nom, code }) => {
    const circuit = decoder(code, nom)
    // Sans caisse, seules les pièces manquent : tout autre défaut écarte le circuit.
    const { problemes } = valider(circuit, cat, {}, { tol: TOLERANCE_DEFAUT, largeur })
    return problemes.every((p) => p.code === 'manque' || p.code === 'piliers') ? [{ cle, circuit }] : []
  })
}

const total = (inv: Inventaire) => Object.values(inv).reduce((s, q) => s + q, 0)

/** Chaque rêve avec ce qui manque à la caisse, le plus proche en tête. */
export function classerReves(liste: Reve[], cat: Catalogue, inv: Inventaire): Array<Reve & { manque: Inventaire }> {
  return liste.map((r) => ({ ...r, manque: manquantes(r.circuit, cat, inv) })).sort((a, b) => total(a.manque) - total(b.manque))
}
