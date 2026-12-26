/** Petit dessin de chaque pièce, pour la reconnaître sans lire. */
export function Picto({ id, sens }: { id: string; sens?: 1 | -1 }) {
  const bois = { fill: 'none', stroke: '#e6c88f', strokeWidth: 12, strokeLinecap: 'butt' as const }
  const bord = { fill: 'none', stroke: '#a97f3f', strokeWidth: 15, strokeLinecap: 'butt' as const }
  const dessin = () => {
    switch (id) {
      case 'droite-longue':
        return (<><path d="M4 24H60" {...bord} /><path d="M5 24H59" {...bois} /></>)
      case 'droite-courte':
        return (<><path d="M16 24H48" {...bord} /><path d="M17 24H47" {...bois} /></>)
      case 'courbe-grande':
        return (<><path d="M54 45A44 44 0 0 0 41 13" {...bord} /><path d="M54 44A44 44 0 0 0 41.5 14" {...bois} /></>)
      case 'courbe-petite':
        return (<><path d="M40 45A60 60 0 0 0 35.4 21" {...bord} /><path d="M40 44A60 60 0 0 0 35.6 22" {...bois} /></>)
      case 'rampe':
        return (<><path d="M4 40C26 40 38 14 60 14" {...bord} stroke="#b0610c" /><path d="M5 40C26 40 38 14 59 14" {...bois} stroke="#f39a2b" /></>)
      case 'pilier':
        return <rect x="20" y="8" width="24" height="34" rx="3" fill="#2a5fb0" />
      case 'tunnel':
        return <path d="M8 42V24a24 20 0 0 1 48 0v18H44V26a12 10 0 0 0-24 0v16z" fill="#d63a2f" />
      case 'gare':
        return (<><path d="M10 22 32 6l22 16z" fill="#d63a2f" /><rect x="14" y="22" width="36" height="20" fill="#f2b632" /></>)
      case 'arbre':
        return (<><rect x="29" y="30" width="6" height="12" fill="#a97f3f" /><circle cx="32" cy="20" r="14" fill="#1f5f4a" /></>)
      // Les véhicules, vus de côté, l'avant à droite.
      case 'locomotive':
        return (<><rect x="10" y="20" width="44" height="15" rx="3" fill="#12a5a0" /><rect x="10" y="9" width="19" height="14" rx="2" fill="#12a5a0" /><rect x="8" y="7" width="23" height="4" rx="2" fill="#ffffff" /><rect x="14" y="13" width="11" height="7" rx="1" fill="#bfe3f2" /><rect x="36" y="15" width="9" height="5" rx="2" fill="#f4dc3a" /><circle cx="52" cy="26" r="2.5" fill="#fff3b0" /><circle cx="19" cy="39" r="5" fill="#22302a" /><circle cx="19" cy="39" r="1.8" fill="#f2b632" /><circle cx="45" cy="39" r="5" fill="#22302a" /><circle cx="45" cy="39" r="1.8" fill="#f2b632" /></>)
      case 'wagon':
        return (<><circle cx="23" cy="20" r="6" fill="#c99a5b" /><circle cx="41" cy="20" r="6" fill="#c99a5b" /><circle cx="32" cy="13" r="6" fill="#c99a5b" /><path d="M9 20h46v15H9z" fill="#8a5a2b" /><path d="M9 20h46v4H9z" fill="#6f4520" /><circle cx="20" cy="39" r="5" fill="#22302a" /><circle cx="20" cy="39" r="1.8" fill="#f2b632" /><circle cx="44" cy="39" r="5" fill="#22302a" /><circle cx="44" cy="39" r="1.8" fill="#f2b632" /></>)
      case 'voiture':
        return (<><rect x="8" y="12" width="48" height="23" rx="3" fill="#e86aa6" /><rect x="6" y="9" width="52" height="5" rx="2.5" fill="#ffffff" /><rect x="13" y="18" width="9" height="8" rx="1" fill="#bfe3f2" /><rect x="27.5" y="18" width="9" height="8" rx="1" fill="#bfe3f2" /><rect x="42" y="18" width="9" height="8" rx="1" fill="#bfe3f2" /><circle cx="20" cy="39" r="5" fill="#22302a" /><circle cx="20" cy="39" r="1.8" fill="#f2b632" /><circle cx="44" cy="39" r="5" fill="#22302a" /><circle cx="44" cy="39" r="1.8" fill="#f2b632" /></>)
      default:
        return (<><path d="M20 30a12 12 0 0 1 24 0v6H20z" fill="#f2b632" /><circle cx="32" cy="40" r="4" fill="#a97f3f" /><rect x="29" y="8" width="6" height="12" fill="#22302a" /></>)
    }
  }
  return (
    <svg className="picto" viewBox="0 0 64 48" aria-hidden="true">
      {/* Les courbes se lisent du bas vers le haut, comme le train avance : la gauche part à gauche.
          Une courbe à droite ou une rampe qui descend : le même dessin, retourné. */}
      <g transform={sens === -1 ? 'translate(64 0) scale(-1 1)' : undefined}>{dessin()}</g>
    </svg>
  )
}
