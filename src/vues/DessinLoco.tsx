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
          <rect x="30" y="8" width="7" height="3" rx="1" fill="#f4dc3a" stroke="#22302a" strokeWidth="0.5" />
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
          <rect x="18" y="11" width="25" height="12" rx="6" fill={l.caisse} />
          <rect x="5" y="4" width="15" height="19" rx="1" fill={l.caisse} />
          <rect x="3" y="2" width="19" height="3" rx="1" fill={l.toit} />
          <rect x="8" y="8" width="8" height="6" fill="#bfe3f2" />
          <path d="M34 11V4h-2l1-2h6l1 2h-2v7z" fill="#22302a" />
          <circle cx="26" cy="10" r="3" fill="#f2b632" />
          <path d="M43 23l4 2h-4z" fill={l.toit} />
          {roues([11, 24, 36])}
        </>
      )}
      {modele === 'diesel' && (
        <>
          <rect x="18" y="9" width="27" height="14" rx="1" fill={l.caisse} />
          <rect x="4" y="4" width="16" height="19" rx="1" fill={l.caisse} />
          <rect x="3" y="2" width="18" height="3" rx="1" fill={l.toit} />
          <rect x="7" y="8" width="9" height="6" fill="#bfe3f2" />
          <rect x="18" y="14" width="27" height="3" fill={l.toit} />
          <rect x="32" y="6" width="5" height="3" fill="#22302a" />
          <rect x="3" y="20" width="43" height="3" fill={l.toit} />
          {roues([10, 24, 38])}
        </>
      )}
      {modele === 'grandeVitesse' && (
        <>
          <path d="M3 8h26c9 0 16 6 17 15H3z" fill={l.caisse} stroke="#22302a" strokeWidth="0.8" />
          <path d="M3 16h41l1.5 4H3z" fill={l.toit} />
          <path d="M31 10c4 1 7 3 9 5h-9z" fill="#35506e" />
          <rect x="7" y="10" width="18" height="4" rx="1" fill="#35506e" />
          {roues([12, 34])}
        </>
      )}
    </svg>
  )
}
