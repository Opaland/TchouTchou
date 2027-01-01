/**
 * Le titre de l'onglet du navigateur, écrit d'ici seulement : l'application donne le nom de l'écran, le guide dit
 * qu'on monte, la mission, le rangement, le dépôt, le décor et l'image disent ce qu'ils sont. Chacun de son côté, ils se recouvraient quand le circuit changeait de nom pendant le guide.
 */
let ecran: string | undefined
let sur = ''

const ecrire = () => {
  document.title = ecran ? `${sur && `${sur} : `}${ecran} · TchouTchou` : 'TchouTchou'
}

/** L'écran affiché ; pour une fiche, le nom de son circuit. */
export function nommerEcran(nom: string | undefined) {
  ecran = nom
  ecrire()
}

/** Le guide, la mission, le rangement, le décor ou l'image s'ouvre sur le circuit affiché. Rend de quoi dire qu'il se ferme. */
export function direSurCircuit(quoi: 'Montage' | 'Mission' | 'Transforme-le' | 'Rangement' | 'Décorer' | 'Image' | 'Au dépôt' | 'Portiques' | 'Gares' | 'Cartes d’action'): () => void {
  sur = quoi
  ecrire()
  return () => {
    sur = ''
    ecrire()
  }
}
