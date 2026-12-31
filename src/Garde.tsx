import { Component, type ReactNode } from 'react'

/**
 * Un écran chargé à la demande n'est pas venu. Le plus souvent, une mise à jour faite dans un autre onglet a retiré les
 * fichiers de cette version-ci. Chaque navigateur le dit à sa façon : Chrome, Firefox, puis Safari.
 */
const morceauManquant = (e: unknown) => /dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(e instanceof Error ? e.message : '')

/** Dernier filet : si un écran plante, on le dit et on propose de repartir, au lieu d'une page blanche. */
export class Garde extends Component<{ children: ReactNode }, { casse: boolean; perime: boolean }> {
  state = { casse: false, perime: false }

  static getDerivedStateFromError(e: unknown) {
    return { casse: true, perime: morceauManquant(e) && navigator.onLine !== false }
  }

  render() {
    if (!this.state.casse) return this.props.children
    return (
      <section className="page">
        <h1>{this.state.perime ? 'Cette page est à recharger' : 'Oups, un rail a sauté'}</h1>
        <p className="chapo">{this.state.perime ? 'TchouTchou a sans doute été mis à jour dans un autre onglet : celui-ci est resté à l’ancienne version. ' : 'Cet écran n’a pas pu s’afficher. '}Vos rails et vos circuits gardés sont toujours là.</p>
        <button
          type="button"
          className="bouton principal"
          onClick={() => {
            // On repart sans le lien qui a pu causer la panne.
            window.location.replace(window.location.pathname)
          }}
        >
          {this.state.perime ? 'Recharger' : 'Repartir'}
        </button>
      </section>
    )
  }
}
