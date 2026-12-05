import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, type Produto } from '../api'
import { som } from '../sons'
import { FeedTerminal, useFeedEventos, type EventoFeed } from '../components/FeedRabbit'

// Painel "Ao Vivo": health e métricas do Actuator (C2), o ranking (efeito do consumer) e o feed
// de eventos do RabbitMQ (C★). O feed vem do servidor (GET /eventos, ver FeedRabbit), então toda
// aba aberta mostra o mesmo histórico, inclusive uma aba aberta depois que o caos começou.

const INTERVALO = 1500

// Health e métricas do Actuator, pelo mesmo proxy /api do Vite.
// 200 = UP; 503 = algum componente DOWN (o corpo ainda diz qual). Qualquer outra coisa é falha de coleta.
async function buscarHealth() {
  const r = await fetch('/api/actuator/health')
  if (r.status !== 200 && r.status !== 503) throw new Error(`health respondeu ${r.status}`)
  return (await r.json()) as { status: string; components?: Record<string, { status: string }> }
}
async function buscarMetrica(resultado: string) {
  const r = await fetch(`/api/actuator/metrics/gamestore.compras?tag=resultado:${resultado}`)
  // 404 = o contador ainda não existe (nenhuma compra com esse resultado desde que a API subiu).
  if (r.status === 404) return 0
  if (!r.ok) throw new Error(`métrica ${resultado} respondeu ${r.status}`)
  const j = (await r.json()) as { measurements: { statistic: string; value: number }[] }
  return j.measurements.find((m) => m.statistic === 'COUNT')?.value ?? 0
}


export function AoVivoPage() {
  // refetchIntervalInBackground: continua atualizando com a aba em segundo plano (o macaco em outra aba).
  const produtosQ = useQuery({
    queryKey: ['aovivo', 'produtos'],
    queryFn: () => api.listarProdutos(),
    refetchInterval: INTERVALO,
    refetchIntervalInBackground: true,
  })
  const health = useQuery({
    queryKey: ['aovivo', 'health'],
    queryFn: buscarHealth,
    refetchInterval: 3000,
    refetchIntervalInBackground: true,
    retry: false,
  })
  const metricas = useQuery({
    queryKey: ['aovivo', 'metricas'],
    queryFn: async () => ({
      sucesso: await buscarMetrica('sucesso'),
      r1: await buscarMetrica('r1_sem_estoque'),
      r3: await buscarMetrica('r3_sem_saldo'),
    }),
    refetchInterval: 3000,
    refetchIntervalInBackground: true,
    retry: false,
  })

  const [alerta, setAlerta] = useState<string | null>(null)
  const [flash, setFlash] = useState<Record<number, number>>({})
  // "Limpar" só esconde as linhas até aqui nesta aba; o feed no servidor continua igual.
  // Guarda a sessão da API junto: se ela reiniciar, os ids recomeçam e o corte deixa de valer.
  const [limpo, setLimpo] = useState<{ sessao: string | null; ate: number }>({ sessao: null, ate: 0 })
  const antesProdutos = useRef<Map<number, Produto> | null>(null)

  // Só eventos que chegaram com a página aberta tocam som e acendem o alerta (o histórico não).
  const aoChegar = (evs: EventoFeed[]) => {
    if (evs.some((e) => e.tipo === 'processado')) som.moeda()
    const ultimoAlerta = [...evs].reverse().find((e) => e.tipo === 'alerta')
    if (ultimoAlerta) {
      som.erro()
      setAlerta(ultimoAlerta.texto)
      window.setTimeout(() => setAlerta((a) => (a === ultimoAlerta.texto ? null : a)), 6000)
    }
  }
  const { eventos, online, sessao } = useFeedEventos(aoChegar)
  const limpoAte = limpo.sessao === sessao ? limpo.ate : 0

  // Destaca no ranking os produtos cujo total de vendidos mudou (efeito do consumer).
  useEffect(() => {
    const produtos = produtosQ.data
    if (!produtos) return
    const antes = antesProdutos.current
    if (antes) {
      const agora = Date.now()
      const mudou = produtos.filter((p) => antes.get(p.id) && antes.get(p.id)!.unidadesVendidas !== p.unidadesVendidas)
      if (mudou.length) setFlash((f) => ({ ...f, ...Object.fromEntries(mudou.map((p) => [p.id, agora])) }))
    }
    antesProdutos.current = new Map(produtos.map((p) => [p.id, p]))
  }, [produtosQ.data])

  // Com a consulta em erro, o cache antigo NÃO vale como saúde atual.
  const comp = health.isError ? {} : (health.data?.components ?? {})
  const luzes = health.isError
    ? [
        { nome: 'API', st: 'DOWN' },
        { nome: 'PostgreSQL', st: '?' },
        { nome: 'RabbitMQ', st: '?' },
      ]
    : [
        { nome: 'API', st: health.data?.status ?? '...' },
        { nome: 'PostgreSQL', st: comp.db?.status ?? '...' },
        { nome: 'RabbitMQ', st: comp.rabbit?.status ?? '...' },
      ]
  const produtosAtuais = produtosQ.data ?? []
  const ranking = [...produtosAtuais].sort((a, b) => b.unidadesVendidas - a.unidadesVendidas).slice(0, 6)
  const maxV = Math.max(1, ...ranking.map((p) => p.unidadesVendidas))

  return (
    <div className="space-y-6">
      {alerta && (
        <div className="alerta-flash border-4 border-magenta p-4 text-center font-pixel text-lg text-magenta">
          ⚠ ALERTA DE REPOSIÇÃO · {alerta}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        <div className="card">
          <h2 className="titulo">◎ Health (/actuator/health)</h2>
          <ul className="space-y-2">
            {luzes.map((l) => (
              <li key={l.nome} className="flex items-center gap-3 text-xl">
                <span
                  className={`inline-block h-4 w-4 rounded-full ${l.st === 'UP' ? 'bg-fosforo shadow-[0_0_10px_#39ff14]' : l.st === '...' ? 'bg-fosforo-dim' : 'blink bg-magenta shadow-[0_0_10px_#ff2bd6]'}`}
                />
                <span className="flex-1">{l.nome}</span>
                <span className={l.st === 'UP' ? 'text-fosforo' : 'text-magenta'}>{l.st}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card md:col-span-2">
          <h2 className="titulo">▥ Métrica gamestore.compras (C2)</h2>
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              { t: 'Sucesso', v: metricas.data?.sucesso, c: 'text-fosforo' },
              { t: 'Barradas R1', v: metricas.data?.r1, c: 'text-ambar' },
              { t: 'Barradas R3', v: metricas.data?.r3, c: 'text-magenta' },
            ].map((m) => (
              <div key={m.t} className="border-2 border-fosforo-dim p-2">
                <p className={`glow font-pixel text-3xl ${m.c}`}>{m.v ?? '–'}</p>
                <p className="text-lg text-fosforo-dim">{m.t}</p>
              </div>
            ))}
          </div>
          {metricas.isError ? (
            <p className="mt-2 text-base text-magenta">⚠ Falha ao coletar a métrica: {String((metricas.error as Error).message)}</p>
          ) : (
            <p className="mt-2 text-base text-fosforo-dim">Contadores do Micrometer desde que a API subiu.</p>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <section className="card">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="titulo mb-0">📡 Feed do RabbitMQ</h2>
            <span className="flex items-center gap-2 text-lg text-fosforo-dim">
              <span className="blink inline-block h-2 w-2 rounded-full bg-magenta" /> AO VIVO
              <a className="btn-ghost ml-2" href="/telao" target="_blank" rel="noopener" title="Abre só o feed, em tela cheia, numa aba nova">
                ⧉ Telão
              </a>
              <button className="btn-ghost" onClick={() => setLimpo({ sessao, ate: eventos.at(-1)?.id ?? 0 })}>Limpar</button>
            </span>
          </div>
          <FeedTerminal eventos={eventos.filter((e) => e.id > limpoAte)} online={online} className="h-[420px] text-lg" />
        </section>

        <section className="card">
          <h2 className="titulo">★ Ranking ao vivo</h2>
          <ul className="space-y-2">
            {ranking.map((p) => (
              // a key muda a cada evento para reiniciar a animação de destaque
              <li key={`${p.id}-${flash[p.id] ?? 0}`} className={flash[p.id] ? 'linha-nova' : ''}>
                <div className="flex justify-between gap-2 text-lg">
                  <span className="truncate" title={p.nome}>{p.nome}</span>
                  <span className="text-ambar">{p.unidadesVendidas}</span>
                </div>
                <div className="h-3 border border-fosforo-dim">
                  <div
                    className={`h-full ${p.precisaReposicao ? 'bg-magenta' : 'bg-fosforo'}`}
                    style={{ width: `${(p.unidadesVendidas / maxV) * 100}%`, transition: 'width 0.6s' }}
                  />
                </div>
                {p.precisaReposicao && <span className="badge blink mt-1 border-magenta text-magenta">⚠ Repor</span>}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-base text-fosforo-dim">Barra magenta = precisa de reposição.</p>
        </section>
      </div>
    </div>
  )
}
