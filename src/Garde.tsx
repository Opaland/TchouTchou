import { Component, type ReactNode } from 'react'

/** Dernier filet : si un écran plante, on le dit et on propose de repartir, au lieu d'une page blanche. */
export class Garde extends Component<{ children: ReactNode }, { casse: boolean }> {
  state = { casse: false }

  static getDerivedStateFromError() {
    return { casse: true }
  }

  render() {
    if (!this.state.casse) return this.props.children
    return (
      <section className="page">
        <h1>Oups, un rail a sauté</h1>
        <p className="chapo">Cet écran n’a pas pu s’afficher. Vos rails et vos circuits gardés sont toujours là.</p>
        <button
          type="button"
          className="bouton principal"
          onClick={() => {
            // On repart sans le lien qui a pu causer la panne.
            window.location.replace(window.location.pathname)
          }}
        >
          Repartir
        </button>
      </section>
    )
  }
}
