/**
 * Le titre de l'onglet du navigateur, écrit d'ici seulement : l'application donne le nom de l'écran, le guide dit
 * qu'on monte. Chacun de son côté, ils se recouvraient quand le circuit changeait de nom pendant le guide.
 */
let ecran: string | undefined
let montage = false

const ecrire = () => {
  document.title = ecran ? `${montage ? 'Montage : ' : ''}${ecran} · TchouTchou` : 'TchouTchou'
}

/** L'écran affiché ; pour une fiche, le nom de son circuit. */
export function nommerEcran(nom: string | undefined) {
  ecran = nom
  ecrire()
}

/** Le guide s'ouvre sur le circuit affiché. Rend de quoi dire qu'il se ferme. */
export function direMontage(): () => void {
  montage = true
  ecrire()
  return () => {
    montage = false
    ecrire()
  }
}
