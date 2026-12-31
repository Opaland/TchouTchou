import { create } from 'zustand'

/** Une section de Réglages qu'un autre écran désigne : elle n'est plus en tête, on y mène au lieu de la faire chercher. */
export type Section = 'mesures' | 'copie'

/** `fois` compte les demandes : la même section redemandée, Réglages déjà ouvert, y mène de nouveau. */
export const useSection = create<{ visee: Section | null; fois: number }>(() => ({ visee: null, fois: 0 }))
/** Demande à Réglages de s'ouvrir sur cette section, ou d'y aller s'il est déjà ouvert. */
export function viserSection(section: Section) {
  useSection.setState((s) => ({ visee: section, fois: s.fois + 1 }))
}
/** La section demandée, tant que Réglages n'a pas été quitté. */
export const sectionVisee = (): Section | null => useSection.getState().visee
export function oublierSection() {
  useSection.setState({ visee: null })
}
