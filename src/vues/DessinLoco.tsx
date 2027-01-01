import { locomotive, type ModeleLoco } from '../domaine/locomotives'
import { useRobe } from './robe'

/** La locomotive vue de côté, dans ses couleurs : on choisit sans lire. */
/** `couleur` : celle d'un profil précis ; sans elle, celle du profil qui joue, sinon celle du modèle. */
export function DessinLoco({ modele, visage = false, couleur }: { modele: ModeleLoco; visage?: boolean; couleur?: string }) {
  const robe = useRobe()
  const fiche = locomotive(modele)
  const peinte = couleur ?? robe
  const l = peinte ? { ...fiche, caisse: peinte, wagons: fiche.wagons } : fiche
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
          {/* Un museau avancé à chaque bout, sous un pare-brise en retrait. */}
          <path d="M12 4h24l-2.500 10 9 1.500 2 3V23h-41v-4.500l2-3 9-1.500z" fill={l.caisse} stroke="#22302a" strokeWidth="0.5" />
          <rect x="12" y="3" width="24" height="3" rx="1" fill={l.toit} />
          <path d="M12.200 7h2l-1.700 6.500z" fill="#1d2f45" />
          <path d="M35.800 7h-2l1.700 6.500z" fill="#1d2f45" />
          <path d="M17.500 10h13l2 7h-17z" fill="#26313f" />
          {/* L’éclair blanc, d’un seul trait brisé. */}
          <path d="M3.500 17.500h9l5-6h-3l4-5" fill="none" stroke="#f4f6f8" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M44.500 17.500h-9l-5-6h3l-4-5" fill="none" stroke="#f4f6f8" strokeWidth="2.2" strokeLinejoin="round" />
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
          {/* Le long nez en coin, orange à filets blancs, sous un toit sombre. */}
          <path d="M2 8h22l20 11c3 1.500 2.500 5-.5 5H2z" fill={l.caisse} stroke="#22302a" strokeWidth="0.7" />
          <path d="M2 8h22l4.500 2.500H2z" fill="#4a515c" />
          <path d="M28 10.500l9 5h-7z" fill="#203450" />
          <rect x="4" y="12" width="10" height="4.500" rx="1.200" fill="#203450" />
          <rect x="16" y="12" width="8" height="4.500" rx="1.200" fill="#203450" />
          <rect x="2" y="18" width="42" height="1.600" fill={l.toit} />
          <path d="M2 21.500h43c0 1.500-1 2.500-2 2.500H2z" fill="#4a515c" />
          {roues([8, 15, 35], 3.2)}
          {bogies([5, 29])}
        </>
      )}
      {modele === 'tramtrain' && (
        <>
          <path d="M12 7l4-3-4-3M8 1h8" fill="none" stroke="#22302a" strokeWidth="1.1" />
          <path d="M3 7h27c9 0 15 7 15 13 0 3-2 4-5 4H3z" fill={l.caisse} stroke="#22302a" strokeWidth="0.7" />
          {/* La face noire qui enveloppe le nez, et les longues baies. */}
          <path d="M31 7.500c8 .5 13.500 7 13.500 12 0 1-.5 1.500-2 1.500-6-1-9-6-11.500-13.500z" fill="#141c2b" />
          <path d="M3 10h28l3.500 8H3z" fill="#1c2f4a" />
          {[12, 21].map((x) => (
            <rect key={x} x={x} y="10" width="1.500" height="8" fill="#141c2b" />
          ))}
          <rect x="3" y="7.800" width="27" height="1.600" fill="#f4f6f8" />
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
          <path d="M6 6h36l2 2.500V23H4V8.500z" fill={l.caisse} stroke="#22302a" strokeWidth="0.5" />
          {/* La moitié arrière grise à nervures, le biais blanc, la cabine verte devant. */}
          <path d="M4 8.500L6 6h18l-6 13H4z" fill={l.toit} />
          <path d="M24 6h7l-6 13h-7z" fill="#f4f6f8" />
          {[11, 14, 17].map((x) => (
            <rect key={x} x={x} y="9.500" width="1.200" height="7" fill="#cfd5da" />
          ))}
          <rect x="30" y="10" width="4" height="6" rx="0.800" fill="#22302a" />
          <rect x="37" y="8" width="6" height="7" rx="1" fill="#24405c" />
          <rect x="5" y="8" width="3.500" height="5" rx="1" fill="#24405c" />
          <rect x="4" y="19" width="40" height="3.500" fill="#4a515c" />
          {[1.500, 44.500].map((x) => (
            <rect key={x} x={x} y="19.500" width="2" height="3.500" rx="0.800" fill="#22302a" />
          ))}
          {roues([9, 16, 32, 39], 3.2)}
          {bogies([6, 29])}
        </>
      )}
      {modele === 'autorail' && (
        <>
          <rect x="17" y="3" width="13" height="3.500" rx="1.500" fill="#4a515c" />
          {/* Long, aux nez fuyants ; une arche bleue autour de chaque pare-brise. */}
          <path d="M12 5.500h24c6 1 10 7 10 13V23H2v-4.500c0-6 4-12 10-13z" fill={l.caisse} stroke="#22302a" strokeWidth="0.6" />
          <path d="M12 5.500C6 6.500 2 12.500 2 18.500V21h8v-3H7c.5-5 3-9 8-12.500z" fill={l.toit} />
          <path d="M36 5.500c6 1 10 7 10 13V21h-8v-3h3c-.5-5-3-9-8-12.500z" fill={l.toit} />
          <rect x="11" y="9.500" width="26" height="6.500" rx="1.500" fill="#1c2f4a" />
          {[16, 29].map((x) => (
            <rect key={x} x={x} y="9.500" width="4" height="11.500" rx="1" fill="#4a515c" />
          ))}
          <path d="M3 17.500h5v2H3zM40 17.500h5v2h-5z" fill="#22302a" />
          {roues([9, 16, 32, 39], 3.2)}
          {bogies([6, 29])}
        </>
      )}
    </svg>
  )
}
