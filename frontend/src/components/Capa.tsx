// Capas de jogo ORIGINAIS geradas em código (SVG), a partir de um hash do nome do produto.
// Nada aqui vem de jogos reais: cenas geométricas, sprite pixel art espelhado e paletas retrô.

type Midia = 'cartucho' | 'fita' | 'cd' | 'disco' | 'outro'

const paletas = [
  ['#ff2bd6', '#2b1055', '#39ff14', '#ffe600'],
  ['#00e5ff', '#1a0033', '#ff6b00', '#ffffff'],
  ['#ffb000', '#3a0c0c', '#ff2b4a', '#fff4c2'],
  ['#7cff4f', '#05220f', '#00b3ff', '#f0ff70'],
  ['#ff5ea8', '#0d1b4a', '#58f2ff', '#ffd166'],
  ['#b388ff', '#120024', '#ff8a00', '#e6ffef'],
  ['#ff3d3d', '#111111', '#ffd600', '#ffffff'],
  ['#2bffc6', '#1b0f3b', '#ff4fd8', '#fffb96'],
]

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function tipoMidia(nome: string): Midia {
  const n = nome.toLowerCase()
  if (n.startsWith('cartucho')) return 'cartucho'
  if (n.startsWith('fita')) return 'fita'
  if (n.startsWith('cd')) return 'cd'
  if (n.startsWith('disco') || n.startsWith('dvd')) return 'disco'
  return 'outro'
}

/** "Fita - Turbo Lagarto: Corrida na Lua Neon" -> ["TURBO LAGARTO", "Corrida na Lua Neon"] */
function titulos(nome: string) {
  const semMidia = nome.includes(' - ') ? nome.split(' - ').slice(1).join(' - ') : nome
  const [principal, ...resto] = semMidia.split(':')
  return [principal.trim().toUpperCase(), resto.join(':').trim()]
}

function quebrar(txt: string, max: number) {
  const linhas: string[] = []
  let atual = ''
  for (const p of txt.split(' ')) {
    if ((atual + ' ' + p).trim().length > max && atual) {
      linhas.push(atual)
      atual = p
    } else atual = (atual + ' ' + p).trim()
  }
  if (atual) linhas.push(atual)
  return linhas.slice(0, 3)
}

export function dadosCapa(nome: string) {
  const h = hash(nome)
  const r = rng(h)
  const pal = paletas[h % paletas.length]
  return { h, r, pal, cena: Math.floor(r() * 4), bits: r() > 0.5 ? '16-BIT' : '8-BIT' }
}

/** Arte de frente (120x160), usada na caixa 3D e nas miniaturas. */
export function CapaSVG({ nome, className = '' }: { nome: string; className?: string }) {
  const { h, r, pal, cena, bits } = dadosCapa(nome)
  const [cor, fundo, acento, claro] = pal
  const id = `c${h}`
  const [titulo, sub] = titulos(nome)
  const linhas = quebrar(titulo, 11)

  // Sprite 7x7 espelhado (simetria horizontal), estilo pixel art genérico.
  const sprite: [number, number][] = []
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < 4; x++)
      if (r() > 0.48) {
        sprite.push([x, y])
        if (x < 3) sprite.push([6 - x, y])
      }

  const estrelas = Array.from({ length: 22 }, () => [r() * 120, r() * 110, r() * 1.4 + 0.3])

  return (
    <svg viewBox="0 0 120 160" className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={fundo} />
          <stop offset="1" stopColor={cor} stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={claro} />
          <stop offset="1" stopColor={acento} />
        </linearGradient>
      </defs>
      <rect width="120" height="160" fill={`url(#${id}g)`} />

      {/* Cenas geométricas */}
      {cena === 0 && (
        <g>
          <circle cx="60" cy="98" r="30" fill={`url(#${id}s)`} />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x="28" y={92 + i * 6} width="64" height={1.5 + i * 0.6} fill={fundo} />
          ))}
          <rect y="112" width="120" height="48" fill={fundo} />
          {Array.from({ length: 9 }, (_, i) => (
            <line key={i} x1={60} y1={112} x2={-60 + i * 30} y2={160} stroke={cor} strokeWidth="0.8" />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <line key={`h${i}`} x1="0" x2="120" y1={115 + i * i * 4 + i * 3} y2={115 + i * i * 4 + i * 3} stroke={cor} strokeWidth="0.8" />
          ))}
        </g>
      )}
      {cena === 1 && (
        <g>
          {estrelas.map(([x, y, s], i) => (
            <rect key={i} x={x} y={y} width={s} height={s} fill={claro} />
          ))}
          <circle cx={30 + r() * 60} cy="70" r="16" fill={acento} />
          <ellipse cx="60" cy="74" rx="34" ry="4" fill="none" stroke={claro} strokeWidth="1.5" transform="rotate(-12 60 74)" />
          <polygon points="0,160 0,130 25,118 50,128 80,112 120,126 120,160" fill={fundo} />
        </g>
      )}
      {cena === 2 && (
        <g>
          <polygon points="0,160 0,120 30,78 52,110 75,70 120,122 120,160" fill={fundo} opacity="0.9" />
          <polygon points="30,78 38,90 24,88" fill={claro} />
          <polygon points="75,70 84,84 68,82" fill={claro} />
          <polygon points="0,160 0,138 40,124 70,140 120,128 120,160" fill={acento} opacity="0.7" />
          <circle cx="96" cy="44" r="9" fill={claro} />
        </g>
      )}
      {cena === 3 && (
        <g>
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={-40 + i * 16} y="40" width="8" height="160" fill={acento} opacity="0.35" transform="skewX(-30)" />
          ))}
          <rect x="18" y="96" width="84" height="40" fill={fundo} opacity="0.7" />
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={`b${i}`} x={22 + i * 14} y={110 - ((h >> i) & 7) * 2} width="10" height={26 + ((h >> i) & 7) * 2} fill={cor} />
          ))}
        </g>
      )}

      {/* Sprite do "herói" */}
      <g transform="translate(46 44)">
        {sprite.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x * 4} y={y * 4} width="4" height="4" fill={claro} stroke={fundo} strokeWidth="0.4" />
        ))}
      </g>

      {/* Faixa do título */}
      <rect x="0" y="0" width="120" height={14 + linhas.length * 10} fill={fundo} opacity="0.85" />
      {linhas.map((l, i) => (
        <text
          key={i}
          x="60"
          y={13 + i * 10}
          textAnchor="middle"
          fontFamily="Pixelify Sans, monospace"
          fontWeight="700"
          fontSize="10"
          fill={i === 0 ? cor : claro}
          stroke={fundo}
          strokeWidth="0.3"
        >
          {l}
        </text>
      ))}
      {sub && (
        <text x="60" y="152" textAnchor="middle" fontFamily="VT323, monospace" fontSize="9" fill={claro}>
          {sub.length > 26 ? sub.slice(0, 25) + '…' : sub}
        </text>
      )}
      <rect x="86" y={18 + linhas.length * 10} width="30" height="10" fill={acento} />
      <text x="101" y={25.5 + linhas.length * 10} textAnchor="middle" fontFamily="Pixelify Sans, monospace" fontSize="6.5" fill={fundo}>
        {bits}
      </text>
      <rect x="0.5" y="0.5" width="119" height="159" fill="none" stroke={claro} strokeOpacity="0.4" />
    </svg>
  )
}

/** Caixa/cartucho 3D (CSS transforms) com frente, lombada e topo. */
export function Midia3D({ nome, esgotado = false }: { nome: string; esgotado?: boolean }) {
  const tipo = tipoMidia(nome)
  const { pal } = dadosCapa(nome)
  const [cor, fundo, , claro] = pal
  const [titulo] = titulos(nome)
  const prof = tipo === 'cartucho' ? 12 : tipo === 'fita' ? 18 : tipo === 'cd' ? 10 : 22

  return (
    <div className={`cena3d ${esgotado ? 'grayscale' : ''}`} style={{ ['--prof' as string]: `${prof}px` }}>
      <div className={`obj3d ${tipo === 'cartucho' ? 'cartucho' : ''}`}>
        <div className="face frente">
          {tipo === 'cartucho' ? (
            <div className="cartucho-corpo" style={{ background: fundo, borderColor: cor }}>
              <div className="cartucho-sulcos" style={{ color: cor }} />
              <CapaSVG nome={nome} className="cartucho-rotulo" />
            </div>
          ) : (
            <CapaSVG nome={nome} className="h-full w-full" />
          )}
          {tipo === 'cd' && <div className="cd-brilho" />}
          <div className="reflexo" />
        </div>
        <div className="face lombada" style={{ background: tipo === 'cartucho' ? fundo : cor, color: tipo === 'cartucho' ? cor : fundo }}>
          <span>{titulo}</span>
        </div>
        <div className="face topo" style={{ background: tipo === 'cartucho' ? fundo : claro }} />
      </div>
      <div className="sombra3d" />
      {esgotado && <div className="carimbo">ESGOTADO</div>}
    </div>
  )
}
