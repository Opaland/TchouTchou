/** Propose un texte à enregistrer dans un fichier. */
export function telecharger(texte: string, type: string, nom: string) {
  const adresse = URL.createObjectURL(new Blob([texte], { type }))
  const lien = document.createElement('a')
  lien.href = adresse
  lien.download = nom
  document.body.append(lien)
  lien.click()
  lien.remove()
  window.setTimeout(() => URL.revokeObjectURL(adresse), 10_000)
}
