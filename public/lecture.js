// « Lecture confortable » : posé avant le premier dessin, pour que l'écran ne change pas de couleur sous les yeux.
// Un fichier à part : les règles de contenu du site refusent les scripts écrits dans la page. Même clé que src/etat/lectureConfortable.ts.
try {
  if (localStorage.getItem('tchoutchou-lecture-confortable-v1') === 'oui') document.documentElement.setAttribute('data-lecture', 'confortable')
} catch {
  // Stockage refusé : l'écran ordinaire.
}
