import type { ImageEnvoyee } from './comptage'

/** Assez pour distinguer une droite courte d'une longue, sans envoyer la photo entière du téléphone. */
export const GRAND_COTE = 2016

/** Taille après réduction, proportions gardées ; une petite image n'est pas agrandie. */
export function tailleReduite(largeur: number, hauteur: number, grandCote = GRAND_COTE): { largeur: number; hauteur: number } {
  const facteur = Math.min(1, grandCote / Math.max(largeur, hauteur, 1))
  return { largeur: Math.max(1, Math.round(largeur * facteur)), hauteur: Math.max(1, Math.round(hauteur * facteur)) }
}

/**
 * Réduit une photo dans le navigateur et la rend en JPEG encodé. Redessiner
 * l'image retire aussi ses métadonnées (lieu, appareil). Rien n'est conservé.
 */
export async function reduire(fichier: Blob): Promise<ImageEnvoyee> {
  const image = await createImageBitmap(fichier, { imageOrientation: 'from-image' })
  try {
    const { largeur, hauteur } = tailleReduite(image.width, image.height)
    const toile = document.createElement('canvas')
    toile.width = largeur
    toile.height = hauteur
    const ctx = toile.getContext('2d')
    if (!ctx) throw new Error('canvas')
    ctx.drawImage(image, 0, 0, largeur, hauteur)
    const url = toile.toDataURL('image/jpeg', 0.85)
    const donnees = url.slice(url.indexOf(',') + 1)
    if (!url.startsWith('data:image/jpeg') || donnees === '') throw new Error('jpeg')
    return { mediaType: 'image/jpeg', donnees }
  } finally {
    image.close()
  }
}
