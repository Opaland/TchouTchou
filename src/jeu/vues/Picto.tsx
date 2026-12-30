/** Les dessins des commandes : un enfant qui ne lit pas conduit avec eux. */
import type { SensVoie } from '../domaine/places'

const DESSINS = {
  arret: <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />,
  doucement: <path d="M8 5 17 12 8 19Z" fill="currentColor" />,
  vite: <path d="M3 5 11 12 3 19ZM12 5 20 12 12 19Z" fill="currentColor" />,
  sens: <path d="M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12h-4" />,
  klaxon: <path d="M3 10v4h4l9 5V5l-9 5ZM19 9c1.5 2 1.5 4 0 6" />,
  vue: <path d="M3 7h4l2-2h6l2 2h4v12H3ZM12 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />,
  son: <path d="M3 10v4h4l5 4V6l-5 4ZM15 9c1.5 2 1.5 4 0 6M18 6.5c3 3.5 3 7.5 0 11" />,
  muet: <path d="M3 10v4h4l5 4V6l-5 4ZM15 9l6 6M21 9l-6 6" />,
  encore: <path d="M5 12a7 7 0 1 0 2.5-5.4M7 2v5h5" />,
  brouillard: <path d="M4 7h12M8 11.5h12M3 16h9M15 16h5M7 20.5h10" />,
  interdit: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM5.7 5.7l12.6 12.6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  train: <path d="M4 16V8h6V4h7v4h3v8ZM8 19a1.5 1.5 0 1 0 0-3M16 19a1.5 1.5 0 1 0 0-3" />,
} as const

export function Picto({ nom }: { nom: keyof typeof DESSINS }) {
  return (
    <svg className="jeu-picto" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      {DESSINS[nom]}
    </svg>
  )
}

/** La voie ouverte d'un aiguillage, dessinée : la branche allumée continue tout droit ou part de côté. */
export function Branche({ sens }: { sens: SensVoie }) {
  const fin = sens === 'droit' ? 'M12 21V3' : sens === 'gauche' ? 'M12 21v-6L5 6' : 'M12 21v-6l7-9'
  return (
    <svg className="jeu-picto" viewBox="0 0 24 24" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21V3M12 15 5 6M12 15l7-9" stroke="#b9a988" strokeWidth="2" />
      <path d={fin} stroke="#1f5f4a" strokeWidth="4.5" />
    </svg>
  )
}
