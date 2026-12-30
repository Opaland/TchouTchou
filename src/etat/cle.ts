import { create } from 'zustand'

/**
 * La clé Anthropic du parent. Par défaut elle ne vit qu'en mémoire, le temps
 * de la visite. Si le parent le demande, elle est écrite sous `tchoutchou-cle`,
 * à part de `tchoutchou-v1` : elle ne suit ni la caisse, ni les liens de partage.
 */
export const NOM_CLE = 'tchoutchou-cle'

/** Une clé Anthropic plausible : son préfixe, puis un seul mot. Rien n'est vérifié en ligne. */
export function cleValide(texte: string): boolean {
  return texte.length >= 20 && texte.length <= 300 && /^sk-ant-[A-Za-z0-9_-]+$/.test(texte)
}

/** La clé gardée sur l'appareil ; une valeur abîmée est retirée au passage. */
function lire(): string | null {
  try {
    const v = window.localStorage.getItem(NOM_CLE)
    if (v === null) return null
    if (cleValide(v)) return v
    window.localStorage.removeItem(NOM_CLE)
    return null
  } catch {
    return null
  }
}

interface Trace {
  cle: string | null
  gardee: boolean
}

interface EtatCle extends Trace {
  /** L'état d'avant le dernier enregistrement ou effacement, pour l'annuler tant que l'application reste ouverte. */
  precedente: Trace | null
  /** Rend faux si l'on voulait garder la clé sur l'appareil et qu'il a refusé : elle ne vaut alors que jusqu'à la fermeture. */
  enregistrer: (cle: string, seSouvenir: boolean) => boolean
  effacer: () => void
  /** La case « Se souvenir » touchée sans nouvelle clé : celle qu'on a s'écrit sur l'appareil, ou en part tout de suite. Rend faux si l'appareil refuse. */
  garderSurAppareil: (oui: boolean) => boolean
  retablir: () => void
}

function ecrire(cle: string | null): boolean {
  try {
    if (cle === null) window.localStorage.removeItem(NOM_CLE)
    else window.localStorage.setItem(NOM_CLE, cle)
    return true
  } catch {
    return false
  }
}

const lue = typeof window === 'undefined' ? null : lire()

export const useCle = create<EtatCle>()((set, get) => ({
  cle: lue,
  gardee: lue !== null,
  precedente: null,
  enregistrer: (cle, seSouvenir) => {
    const { cle: avant, gardee } = get()
    const ecrite = ecrire(seSouvenir ? cle : null)
    set({ cle, gardee: seSouvenir && ecrite, precedente: avant ? { cle: avant, gardee } : null })
    return ecrite || !seSouvenir
  },
  effacer: () => {
    const { cle: avant, gardee } = get()
    ecrire(null)
    set({ cle: null, gardee: false, precedente: avant ? { cle: avant, gardee } : null })
  },
  garderSurAppareil: (oui) => {
    const { cle, gardee } = get()
    if (!cle) return true
    const faite = ecrire(oui ? cle : null)
    // Un remplacement de clé s'annule encore : la case ne parle que de la clé d'aujourd'hui.
    set({ gardee: faite ? oui : gardee })
    return faite
  },
  retablir: () => {
    const p = get().precedente
    if (!p) return
    const ecrite = ecrire(p.gardee ? p.cle : null)
    set({ cle: p.cle, gardee: p.gardee && ecrite, precedente: null })
  },
}))

/**
 * Un autre onglet a changé la clé gardée sur l'appareil : celui-ci s'aligne, sans
 * rechargement. Une clé effacée ailleurs ne sert plus ici non plus, et rien de ce
 * que cet onglet savait d'avant ne peut la remettre sur l'appareil.
 */
export function suivreAutreOnglet(e: Pick<StorageEvent, 'key' | 'oldValue' | 'newValue'>) {
  // Une clé nulle : tout le stockage de l'appareil a été vidé.
  if (e.key !== NOM_CLE && e.key !== null) return
  const { cle, gardee } = useCle.getState()
  if (e.newValue !== null && cleValide(e.newValue)) {
    useCle.setState({ cle: e.newValue, gardee: true, precedente: null })
    return
  }
  // Effacée ailleurs. Une clé que cet onglet ne tient qu'en mémoire, et qui n'est pas celle effacée, reste la sienne.
  if (gardee || (cle !== null && cle === e.oldValue)) useCle.setState({ cle: null, gardee: false, precedente: null })
  else useCle.setState({ precedente: null })
}

if (typeof window !== 'undefined') window.addEventListener('storage', suivreAutreOnglet)

let visee = false
/** Demande à Réglages de s'ouvrir sur le champ de la clé. */
export function viserCle() {
  visee = true
}
/** Vrai tant que la demande attend : la porte de Réglages s'en sert pour savoir qu'un adulte arrive exprès. */
export function cleAttendue(): boolean {
  return visee
}
/** Vrai une seule fois après `viserCle`. */
export function cleVisee(): boolean {
  const v = visee
  visee = false
  return v
}
