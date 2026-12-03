import { useEffect, useState } from 'react'
import { ProdutosPage } from './pages/ProdutosPage'
import { ClientesPage } from './pages/ClientesPage'
import { CarrinhosPage } from './pages/CarrinhosPage'
import { ComprasPage } from './pages/ComprasPage'
import { DocsPage } from './pages/DocsPage'
import { AoVivoPage } from './pages/AoVivoPage'
import { alternarMudo, estaMudo, som } from './sons'

// Cada aba tem a sua rota (/, /jogadores, /inventario, /recibos, /docs), sem biblioteca de rotas:
// o Vite devolve o index.html para qualquer caminho e o App escolhe a tela pelo pathname.
const abas = [
  { id: 'produtos', titulo: 'Prateleira', icone: '▣', rota: '/' },
  { id: 'clientes', titulo: 'Jogadores', icone: '☺', rota: '/jogadores' },
  { id: 'carrinhos', titulo: 'Inventário', icone: '◆', rota: '/inventario' },
  { id: 'compras', titulo: 'Recibos', icone: '✉', rota: '/recibos' },
  { id: 'aovivo', titulo: 'Ao Vivo', icone: '📡', rota: '/ao-vivo' },
  { id: 'docs', titulo: 'Docs', icone: '▤', rota: '/docs' },
] as const
type Aba = (typeof abas)[number]['id']

const abaDaUrl = (): Aba => abas.find((a) => a.rota === location.pathname)?.id ?? 'produtos'

// Easter egg: digitar a palavra secreta em qualquer lugar fora de um campo liga o MODO TURBO.
const SEGREDO = 'pixel'

export default function App() {
  const [aba, setAba] = useState<Aba>(abaDaUrl)

  useEffect(() => {
    const onPop = () => setAba(abaDaUrl())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const irPara = (id: Aba) => {
    const rota = abas.find((a) => a.id === id)!.rota
    if (location.pathname !== rota) history.pushState(null, '', rota)
    setAba(id)
  }
  const [mudo, setMudo] = useState(estaMudo())
  const [turbo, setTurbo] = useState(false)
  const [fichas, setFichas] = useState(0)

  useEffect(() => {
    let buffer = ''
    const onKey = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement
      if (alvo.tagName === 'INPUT' || alvo.tagName === 'SELECT') return
      buffer = (buffer + e.key.toLowerCase()).slice(-SEGREDO.length)
      if (buffer === SEGREDO) {
        som.powerUp()
        setTurbo((t) => !t)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div id="top" className={`flicker mx-auto max-w-6xl px-4 py-8 ${turbo ? 'turbo' : ''}`}>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-6 border-b-2 border-fosforo-dim pb-6">
        <div>
          <button
            title="Insira uma ficha"
            onClick={() => {
              som.moeda()
              setFichas((f) => f + 1)
            }}
            className="text-left"
          >
            <h1 className="logo3d font-pixel text-3xl font-bold leading-relaxed md:text-4xl">
              <span className="text-magenta">GAME</span>STORE
            </h1>
          </button>
          <p className="text-xl text-fosforo-dim">
            :: Locadora Retrô · mídias físicas de jogos ::
          </p>
          <p className="font-pixel text-sm text-ambar">
            {fichas === 0 ? (
              <span className="blink">INSERT COIN</span>
            ) : fichas >= 10 ? (
              'CRÉDITOS INFINITOS DESBLOQUEADOS! (só que não)'
            ) : (
              `FICHAS: ${String(fichas).padStart(2, '0')}`
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <nav className="flex flex-wrap gap-2">
            {abas.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  som.clique()
                  irPara(a.id)
                }}
                className={`whitespace-nowrap border-2 px-3 py-2 font-pixel text-sm uppercase ${
                  aba === a.id
                    ? 'border-magenta bg-magenta text-black'
                    : 'border-fosforo-dim text-fosforo hover:border-fosforo'
                }`}
              >
                {aba === a.id ? '▶ ' : ''}
                {a.icone} {a.titulo}
              </button>
            ))}
          </nav>
          <button
            className="btn-ghost"
            title={mudo ? 'Ligar sons 8-bit' : 'Desligar sons 8-bit'}
            onClick={() => setMudo(alternarMudo())}
          >
            {mudo ? '♪ OFF' : '♪ ON'}
          </button>
        </div>
      </header>

      {turbo && (
        <p className="glow mb-4 text-center font-pixel text-sm text-magenta">
          ★ MODO TURBO ATIVADO ★ (digite a palavra secreta de novo para desligar)
        </p>
      )}

      {aba === 'produtos' && <ProdutosPage />}
      {aba === 'clientes' && <ClientesPage />}
      {aba === 'carrinhos' && <CarrinhosPage />}
      {aba === 'compras' && <ComprasPage />}
      {aba === 'aovivo' && <AoVivoPage />}
      {aba === 'docs' && <DocsPage />}

      <footer className="mt-12 border-t-2 border-fosforo-dim pt-4 text-center text-lg text-fosforo-dim">
        © 199X GameStore · Seja gentil, rebobine a fita · <span className="blink">_</span>
      </footer>
    </div>
  )
}
