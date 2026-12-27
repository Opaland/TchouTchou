import { locomotive, type ModeleLoco } from '../domaine/locomotives'

/** La locomotive vue de côté, dans ses couleurs : on choisit sans lire. */
export function DessinLoco({ modele, visage = false }: { modele: ModeleLoco; visage?: boolean }) {
  const l = locomotive(modele)
  const roues = (xs: number[]) => xs.map((x) => <circle key={x} cx={x} cy="25" r="4" fill="#22302a" />)
  return (
    <svg className="dessin-loco" viewBox="0 0 48 30" aria-hidden="true">
      {modele === 'electrique' && (
        <>
          <rect x="6" y="11" width="38" height="12" rx="2" fill={l.caisse} />
          <rect x="6" y="3" width="16" height="10" rx="2" fill={l.caisse} />
          <rect x="4" y="1" width="20" height="3" rx="1" fill={l.toit} stroke="#22302a" strokeWidth="0.6" />
          <rect x="9" y="6" width="10" height="5" fill="#bfe3f2" />
          <rect x="28" y="9.5" width="11" height="2" rx="1" fill="#ffffff" stroke="#22302a" strokeWidth="0.5" />
          <rect x="30" y="6.5" width="7" height="3.5" rx="1" fill="#f4dc3a" stroke="#22302a" strokeWidth="0.5" />
          {/* Les aimants qui accrochent les wagons. */}
          {[3, 44].map((x) => (
            <rect key={x} x={x} y="17" width="3" height="4" rx="1" fill="#ffffff" stroke="#22302a" strokeWidth="0.5" />
          ))}
          {visage ? (
            // La mascotte : la même locomotive, avec des yeux et un sourire à l'avant.
            <>
              <circle cx="32" cy="15.5" r="2.4" fill="#ffffff" stroke="#22302a" strokeWidth="0.5" />
              <circle cx="39" cy="15.5" r="2.4" fill="#ffffff" stroke="#22302a" strokeWidth="0.5" />
              <circle cx="32.7" cy="15.8" r="1" fill="#22302a" />
              <circle cx="39.7" cy="15.8" r="1" fill="#22302a" />
              <path d="M32.5 19.5q3 2.4 6 0" fill="none" stroke="#22302a" strokeWidth="0.8" strokeLinecap="round" />
            </>
          ) : (
            <circle cx="43" cy="17" r="2" fill="#fff3b0" stroke="#22302a" strokeWidth="0.5" />
          )}
          {roues([14, 36])}
        </>
      )}
      {modele === 'vapeur' && (
        <>
          <rect x="18" y="11" width="25" height="12" rx="3" fill={l.caisse} />
          {/* La face noire de la boîte à fumée, et l’écran pare-fumée. */}
          <rect x="39" y="10.5" width="5" height="13" rx="2" fill={l.toit} />
          <path d="M34 9h6l3 4v8h-9z" fill={l.toit} />
          <rect x="5" y="4" width="15" height="19" rx="1" fill={l.caisse} />
          <rect x="3" y="2" width="19" height="3" rx="1" fill={l.toit} />
          <rect x="8" y="8" width="8" height="6" fill="#bfe3f2" />
          <path d="M33.5 11V5h-2l1-2h7l1 2h-2v6z" fill="#22302a" />
          <path d="M23 11a3.5 3.5 0 0 1 7 0z" fill="#f2b632" />
          <rect x="42" y="20" width="4.5" height="3.5" fill="#a8244c" />
          {roues([11, 23, 35])}
          {/* La bielle qui relie les roues. */}
          <rect x="10" y="24.2" width="26" height="1.6" rx="0.8" fill="#a8244c" />
        </>
      )}
      {modele === 'diesel' && (
        <>
          <path d="M18 9h24l3 4v10H18z" fill={l.caisse} />
          <rect x="4" y="4" width="16" height="19" rx="1" fill={l.caisse} />
          <path d="M3 5l2-3h14l2 3z" fill={l.toit} />
          <rect x="7" y="8" width="9" height="6" fill="#bfe3f2" />
          {[23, 27, 31].map((x) => (
            <rect key={x} x={x} y="11" width="2" height="5" fill="#22302a" />
          ))}
          <rect x="37" y="4" width="4" height="5" fill="#22302a" />
          <rect x="18" y="17" width="27" height="2.5" fill={l.toit} />
          <rect x="3" y="20" width="43" height="3" fill={l.toit} />
          <rect x="45.5" y="19.5" width="2" height="3.5" rx="0.8" fill="#22302a" />
          {roues([8, 16, 31, 39])}
        </>
      )}
      {modele === 'grandeVitesse' && (
        <>
          <path d="M15 8l3-3-3-3M12 2h9" fill="none" stroke="#22302a" strokeWidth="1.1" />
          <path d="M2 8h22c8 1 18 8 22 12l-1 3H2z" fill={l.caisse} stroke="#22302a" strokeWidth="0.8" />
          <path d="M2 17h30l14 3-1 3H2z" fill={l.toit} />
          <path d="M29 10.5c3 .8 5.5 2.3 8 4.5h-7z" fill="#35506e" />
          {[6, 12, 18].map((x) => (
            <rect key={x} x={x} y="11" width="4" height="3.5" rx="1" fill="#35506e" />
          ))}
          {roues([8, 16, 36])}
        </>
      )}
      {modele === 'tramtrain' && (
        <>
          <path d="M12 9l4-4-4-4M8 1h8" fill="none" stroke="#22302a" strokeWidth="1.1" />
          <path d="M3 8h29c8 0 13 7 13 12l-2 3H3z" fill={l.caisse} stroke="#22302a" strokeWidth="0.8" />
          {/* La face noire qui descend bas, et les grandes baies d’un seul tenant. */}
          <path d="M33 8.8c6.5 0 11 5.200 11.400 10.200H37z" fill="#22302a" />
          <rect x="5" y="10.5" width="28" height="6.5" rx="1" fill="#35506e" />
          <rect x="17" y="10.5" width="1.5" height="6.5" fill={l.caisse} />
          <rect x="3.5" y="18.5" width="40" height="1.800" fill="#b4d957" />
          {roues([11, 35])}
          {/* Plancher bas : la jupe couvre le haut des roues. */}
          <rect x="4" y="21" width="39" height="3.5" fill={l.toit} />
        </>
      )}
      {modele === 'regional' && (
        <>
          <path d="M29 11h9c4 1 7 6 8 9l-1 3H29z" fill={l.caisse} />
          <rect x="3" y="2.5" width="29" height="20.5" rx="2" fill={l.caisse} />
          <rect x="5" y="1" width="24" height="2.5" rx="1" fill={l.toit} stroke="#22302a" strokeWidth="0.5" />
          <rect x="3" y="11.5" width="29" height="2" fill={l.toit} />
          <rect x="5" y="5.5" width="25" height="4.5" rx="1" fill="#35506e" />
          <rect x="5" y="15" width="25" height="4.5" rx="1" fill="#35506e" />
          {/* La porte claire, sur les deux étages. */}
          <rect x="25" y="5" width="6" height="18" rx="1" fill="#b4d957" />
          <rect x="26.5" y="7" width="3" height="6" fill="#35506e" />
          <path d="M37 12.5c3 .5 5.5 3 6.5 6H37z" fill="#35506e" />
          <rect x="42" y="20" width="4" height="3" fill={l.toit} />
          {roues([9, 18, 36])}
        </>
      )}
      {modele === 'marchandises' && (
        <>
          <path d="M17 6l3-2.5-3-2.5M13 1h9M27 5h9" fill="none" stroke="#22302a" strokeWidth="1.1" />
          <path d="M9 6h30l6 9v8H3v-8z" fill={l.caisse} stroke="#22302a" strokeWidth="0.5" />
          <rect x="3" y="18" width="42" height="4" fill={l.toit} />
          {[15, 19.5, 24, 28.5].map((x) => (
            <rect key={x} x={x} y="9.5" width="3" height="7" fill="#22302a" />
          ))}
          <path d="M5 14l4-6h4v6z" fill="#bfe3f2" />
          <path d="M43 14l-4-6h-4v6z" fill="#bfe3f2" />
          {[1, 45].map((x) => (
            <rect key={x} x={x} y="19" width="2" height="3.5" rx="0.8" fill="#22302a" />
          ))}
          {roues([9, 18, 30, 39])}
        </>
      )}
      {modele === 'autorail' && (
        <>
          <rect x="17" y="3" width="10" height="3.5" rx="1" fill="#9aa4ad" />
          <path d="M11 5.5h26c5 0 8 3 9 8l1 6-2 3.5H3L1 19.5l1-6c1-5 4-8 9-8z" fill={l.caisse} stroke="#22302a" strokeWidth="0.5" />
          {/* La ceinture claire des fenêtres. */}
          <path d="M5 9h38l2.5 8h-43z" fill={l.toit} />
          {[10, 16, 22, 28, 34].map((x) => (
            <rect key={x} x={x} y="10.5" width="4.5" height="5" rx="0.8" fill="#35506e" />
          ))}
          <path d="M40 10.5h2.5l1.5 5h-4z" fill="#35506e" />
          <path d="M8 10.5H5.5l-1.5 5h4z" fill="#35506e" />
          {[0, 46].map((x) => (
            <rect key={x} x={x} y="18.5" width="2" height="3.5" rx="0.8" fill="#22302a" />
          ))}
          {roues([12, 36])}
        </>
      )}
    </svg>
  )
}
