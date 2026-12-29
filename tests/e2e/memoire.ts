import type { Page } from '@playwright/test'

/**
 * Poser dans le navigateur d'un parcours les données que l'application garde sur l'appareil.
 * Ce qu'on donne remplace tout : rien de ce qui était gardé ne reste à côté.
 */
const CLE = 'tchoutchou-v1'
const gardees = (etat: object) => JSON.stringify({ state: etat, version: 0 })

/** Sur une page déjà ouverte. L'application ne les lit qu'au chargement suivant : recharger, ou changer de page. */
export async function ecrireMemoire(page: Page, etat: object) {
  await page.evaluate(([cle, texte]) => localStorage.setItem(cle!, texte!), [CLE, gardees(etat)])
}

/** Avant le premier chargement de l'onglet, et lui seul : un rechargement garde ce que l'application a écrit depuis. */
export async function semerAuPremierChargement(page: Page, etat: object) {
  await page.addInitScript(
    ([cle, texte]) => {
      if (sessionStorage.getItem('deja')) return
      sessionStorage.setItem('deja', '1')
      localStorage.setItem(cle!, texte!)
    },
    [CLE, gardees(etat)],
  )
}

/** Avant chaque chargement : un rechargement repart de ces données. */
export async function semerAChaqueChargement(page: Page, etat: object) {
  await page.addInitScript(([cle, texte]) => localStorage.setItem(cle!, texte!), [CLE, gardees(etat)])
}
