import { useEffect, useRef, useState } from 'react'

// Feed de eventos do RabbitMQ, lido do SERVIDOR (GET /eventos), e não montado na memória da aba.
// Por isso qualquer número de abas mostra o mesmo feed, e uma aba aberta no meio do caos já
// chega com o histórico recente. A leitura continua mesmo com a aba em segundo plano.

export type TipoEvento =
  | 'publicado'
  | 'falha'
  | 'consumido'
  | 'processado'
  | 'estorno'
  | 'duplicado'
  | 'alerta'
  | 'recusada'
  | 'erro'

export interface EventoFeed {
  id: number
  hora: string
  tipo: TipoEvento
  texto: string
}

interface Pagina {
  sessao: string
  ultimoId: number
  eventos: EventoFeed[]
}

const MAX_LINHAS = 300
const INTERVALO = 1000

export const corEvento: Record<TipoEvento, string> = {
  publicado: 'text-[#00e5ff]',
  falha: 'text-[#ff3d3d]',
  consumido: 'text-fosforo',
  processado: 'text-[#b8ffb0]',
  estorno: 'text-ambar',
  duplicado: 'text-fosforo-dim',
  alerta: 'text-magenta',
  recusada: 'text-ambar',
  erro: 'text-[#ff3d3d]',
}
export const prefixoEvento: Record<TipoEvento, string> = {
  publicado: '[PUBLISHER]',
  falha: '[PUBLISHER ✗]',
  consumido: '[CONSUMER]',
  processado: '[CONSUMER ✓]',
  estorno: '[CONSUMER ↩]',
  duplicado: '[CONSUMER =]',
  alerta: '[REPOSIÇÃO]',
  recusada: '[API 400]',
  erro: '[API 500]',
}

// Lê o feed a cada segundo. "novos" recebe só o que chegou depois da primeira leitura
// (o histórico não dispara som nem alerta de novo).
export function useFeedEventos(novos?: (evs: EventoFeed[]) => void) {
  const [eventos, setEventos] = useState<EventoFeed[]>([])
  const [online, setOnline] = useState<boolean | null>(null)
  const [sessaoAtual, setSessaoAtual] = useState<string | null>(null)
  const onNovos = useRef(novos)
  onNovos.current = novos

  useEffect(() => {
    let vivo = true
    let cursor = 0
    let sessao: string | null = null
    let timer = 0

    const ler = async () => {
      try {
        const r = await fetch(`/api/eventos?depois=${cursor}`)
        if (!r.ok) throw new Error(String(r.status))
        const p = (await r.json()) as Pagina
        if (!vivo) return
        setOnline(true)
        const primeira = sessao === null
        if (sessao !== null && p.sessao !== sessao) {
          // A API reiniciou: os ids voltaram a 1. Recomeça do zero na próxima leitura, que conta
          // como primeira (o histórico novo não toca som nem acende alerta).
          sessao = null
          cursor = 0
          setEventos([])
        } else {
          sessao = p.sessao
          setSessaoAtual(p.sessao)
          if (p.eventos.length) {
            cursor = p.eventos[p.eventos.length - 1].id
            setEventos((ev) => [...ev, ...p.eventos].slice(-MAX_LINHAS))
            if (!primeira) onNovos.current?.(p.eventos)
          }
        }
      } catch {
        if (vivo) setOnline(false)
      }
      // setTimeout encadeado: nunca duas leituras ao mesmo tempo, mesmo com a API lenta.
      if (vivo) timer = window.setTimeout(ler, INTERVALO)
    }
    ler()
    return () => {
      vivo = false
      clearTimeout(timer)
    }
  }, [])

  return { eventos, online, sessao: sessaoAtual }
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR')

// O "terminal" com as linhas. Rola sozinho para o fim, a não ser que a pessoa tenha subido para ler.
export function FeedTerminal({
  eventos,
  online,
  className = '',
}: {
  eventos: EventoFeed[]
  online: boolean | null
  className?: string
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const grudado = useRef(true)

  useEffect(() => {
    const el = caixa.current
    if (el && grudado.current) el.scrollTop = el.scrollHeight
  }, [eventos])

  return (
    <div
      ref={caixa}
      onScroll={(e) => {
        const el = e.currentTarget
        grudado.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
      }}
      className={`overflow-y-auto border-2 border-fosforo-dim bg-black p-3 leading-snug ${className}`}
    >
      {online === false && (
        <p className="blink text-[#ff3d3d]">[SISTEMA] Sem resposta de GET /eventos: a API está no ar? Tentando de novo...</p>
      )}
      {online && eventos.length === 0 && (
        <p className="text-fosforo-dim">[SISTEMA] Conectado. Nenhum evento ainda: faça uma compra ou solte o macaco!</p>
      )}
      {eventos.map((e) => (
        <p key={e.id} className={`${corEvento[e.tipo] ?? 'text-fosforo'} ${e.tipo === 'alerta' ? 'alerta-flash' : 'linha-nova'}`}>
          <span className="text-fosforo-dim">{hora(e.hora)}</span> <b>{prefixoEvento[e.tipo] ?? `[${e.tipo}]`}</b> {e.texto}
        </p>
      ))}
      <p className="text-fosforo">
        &gt; <span className="blink">█</span>
      </p>
    </div>
  )
}
