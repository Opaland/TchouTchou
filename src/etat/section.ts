/** Une section de Réglages qu'un autre écran désigne : elle n'est plus en tête, on y mène au lieu de la faire chercher. */
export type Section = 'mesures' | 'copie'

let visee: Section | null = null
/** Demande à Réglages de s'ouvrir sur cette section. */
export function viserSection(section: Section) {
  visee = section
}
/** La section demandée, tant que Réglages n'a pas été quitté. */
export const sectionVisee = (): Section | null => visee
export function oublierSection() {
  visee = null
}
