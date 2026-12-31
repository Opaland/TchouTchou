import type { Allure, Cran } from '../domaine/conduite'

/**
 * L'allure du dernier circuit regardé rouler, pour les deux vues en relief : un train arrêté dans l'une ne repart pas
 * dans l'autre. Un seul circuit, le temps de la visite.
 */
let gardee: { circuit: string; allure: Allure; cran: Cran } | null = null

export const garderAllure = (circuit: string, allure: Allure, cran: Cran): void => void (gardee = { circuit, allure, cran })
export const allureGardee = (circuit: string) => (gardee?.circuit === circuit ? gardee : null)
