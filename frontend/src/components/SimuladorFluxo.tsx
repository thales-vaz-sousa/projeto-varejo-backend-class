import { useEffect, useRef, useState } from 'react'
import { som } from '../sons'

// Animação ilustrativa do fluxo de uma compra: um ponto de luz percorre as etapas,
// para em cada uma e mostra o que acontece ali. Não dispara nenhuma compra real.

const etapas = [
  { x: 60, cor: '#00e5ff', nome: 'CARRINHO', txt: 'O jogador montou o carrinho. A R1 já conferiu o estoque de cada item ao pôr no carrinho.' },
  { x: 190, cor: '#ff2bd6', nome: 'POST /compra', txt: 'CompraService confere de novo a R1 (estoque) e a R3 (saldo ≥ total). Violou? 400 e nada é gravado.' },
  { x: 320, cor: '#ffb000', nome: 'COMMIT', txt: '@Transactional: saldo cobrado, estoque baixado, compra gravada e carrinho fechado. A resposta 200 já volta para o jogador.' },
  { x: 450, cor: '#ffb000', nome: 'PUBLISHER', txt: 'Só depois do commit (AFTER_COMMIT), em outra thread (@Async), o evento compra.finalizada é publicado.' },
  { x: 580, cor: '#39ff14', nome: 'EXCHANGE', txt: 'A exchange topic gamestore.eventos recebe a mensagem e roteia pela routing key compra.*.' },
  { x: 710, cor: '#39ff14', nome: 'FILA', txt: 'A mensagem espera na fila durável gamestore.compras até o consumer pegar. Se a API cair, ela não se perde.' },
  { x: 840, cor: '#ff2bd6', nome: 'CONSUMER', txt: '@RabbitListener entrega o evento ao ReposicaoService, que confere se já foi processado (idempotência).' },
  { x: 970, cor: '#ff2bd6', nome: 'PRODUTO', txt: 'unidadesVendidas sobe e precisaReposicao é recalculado (estoque ≤ mínimo). A Prateleira mostra TOP VENDAS / REPOR.' },
]

const PAUSA = 2200

export function SimuladorFluxo() {
  const [passo, setPasso] = useState(-1)
  // Estado próprio da reprodução: liga ao iniciar e desliga ao terminar OU ao ser interrompida.
  const [rodando, setRodando] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const interromper = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setRodando(false)
  }

  const irPara = (p: number) => {
    interromper()
    setPasso(Math.max(0, Math.min(etapas.length - 1, p)))
  }

  const rodar = () => {
    interromper()
    setRodando(true)
    let i = 0
    const avancar = () => {
      setPasso(i)
      i === etapas.length - 1 ? som.vitoria() : som.clique()
      i++
      if (i < etapas.length) timer.current = window.setTimeout(avancar, PAUSA)
      else {
        timer.current = null
        setRodando(false)
      }
    }
    avancar()
  }

  const atual = passo >= 0 ? etapas[passo] : null

  return (
    <div className="space-y-3 border-2 border-magenta/70 bg-black/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-pixel text-sm text-magenta">◉ SIMULADOR · a viagem de uma compra</p>
        <div className="flex gap-2">
          <button className="btn" onClick={rodar} disabled={rodando}>
            {rodando ? 'Simulando...' : passo === etapas.length - 1 ? '↺ De novo' : '▶ Simular'}
          </button>
          {passo >= 0 && (
            <>
              <button className="btn-ghost" disabled={passo <= 0} onClick={() => irPara(passo - 1)}>◀</button>
              <button className="btn-ghost" disabled={passo >= etapas.length - 1} onClick={() => irPara(passo + 1)}>▶</button>
            </>
          )}
        </div>
      </div>

      <div className="tela-crt overflow-x-auto">
        <svg viewBox="0 0 1030 110" className="w-full min-w-[720px]">
          <line x1="60" y1="55" x2="970" y2="55" stroke="#1f8a0e" strokeWidth="3" strokeDasharray="6 6" />
          {/* trecho já percorrido */}
          {passo > 0 && (
            <line x1="60" y1="55" x2={etapas[passo].x} y2="55" stroke="#39ff14" strokeWidth="3" style={{ transition: 'all 0.8s' }} />
          )}
          {/* divisão síncrono / assíncrono */}
          <line x1="385" y1="10" x2="385" y2="105" stroke="#ffb000" strokeDasharray="3 4" />
          <text x="380" y="18" textAnchor="end" fontFamily="VT323" fontSize="18" fill="#ffb000">síncrono (rota)</text>
          <text x="390" y="18" fontFamily="VT323" fontSize="18" fill="#ffb000">assíncrono (RabbitMQ)</text>
          {etapas.map((e, i) => {
            const ativo = i === passo
            const feito = i < passo
            return (
              <g key={e.nome} style={{ cursor: 'pointer' }} onClick={() => { som.clique(); irPara(i) }}>
                <rect
                  x={e.x - 26} y={33} width="52" height="44"
                  fill={ativo ? e.cor : '#0b120b'}
                  stroke={feito || ativo ? e.cor : '#1f8a0e'}
                  strokeWidth={ativo ? 3 : 2}
                  style={{ transition: 'fill 0.3s' }}
                />
                <text x={e.x} y={61} textAnchor="middle" fontFamily="Pixelify Sans" fontWeight="700" fontSize="16" fill={ativo ? '#000' : e.cor}>
                  {i + 1}
                </text>
                <text x={e.x} y={98} textAnchor="middle" fontFamily="Pixelify Sans" fontSize="13" fill={feito || ativo ? e.cor : '#1f8a0e'}>
                  {e.nome}
                </text>
              </g>
            )
          })}
          {/* o ponto de luz */}
          {atual && (
            <g style={{ transform: `translateX(${atual.x}px)`, transition: 'transform 0.9s cubic-bezier(0.5, 0, 0.3, 1)' }}>
              <circle cx="0" cy="22" r="9" fill={atual.cor} opacity="0.35">
                <animate attributeName="r" values="7;13;7" dur="1s" repeatCount="indefinite" />
              </circle>
              <circle cx="0" cy="22" r="5" fill="#fff" />
            </g>
          )}
        </svg>
      </div>

      <div className="min-h-[3.5rem] border-l-4 pl-3 text-xl" style={{ borderColor: atual?.cor ?? '#1f8a0e' }}>
        {atual ? (
          <p>
            <span className="font-pixel text-sm" style={{ color: atual.cor }}>
              {passo + 1}/{etapas.length} {atual.nome}
            </span>{' '}
            {atual.txt}
          </p>
        ) : (
          <p className="text-fosforo-dim">
            Aperte <span className="text-magenta">▶ Simular</span> para ver a compra atravessar o sistema, ou clique numa etapa.
          </p>
        )}
      </div>
    </div>
  )
}
