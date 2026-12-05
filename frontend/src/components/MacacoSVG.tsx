/**
 * Macaquinho em SVG (desenho original, feito à mão neste projeto).
 * Cada parte do corpo é um grupo próprio, para as poses girarem braços/pernas e as animações
 * de CSS (classes mc-*) balançarem o corpo, as pernas e o rabo usando só transform/opacity.
 *
 * Poses:
 *  - parado: respira, braços para baixo, sorriso;
 *  - andando: passos (pernas e braços alternando), corpo balança, rabo abana;
 *  - apontando: braço direito esticado para o alvo, língua de concentração;
 *  - comemorando: pula com os braços para cima, olhos fechados de alegria e uma banana;
 *  - bravo: sobrancelhas franzidas, bochecha vermelha, treme (foi barrado pela API);
 *  - caido: sentado no chão, olhos em X, estrelinhas e fumaça (um erro 500 de verdade).
 */
export type Pose = 'parado' | 'andando' | 'apontando' | 'comemorando' | 'bravo' | 'caido'

const MARROM = '#8b5a2b'
const MARROM_ESC = '#5e3b1a'
const BEGE = '#f0cfa8'
const BEGE_ESC = '#d9ad80'

// Rotação dos braços por pose (em graus; o braço desenhado aponta para baixo).
const bracos: Record<Pose, [number, number]> = {
  parado: [8, -8],
  andando: [0, 0],
  apontando: [20, -112],
  comemorando: [150, -150],
  bravo: [-35, 35],
  caido: [60, -60],
}

export function MacacoSVG({
  pose,
  agitado,
  className = '',
}: {
  pose?: Pose
  /** Atalho antigo: agitado = comemorando, quieto = parado. */
  agitado?: boolean
  className?: string
}) {
  const p: Pose = pose ?? (agitado ? 'comemorando' : 'parado')
  const [be, bd] = bracos[p]
  const caido = p === 'caido'
  return (
    <svg viewBox="0 0 120 130" className={`macaco pose-${p} ${className}`} overflow="visible">
      {/* sombra no chão (encolhe quando ele pula) */}
      <ellipse className="mc-sombra" cx="60" cy="124" rx="28" ry="4.5" fill="#000" opacity="0.55" />

      <g className="mc-tudo" style={{ transform: caido ? 'translateY(10px)' : undefined }}>
        {/* rabo em espiral */}
        <g className="mc-rabo" style={{ transformOrigin: '76px 100px' }}>
          <path d="M76 100 C 100 106, 112 88, 104 74 C 98 64, 86 70, 92 78" stroke={MARROM} strokeWidth="5" fill="none" strokeLinecap="round" />
        </g>

        {/* pernas (giram no quadril) */}
        <g className="mc-perna-e" style={{ transformOrigin: '50px 100px', transform: caido ? 'rotate(70deg)' : undefined }}>
          <path d="M50 100 L47 116" stroke={MARROM} strokeWidth="8" strokeLinecap="round" />
          <ellipse cx="45" cy="119" rx="7" ry="3.5" fill={BEGE_ESC} />
        </g>
        <g className="mc-perna-d" style={{ transformOrigin: '70px 100px', transform: caido ? 'rotate(-70deg)' : undefined }}>
          <path d="M70 100 L73 116" stroke={MARROM} strokeWidth="8" strokeLinecap="round" />
          <ellipse cx="75" cy="119" rx="7" ry="3.5" fill={BEGE_ESC} />
        </g>

        {/* corpo */}
        <g className="mc-corpo">
          <ellipse cx="60" cy="88" rx="21" ry="19" fill={MARROM} />
          <ellipse cx="60" cy="91" rx="13" ry="12.5" fill={BEGE} />
          <path d="M54 86 q6 3 12 0" stroke={BEGE_ESC} strokeWidth="1.5" fill="none" />
        </g>

        {/* braço esquerdo (gira no ombro; o grupo interno faz o balanço do passo) */}
        <g style={{ transformOrigin: '43px 80px', transform: `rotate(${be}deg)`, transition: 'transform .15s ease-out' }}>
          <g className="mc-braco-e" style={{ transformOrigin: '43px 80px' }}>
            <path d="M43 80 L38 102" stroke={MARROM} strokeWidth="7" strokeLinecap="round" />
            <circle cx="37.5" cy="104" r="4.5" fill={BEGE_ESC} />
            {p === 'comemorando' && (
              <path d="M33 106 q-2 10 8 12 q-6 -5 -3 -12 z" fill="#ffe14d" stroke="#b39500" strokeWidth="1" />
            )}
          </g>
        </g>
        {/* braço direito: é o que aponta para o alvo */}
        <g style={{ transformOrigin: '77px 80px', transform: `rotate(${bd}deg)`, transition: 'transform .15s ease-out' }}>
          <g className="mc-braco-d" style={{ transformOrigin: '77px 80px' }}>
            <path d="M77 80 L82 102" stroke={MARROM} strokeWidth="7" strokeLinecap="round" />
            <circle cx="82.5" cy="104" r="4.5" fill={BEGE_ESC} />
            {p === 'apontando' && <path d="M82.5 107 L83 113" stroke={BEGE_ESC} strokeWidth="3" strokeLinecap="round" />}
          </g>
        </g>

        {/* cabeça */}
        <g className="mc-cabeca" style={{ transformOrigin: '60px 64px' }}>
          <circle cx="33" cy="42" r="10" fill={MARROM} />
          <circle cx="33" cy="42" r="5.5" fill={BEGE} />
          <circle cx="87" cy="42" r="10" fill={MARROM} />
          <circle cx="87" cy="42" r="5.5" fill={BEGE} />
          <circle cx="60" cy="42" r="25" fill={MARROM} />
          {/* topete */}
          <path d="M54 18 q4 -8 7 0 q3 -7 6 1" stroke={MARROM_ESC} strokeWidth="3" fill="none" strokeLinecap="round" />
          {/* máscara do rosto em forma de coração */}
          <path d="M60 34 C 52 24, 36 30, 40 44 C 42 56, 50 64, 60 64 C 70 64, 78 56, 80 44 C 84 30, 68 24, 60 34 Z" fill={BEGE} />
          {p === 'bravo' && (
            <>
              <ellipse cx="44" cy="52" rx="5" ry="3" fill="#ff3d3d" opacity="0.55" />
              <ellipse cx="76" cy="52" rx="5" ry="3" fill="#ff3d3d" opacity="0.55" />
            </>
          )}
          {p !== 'bravo' && p !== 'caido' && (
            <>
              <ellipse cx="44" cy="52" rx="4" ry="2.4" fill="#ff8fa3" opacity="0.45" />
              <ellipse cx="76" cy="52" rx="4" ry="2.4" fill="#ff8fa3" opacity="0.45" />
            </>
          )}
          <Olhos pose={p} />
          {/* nariz */}
          <ellipse cx="57.5" cy="50" rx="1.3" ry="1" fill={MARROM_ESC} />
          <ellipse cx="62.5" cy="50" rx="1.3" ry="1" fill={MARROM_ESC} />
          <Boca pose={p} />
        </g>

        {/* extras por pose */}
        {p === 'comemorando' && (
          <g className="mc-brilho">
            <path d="M18 20 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#ffe14d" />
            <path d="M100 14 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" fill="#39ff14" />
          </g>
        )}
        {p === 'bravo' && (
          <g className="mc-vapor">
            <path d="M88 18 l5 -5 m-1 7 l6 -2 m-9 -2 l1 -7" stroke="#ff3d3d" strokeWidth="3" strokeLinecap="round" />
          </g>
        )}
        {caido && (
          <>
            <g className="mc-estrelas" style={{ transformOrigin: '60px 14px' }}>
              <text x="36" y="18" fontSize="10">⭐</text>
              <text x="72" y="12" fontSize="9">✦</text>
              <text x="56" y="6" fontSize="8" fill="#ffe14d">✦</text>
            </g>
            <circle className="mc-fumaca f1" cx="44" cy="14" r="7" fill="#888" />
            <circle className="mc-fumaca f2" cx="64" cy="10" r="9" fill="#777" />
            <circle className="mc-fumaca f3" cx="80" cy="16" r="6" fill="#999" />
          </>
        )}
      </g>
    </svg>
  )
}

function Olhos({ pose }: { pose: Pose }) {
  if (pose === 'comemorando')
    return (
      <g stroke="#000" strokeWidth="2.5" fill="none" strokeLinecap="round">
        <path d="M45 42 q5 -6 10 0" />
        <path d="M65 42 q5 -6 10 0" />
      </g>
    )
  if (pose === 'caido')
    return (
      <g stroke="#000" strokeWidth="2.5" strokeLinecap="round">
        <path d="M46 38 l8 7 M54 38 l-8 7" />
        <path d="M66 38 l8 7 M74 38 l-8 7" />
      </g>
    )
  // olhar: para frente, ou de lado (mirando o alvo) quando aponta
  const dx = pose === 'apontando' ? 2 : 0
  return (
    <g className="mc-olhos" style={{ transformOrigin: '60px 42px' }}>
      <ellipse cx="50" cy="42" rx="5" ry="5.5" fill="#fff" />
      <ellipse cx="70" cy="42" rx="5" ry="5.5" fill="#fff" />
      <circle cx={50 + dx} cy="43" r="2.8" fill="#000" />
      <circle cx={70 + dx} cy="43" r="2.8" fill="#000" />
      <circle cx={51 + dx} cy="41.8" r="0.9" fill="#fff" />
      <circle cx={71 + dx} cy="41.8" r="0.9" fill="#fff" />
      {pose === 'bravo' && (
        <g stroke="#3a1a05" strokeWidth="3" strokeLinecap="round">
          <path d="M43 33 L56 37" />
          <path d="M77 33 L64 37" />
        </g>
      )}
    </g>
  )
}

function Boca({ pose }: { pose: Pose }) {
  switch (pose) {
    case 'comemorando':
      return (
        <g>
          <path d="M51 55 Q60 66 69 55 Z" fill="#5a1010" />
          <path d="M55 60 q5 4 10 0" fill="#ff7a8a" />
        </g>
      )
    case 'bravo':
      return (
        <g>
          <path d="M51 60 Q60 53 69 60 Z" fill="#3a0c0c" />
          <path d="M53 58.5 h14" stroke="#fff" strokeWidth="1.6" />
        </g>
      )
    case 'caido':
      return <path d="M51 58 q3 -3 6 0 t6 0 t6 0" stroke="#000" strokeWidth="2" fill="none" />
    case 'apontando':
      return (
        <g>
          <path d="M53 56 Q60 60 67 56" stroke="#000" strokeWidth="2" fill="none" />
          <ellipse cx="65" cy="59" rx="2.6" ry="2.2" fill="#ff6f86" />
        </g>
      )
    default:
      return <path d="M52 56 Q60 62 68 56" stroke="#000" strokeWidth="2" fill="none" strokeLinecap="round" />
  }
}
