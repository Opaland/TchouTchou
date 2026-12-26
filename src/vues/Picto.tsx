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
      case 'droite-108':
        return (<><path d="M20 24H44" {...bord} /><path d="M21 24H43" {...bois} /></>)
      case 'droite-72':
        return (<><path d="M24 24H40" {...bord} /><path d="M25 24H39" {...bois} /></>)
      case 'droite-54-trous':
        // Deux creux : un rond sombre à chaque bout.
        return (<><path d="M21 24H43" {...bord} strokeWidth={19} /><path d="M22 24H42" {...bois} strokeWidth={16} /><circle cx="26" cy="24" r="3.6" fill="#22302a" /><circle cx="38" cy="24" r="3.6" fill="#22302a" /></>)
      case 'droite-54-tenons':
        // Deux tenons : un bouton de bois qui dépasse à chaque bout.
        return (<><path d="M17 24H47" stroke="#a97f3f" strokeWidth={5} /><circle cx="17" cy="24" r="5" fill="#e6c88f" stroke="#a97f3f" strokeWidth={2} /><circle cx="47" cy="24" r="5" fill="#e6c88f" stroke="#a97f3f" strokeWidth={2} /><path d="M24 24H40" {...bord} strokeWidth={19} /><path d="M25 24H39" {...bois} strokeWidth={16} /></>)
      case 'aiguillage-gauche':
      case 'aiguillage-droit': {
        // Vu de dessus, le train va vers la droite du dessin : « à gauche » part vers le haut.
        const haut = id === 'aiguillage-gauche'
        const y = haut ? 34 : 14
        const branche = haut ? 'M8 34C30 34 44 24 54 6' : 'M8 14C30 14 44 24 54 42'
        return (<><path d={branche} {...bord} /><path d={branche} {...bois} /><path d={`M6 ${y}H58`} {...bord} /><path d={`M7 ${y}H57`} {...bois} /></>)
      }
      case 'passage-a-niveau':
        return (<><rect x="14" y="5" width="36" height="38" rx="3" fill="#8d939b" stroke="#5d646d" strokeWidth={2} /><path d="M12 24H52" {...bord} /><path d="M13 24H51" {...bois} /><path d="M19 37H45" stroke="#d63a2f" strokeWidth={5} /><path d="M19 37H45" stroke="#fff" strokeWidth={5} strokeDasharray="5 6" strokeDashoffset={-6} /><circle cx="19" cy="37" r="4" fill="#fff" stroke="#22302a" strokeWidth={2} /></>)
      case 'clochette-brio':
        return (<><path d="M22 36H42" {...bord} /><path d="M23 36H41" {...bois} /><rect x="30.5" y="4" width="3" height="8" fill="#22302a" /><path d="M23 22a9 10 0 0 1 18 0v3H23z" fill="#f2b632" stroke="#8a6a12" strokeWidth={1.5} /><circle cx="32" cy="26.5" r="2.6" fill="#8a6a12" /></>)
      case 'pont-arcs':
        return (<><path d="M14 34H50" {...bord} /><path d="M15 34H49" {...bois} /><path d="M15 27a8.5 12 0 0 1 17 0a8.5 12 0 0 1 17 0" fill="none" stroke="#d63a2f" strokeWidth={4.5} strokeLinecap="round" /></>)
      case 'grand-pont':
        return (<><path d="M3 36H61" {...bord} stroke="#b0610c" /><path d="M4 36H60" {...bois} stroke="#f39a2b" /><path d="M5 29a9 16 0 0 1 18 0a9 16 0 0 1 18 0a9 16 0 0 1 18 0" fill="none" stroke="#e2701a" strokeWidth={4.5} strokeLinecap="round" /></>)
      case 'plaque-tournante':
        return (<><path d="M23.3 3h17.4L53 15.3v17.4L40.7 45H23.3L11 32.7V15.3z" fill="#2f9e5b" stroke="#1f6b3d" strokeWidth={2.5} /><circle cx="32" cy="24" r="15" fill="#57b97c" /><g transform="rotate(-22 32 24)"><path d="M17 24H47" {...bord} strokeWidth={12} /><path d="M18 24H46" {...bois} strokeWidth={9} /></g><circle cx="32" cy="24" r="2.5" fill="#22302a" /></>)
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
