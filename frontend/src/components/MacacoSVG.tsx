/** Macaquinho em SVG (desenho original). Agitado: braços para cima, olhos em X e banana. */
export function MacacoSVG({ agitado, className = '' }: { agitado: boolean; className?: string }) {
  const marrom = '#8b5a2b'
  const bege = '#e8c39e'
  return (
    <svg viewBox="0 0 120 120" className={`${className} ${agitado ? 'macaco-caos' : 'macaco-quieto'}`}>
      <ellipse cx="60" cy="112" rx="30" ry="5" fill="#000" opacity="0.6" />
      <path d="M85 95 C 110 95, 112 70, 98 66" stroke={marrom} strokeWidth="5" fill="none" strokeLinecap="round" />
      <ellipse cx="60" cy="88" rx="22" ry="20" fill={marrom} />
      <ellipse cx="60" cy="92" rx="13" ry="12" fill={bege} />
      <path d={agitado ? 'M40 82 L22 58' : 'M40 84 L30 100'} stroke={marrom} strokeWidth="7" strokeLinecap="round" />
      <path d={agitado ? 'M80 82 L98 58' : 'M80 84 L90 100'} stroke={marrom} strokeWidth="7" strokeLinecap="round" />
      {agitado && <text x="92" y="52" fontSize="14">🍌</text>}
      <circle cx="30" cy="42" r="10" fill={marrom} />
      <circle cx="30" cy="42" r="5" fill={bege} />
      <circle cx="90" cy="42" r="10" fill={marrom} />
      <circle cx="90" cy="42" r="5" fill={bege} />
      <circle cx="60" cy="44" r="26" fill={marrom} />
      <ellipse cx="60" cy="50" rx="18" ry="16" fill={bege} />
      {agitado ? (
        <>
          <path d="M46 38 l8 6 M54 38 l-8 6" stroke="#000" strokeWidth="2.5" />
          <path d="M66 38 l8 6 M74 38 l-8 6" stroke="#000" strokeWidth="2.5" />
        </>
      ) : (
        <>
          <circle cx="51" cy="42" r="3.5" fill="#000" />
          <circle cx="69" cy="42" r="3.5" fill="#000" />
        </>
      )}
      {agitado ? <ellipse cx="60" cy="58" rx="7" ry="5" fill="#3a0c0c" /> : <path d="M53 57 Q60 62 67 57" stroke="#000" strokeWidth="2" fill="none" />}
    </svg>
  )
}
