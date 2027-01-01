/** Dessins des boutons : un enfant qui ne lit pas doit pouvoir choisir. */
export type NomIcone =
  | 'plan' | 'relief' | 'locomotive' | 'monter' | 'pose' | 'introuvable' | 'retour' | 'coeur'
  | 'pause' | 'rouler' | 'casque' | 'piece' | 'caisse' | 'idee' | 'reglages' | 'loupe' | 'envoyer' | 'drapeau' | 'wagon' | 'photo' | 'images'
  | 'etoile' | 'crayon' | 'retirer' | 'refaire' | 'moins' | 'suivant' | 'baguette' | 'poubelle' | 'plus'
  | 'arret' | 'doucement' | 'vite' | 'avertisseur' | 'compteur' | 'clochette' | 'note' | 'son' | 'muet' | 'nuit' | 'jour' | 'plein' | 'reduire' | 'toutvoir'
  | 'collection' | 'depot' | 'escargot' | 'sortir' | 'ranger' | 'portique' | 'cartes'
  | 'brouillard' | 'voyageur' | 'tour' | 'gare' | 'deplacer' | 'tourner'

const TRAITS: Record<NomIcone, string> = {
  // Le dessin du jeu : son émoji, gris sur blanc, se lisait à peine.
  brouillard: 'M4 7h12M8 11.5h12M3 16h9M15 16h5M7 20.5h10',
  voyageur: 'M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 20v-3a6 6 0 0 1 12 0v3',
  gare: 'M2 20h20M4 20v-8h16v8M2 12l4-5h12l4 5zM10 7V3h4v4M10 20v-4h4v4',
  tour: 'M5 12a7 7 0 1 1 2.6 5.4M5 18.5v-5h5',
  deplacer: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  tourner: 'M19 12a7 7 0 1 1-2.6-5.4M17.5 2.5v4.5H13',
  images: 'M3 8h13v12H3zM7 8V4h14v12h-5M6 17l3-4 2 2 2-3 2 5',
  plan: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14',
  relief: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  locomotive: 'M3 16V9h6V5h4v4h5l3 4v3zM7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01M14 5V3',
  monter: 'M3 20h18M5 20v-5h6v5M13 20v-9h6v9M8 15v-4h6',
  pose: 'M4 12.5l5 5L20 6.5',
  introuvable: 'M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18v.5',
  retour: 'M14 5l-7 7 7 7',
  suivant: 'M10 5l7 7-7 7',
  coeur: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  pause: 'M8 5v14M16 5v14',
  rouler: 'M7 5l12 7-12 7z',
  casque: 'M3 9h18v7h-6l-3-3-3 3H3zM3 12H1M21 12h2',
  piece: 'M5 4h14v16H5zM9 4v16M15 4v16',
  caisse: 'M3 8h18v12H3zM3 8l3-4h12l3 4M9 12h6',
  idee: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  reglages: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  loupe: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
  envoyer: 'M4 12l16-8-6 16-3-6z',
  drapeau: 'M5 21V4M5 4h13l-3 4.5 3 4.5H5',
  wagon: 'M2 16V8h20v8zM7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01M8 8v8M16 8v8',
  photo: 'M3 8h4l2-3h6l2 3h4v11H3zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  etoile: 'M12 3l2.7 5.7 6.2.8-4.5 4.3 1.1 6.2L12 17l-5.5 3 1.1-6.2L3.1 9.5l6.2-.8z',
  collection: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 13l1.4 3 3.2.4-2.4 2.2.6 3.2-2.8-1.6-2.8 1.6.6-3.2-2.4-2.2 3.2-.4z',
  crayon: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
  retirer: 'M8 5L3 10l5 5M3 10h11a5 5 0 0 1 0 10h-3',
  refaire: 'M16 5l5 5-5 5M21 10H10a5 5 0 0 0 0 10h3',
  moins: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM8 12h8',
  baguette: 'M4 20L15 9M13 7l4 4M18 3v3M16.5 4.5h3M6 5v2M5 6h2M19 14v2M18 15h2',
  poubelle: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v6M14 11v6',
  plus: 'M12 5v14M5 12h14',
  // La caisse ouverte, puis fermée : des flèches sur un plateau se lisaient « partager » et « télécharger ».
  sortir: 'M4 11h16v9H4zM4 11L2 6l7-1 3 6 3-6 7 1-2 5',
  ranger: 'M4 11h16v9H4zM3 7h18v4H3zM10 15h4',
  portique: 'M5 21V5h14v16M5 10h14M2 21h6M16 21h6',
  // Deux cartes l'une sur l'autre, un rond sur celle du dessus.
  cartes: 'M8 7h11v14H8zM5 17V3h11v1M13.5 11.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  arret: 'M6.5 6.5h11v11h-11z',
  // « On arrête » : le train rentre au dépôt. Un carré comme « Arrêt » les faisait confondre (issue 1115).
  depot: 'M3 21V10l9-6 9 6v11M8 21v-5a4 4 0 0 1 8 0v5M2 21h20',
  doucement: 'M9 5.5l7 6.5-7 6.5z',
  vite: 'M4 5.5l7 6.5-7 6.5zM13 5.5l7 6.5-7 6.5z',
  note: 'M9 18V5l10-2v12M9 18a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0zM19 15a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0z',
  clochette: 'M6 17c1.5-1.5 1.5-3 1.5-6a4.5 4.5 0 0 1 9 0c0 3 0 4.5 1.5 6zM12 4v2.5M10.5 20a1.7 1.7 0 0 0 3 0',
  escargot: 'M3 19h13c2.6 0 4-1.6 4-4V9.5M20 9.5L18.4 6M20 9.5L22 6.5M5.6 19a6 6 0 1 1 10.4-4c0 2.4-1.6 4-3.8 4M12.6 15a2.6 2.6 0 1 0-2.6 2.4',
  compteur: 'M5 18a9 9 0 1 1 14 0M12 13l4-5M12 12a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM6.5 12H8M16 12h1.5M12 6.5V8',
  avertisseur: 'M4 10v4l9 4V6zM13 9h3a3 3 0 0 1 0 6h-3M19.5 5.5l1.5-1.5M21 12h2M19.5 18.5l1.5 1.5',
  son: 'M4 10v4h3l5 4V6l-5 4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  muet: 'M4 10v4h3l5 4V6l-5 4zM16 9.5l5 5M21 9.5l-5 5',
  nuit: 'M19 14.5A8 8 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5zM17 4v3M15.5 5.5h3',
  jour: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M5 19l1.7-1.7M17.3 6.7L19 5',
  plein: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  toutvoir: 'M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4M9.5 9h5a3 3 0 0 1 0 6h-5a3 3 0 0 1 0-6z',
  reduire: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
}

export function Icone({ nom }: { nom: NomIcone }) {
  return (
    <svg className="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRAITS[nom]} />
    </svg>
  )
}
