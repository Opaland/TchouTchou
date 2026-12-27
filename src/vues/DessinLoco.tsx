import { locomotive, type ModeleLoco } from '../domaine/locomotives'

/** La locomotive vue de côté, dans ses couleurs : on choisit sans lire. */
export function DessinLoco({ modele, visage = false }: { modele: ModeleLoco; visage?: boolean }) {
  const l = locomotive(modele)
  // De petites roues à moyeu de bois, comme sur les trains de la voie.
  const roues = (xs: number[], r = 3.6, moyeu = '#d9a860') =>
    xs.map((x) => (
      <g key={x}>
        <circle cx={x} cy={29 - r} r={r} fill="#22302a" />
        <circle cx={x} cy={29 - r} r={r * 0.4} fill={moyeu} />
      </g>
    ))
  /** Le carénage arrondi qui coiffe les roues d'un bogie. */
  const bogies = (xs: number[], mat = '#22302a') => xs.map((x) => <rect key={x} x={x} y="21.5" width="13" height="3.8" rx="1.8" fill={mat} />)
  return (
    <svg className="dessin-loco" viewBox="0 0 48 30" aria-hidden="true">
      {modele === 'electrique' && (
        <>
          {/* Le capot rond, la cabine au toit bombé, le socle de bois clair. */}
          <path d="M17 11h18c6 0 9 3 9 7v3H17z" fill={l.caisse} />
          <rect x="6" y="6" width="15" height="15" rx="2" fill={l.caisse} />
          <path d="M3.500 7c0-4 3-5.500 6-5.500h8c3 0 6 1.500 6 5.500z" fill={l.toit} stroke="#22302a" strokeWidth="0.6" />
          <rect x="9" y="8.500" width="9" height="7" rx="2" fill="#bfe3f2" />
          <rect x="27" y="9.500" width="10" height="2" rx="1" fill="#ffffff" stroke="#22302a" strokeWidth="0.5" />
          <path d="M28.500 9.500c0-5 7-5 7 0z" fill="#f4dc3a" stroke="#22302a" strokeWidth="0.5" />
          <rect x="4" y="20" width="41" height="4" rx="2" fill={l.toit} stroke="#22302a" strokeWidth="0.5" />
          {/* Les aimants qui accrochent les wagons. */}
          {[1, 45].map((x) => (
            <rect key={x} x={x} y="20" width="3" height="3.500" rx="1.200" fill="#22302a" />
          ))}
          {visage ? (
            // La mascotte : la même locomotive, avec des yeux et un sourire à l'avant.
            <>
              <circle cx="30" cy="15" r="2.4" fill="#ffffff" stroke="#22302a" strokeWidth="0.5" />
              <circle cx="38" cy="15" r="2.4" fill="#ffffff" stroke="#22302a" strokeWidth="0.5" />
              <circle cx="30.7" cy="15.3" r="1" fill="#22302a" />
              <circle cx="38.7" cy="15.3" r="1" fill="#22302a" />
              <path d="M31 18.300q3 2 6 0" fill="none" stroke="#22302a" strokeWidth="0.8" strokeLinecap="round" />
            </>
          ) : (
            <circle cx="42" cy="16" r="2" fill="#fff3b0" stroke="#22302a" strokeWidth="0.5" />
          )}
          {roues([13, 36], 4)}
        </>
      )}
      {modele === 'vapeur' && (
        <>
          <rect x="17" y="10.500" width="23" height="10.500" rx="1" fill={l.caisse} />
          {[22, 30].map((x) => (
            <rect key={x} x={x} y="10.500" width="1.400" height="10.500" fill="#f2b632" />
          ))}
          {/* La boîte à fumée noire, sa porte bombée et l’écran pare-fumée. */}
          <path d="M37 10h3c3 0 4 2.500 4 5.500s-1 5.500-4 5.500h-3z" fill={l.toit} />
          <path d="M33 14c0-4 2-6 5-6v13h-5z" fill={l.toit} />
          <rect x="4" y="5" width="14" height="18" rx="1.500" fill={l.caisse} />
          <path d="M2.500 6c0-3 2-4 4-4h9c2 0 4 1 4 4z" fill={l.toit} />
          <rect x="7" y="8" width="8" height="6.500" rx="2" fill="#bfe3f2" />
          <path d="M37 10l1-5-1.500-2h7L42 5l1 5z" fill="#22302a" />
          <path d="M24.500 10.500a3.200 3.800 0 0 1 6.400 0z" fill="#f2b632" />
          <rect x="3" y="20" width="41" height="2" fill="#22302a" />
          <rect x="43" y="19.500" width="3.500" height="3.500" rx="0.500" fill="#a8244c" />
          {roues([10, 20, 30], 4.8, '#c8405f')}
          {roues([41], 2.8, '#c8405f')}
          {/* La bielle qui relie les roues. */}
          <rect x="9" y="23.400" width="22" height="1.600" rx="0.800" fill="#a8244c" />
        </>
      )}
      {modele === 'diesel' && (
        <>
          {/* Une longue caisse, une cabine à chaque bout. */}
          <path d="M8 6h32c2 0 3 1 3.500 3l2 8v5h-43v-5l2-8c.5-2 1.500-3 3.500-3z" fill={l.caisse} stroke="#22302a" strokeWidth="0.5" />
          <path d="M2.500 17h43v2h-43z" fill={l.toit} />
          <rect x="14" y="8.500" width="20" height="7" rx="1.500" fill={l.toit} />
          {[17, 21, 25, 29].map((x) => (
            <rect key={x} x={x} y="9.500" width="2" height="5" rx="0.800" fill="#22302a" />
          ))}
          <path d="M5 15l1.500-6H11v6z" fill="#35506e" />
          <path d="M43 15l-1.500-6H37v6z" fill="#35506e" />
          <rect x="17" y="3.500" width="14" height="2.500" rx="1" fill={l.toit} />
          {[0, 46].map((x) => (
            <rect key={x} x={x} y="20" width="2" height="3.500" rx="0.800" fill="#22302a" />
          ))}
          {roues([8.500, 15.500, 32.500, 39.500], 3.2)}
          {bogies([5.500, 29.500])}
        </>
      )}
      {modele === 'grandeVitesse' && (
        <>
          <path d="M14 8l3-3-3-3M11 2h9" fill="none" stroke="#22302a" strokeWidth="1.1" />
          {/* Le long nez lisse qui plonge. */}
          <path d="M2 8h21c9 0 15 7.500 21 11 2.500 1.500 2.500 5-1 5H2z" fill={l.caisse} stroke="#22302a" strokeWidth="0.7" />
          <path d="M2 18h29c4 0 6 2 8 2l6 1c0 2-1 3-2 3H2z" fill={l.toit} />
          <path d="M28 10c3.500 1 5.500 2.800 8 4.800h-6.500z" fill="#203450" />
          <rect x="4" y="11" width="11" height="4.500" rx="1.800" fill="#203450" />
          <rect x="17" y="11" width="6" height="4.500" rx="1.800" fill="#203450" />
          {roues([8, 15, 35], 3.2)}
          {bogies([5, 29])}
        </>
      )}
      {modele === 'tramtrain' && (
        <>
          <path d="M12 7l4-3-4-3M8 1h8" fill="none" stroke="#22302a" strokeWidth="1.1" />
          <path d="M3 7h27c9 0 15 7 15 13 0 3-2 4-5 4H3z" fill={l.caisse} stroke="#22302a" strokeWidth="0.7" />
          {/* La grande face noire qui enveloppe le nez, et les baies d’un seul tenant. */}
          <path d="M31 7.500c8 .5 13.500 7 13.500 12.500 0 1-.5 2-2 2-6-1-9-7-11.500-14.500z" fill="#141c2b" />
          <path d="M5 10h26l3 7H5z" fill="#2c4766" />
          {[12, 21].map((x) => (
            <rect key={x} x={x} y="10" width="1.500" height="7" fill={l.caisse} />
          ))}
          <rect x="3" y="18.300" width="38" height="2" fill="#b4d957" />
          {roues([11, 35], 3.2)}
          {/* Plancher bas : la jupe couvre le haut des roues. */}
          <path d="M3 21.500h40c-.5 2-2 3.500-4 3.500H3z" fill={l.toit} />
        </>
      )}
      {modele === 'regional' && (
        <>
          <rect x="3" y="3" width="27" height="20" rx="2.500" fill={l.caisse} />
          {/* Le museau courbe et son grand pare-brise. */}
          <path d="M27 3c9 0 17 9 18.500 16 .5 2.500-.5 4-3 4H27z" fill={l.caisse} />
          <path d="M31 5c4 1.500 8 5 10 9h-6z" fill="#141c2b" />
          <rect x="5" y="1.500" width="23" height="2.500" rx="1.200" fill={l.toit} stroke="#22302a" strokeWidth="0.5" />
          <rect x="4" y="6.500" width="25" height="4.500" rx="1.500" fill="#8fb4d6" />
          <rect x="4" y="12.500" width="31" height="2.500" fill={l.toit} />
          <rect x="4" y="16" width="25" height="4" rx="1.500" fill="#8fb4d6" />
          {/* La porte claire, sur les deux étages. */}
          <rect x="21" y="4.500" width="6" height="18" rx="2" fill="#b4d957" />
          <rect x="22.500" y="7" width="3" height="6" rx="1.200" fill="#35506e" />
          <path d="M38 19h7.500c.3 2.500-.5 4-3 4H38z" fill={l.toit} />
          {roues([9, 16, 36], 3.2)}
          {bogies([6, 30])}
        </>
      )}
      {modele === 'marchandises' && (
        <>
          <path d="M17 6l3-2.5-3-2.5M13 1h9M27 5h9" fill="none" stroke="#22302a" strokeWidth="1.1" />
          <path d="M9 6h30l6 10v7H3v-7z" fill={l.caisse} stroke="#22302a" strokeWidth="0.5" />
          <rect x="3" y="18.500" width="42" height="4" fill={l.toit} />
          {[13, 17, 21].map((x) => (
            <rect key={x} x={x} y="9.500" width="2.500" height="7.500" rx="1" fill="#22302a" />
          ))}
          {/* Le grand trait clair en biais. */}
          <path d="M30 6h4l-4 12.500h-4z" fill="#e8ecef" />
          <path d="M5 14.500L9.500 7.500H12v7z" fill="#35506e" />
          <path d="M43 14.500l-4.500-7H36v7z" fill="#35506e" />
          {[0.500, 45.500].map((x) => (
            <rect key={x} x={x} y="19.500" width="2" height="3.500" rx="0.800" fill="#22302a" />
          ))}
          {roues([9, 16, 32, 39], 3.2)}
          {bogies([6, 29])}
        </>
      )}
      {modele === 'autorail' && (
        <>
          <rect x="16" y="3" width="13" height="3.500" rx="1.500" fill="#9aa4ad" />
          {/* Long, aux bouts arrondis ; le phare au bord du toit. */}
          <path d="M9 5.500h30c4 0 6 2.500 6.500 6V23h-43V11.500c.5-3.500 2.500-6 6.500-6z" fill={l.caisse} stroke="#22302a" strokeWidth="0.5" />
          <rect x="2.500" y="10" width="43" height="8" fill={l.toit} />
          {[11, 16.500, 22, 27.500, 33].map((x) => (
            <rect key={x} x={x} y="11" width="3.800" height="5.500" rx="1.500" fill="#35506e" />
          ))}
          {[4, 40].map((x) => (
            <rect key={x} x={x} y="11" width="4" height="5.500" rx="1" fill="#35506e" />
          ))}
          <circle cx="43" cy="7" r="1.500" fill="#fff3b0" stroke="#22302a" strokeWidth="0.5" />
          {[0.300, 45.700].map((x) => (
            <rect key={x} x={x} y="19.500" width="2" height="3.500" rx="0.800" fill="#22302a" />
          ))}
          {roues([9, 16, 32, 39], 3.2)}
          {bogies([6, 29])}
        </>
      )}
    </svg>
  )
}
