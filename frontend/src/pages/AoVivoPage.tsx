import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, brl, type Compra, type Produto } from '../api'
import { som } from '../sons'

// Painel "Ao Vivo": acompanha a API em tempo quase real (polling de 1,5 s) e transforma as
// mudanças de estado em linhas de log estilo terminal. Mostra a C2 (health + métricas do
// Actuator) e o efeito do consumer do RabbitMQ (unidadesVendidas / precisaReposicao).

// 'rabbit'/'estorno' só para o que vem do consumer (delta de unidadesVendidas);
// 'estoque' para mudanças síncronas (baixa na compra, devolução no estorno, saída do alerta).
type Tipo = 'sistema' | 'api' | 'rabbit' | 'alerta' | 'estorno' | 'estoque'
interface Linha {
  id: number
  hora: string
  tipo: Tipo
  txt: string
}

const corTipo: Record<Tipo, string> = {
  sistema: 'text-fosforo-dim',
  api: 'text-[#00e5ff]',
  rabbit: 'text-fosforo',
  alerta: 'text-magenta',
  estorno: 'text-ambar',
  estoque: 'text-[#b8ffb0]',
}
const prefixo: Record<Tipo, string> = {
  sistema: '[SISTEMA]',
  api: '[API]',
  rabbit: '[RabbitMQ]',
  alerta: '[REPOSIÇÃO]',
  estorno: '[RabbitMQ]',
  estoque: '[ESTOQUE]',
}

const INTERVALO = 1500
const agora = () => new Date().toLocaleTimeString('pt-BR')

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

// Um ciclo só: lê produtos e depois compras no mesmo tick, para comparar os dois com
// a mesma fotografia e emitir as linhas na ordem certa (rota primeiro, consumer depois).
async function buscarEstado() {
  const produtos = await api.listarProdutos()
  const compras = await api.listarCompras()
  return { produtos, compras }
}

export function AoVivoPage() {
  const estado = useQuery({ queryKey: ['aovivo', 'estado'], queryFn: buscarEstado, refetchInterval: INTERVALO })
  const health = useQuery({ queryKey: ['aovivo', 'health'], queryFn: buscarHealth, refetchInterval: 3000, retry: false })
  const metricas = useQuery({
    queryKey: ['aovivo', 'metricas'],
    queryFn: async () => ({
      sucesso: await buscarMetrica('sucesso'),
      r1: await buscarMetrica('r1_sem_estoque'),
      r3: await buscarMetrica('r3_sem_saldo'),
    }),
    refetchInterval: 3000,
    retry: false,
  })

  const [linhas, setLinhas] = useState<Linha[]>([])
  const [alerta, setAlerta] = useState<string | null>(null)
  const [flash, setFlash] = useState<Record<number, number>>({})
  const seq = useRef(0)
  const antesProdutos = useRef<Map<number, Produto> | null>(null)
  const antesCompras = useRef<Map<number, Compra> | null>(null)
  const fim = useRef<HTMLDivElement>(null)

  const log = (tipo: Tipo, txt: string) =>
    setLinhas((ls) => [...ls.slice(-199), { id: ++seq.current, hora: agora(), tipo, txt }])

  useEffect(() => {
    if (!estado.data) return
    const { produtos, compras } = estado.data

    // 1) Lado síncrono: compras novas e estornos (resposta da rota).
    const antesC = antesCompras.current
    if (antesC) {
      for (const c of compras) {
        const old = antesC.get(c.id)
        if (!old) {
          log('api', `POST /compra → 200 · compra #${c.id} de ${c.clienteNome}, ${brl(c.valorTotal)} (commit feito, evento a caminho)`)
        }
        // Vale também para compra criada e estornada entre duas leituras (já aparece estornada).
        if (c.estornada && (!old || !old.estornada)) {
          log('api', `DELETE /compra/${c.id} → 200 · estorno de ${brl(c.valorTotal)} (saldo e estoque devolvidos)`)
        }
      }
    }
    antesCompras.current = new Map(compras.map((c) => [c.id, c]))

    // 2) Produtos: estoque muda na rota (síncrono); vendidos muda no consumer (RabbitMQ).
    const antesP = antesProdutos.current
    if (!antesP) {
      log('sistema', `Conectado. Monitorando ${produtos.length} produto(s) a cada ${INTERVALO / 1000}s. Faça uma compra em outra aba!`)
    } else {
      for (const p of produtos) {
        const old = antesP.get(p.id)
        if (!old) {
          log('api', `POST /produto → 201 · "${p.nome}" entrou na prateleira`)
          continue
        }
        if (p.estoque !== old.estoque) {
          log('estoque', `"${p.nome}": estoque ${old.estoque} → ${p.estoque}`)
        }
        const dv = p.unidadesVendidas - old.unidadesVendidas
        if (dv > 0) {
          som.moeda()
          log('rabbit', `compra.finalizada → consumer: "${p.nome}" +${dv} vendido(s), total ${p.unidadesVendidas} · ${p.precisaReposicao ? 'PRECISA REPOR' : 'reposição não necessária'}`)
          setFlash((f) => ({ ...f, [p.id]: Date.now() }))
        } else if (dv < 0) {
          log('estorno', `compra.estornada → consumer: "${p.nome}" ${dv} vendido(s), total ${p.unidadesVendidas}`)
          setFlash((f) => ({ ...f, [p.id]: Date.now() }))
        }
        if (!old.precisaReposicao && p.precisaReposicao) {
          som.erro()
          const msg = `"${p.nome}" chegou a ${p.estoque} un. (mínimo ${p.estoqueMinimo}): hora de repor!`
          log('alerta', msg)
          setAlerta(msg)
          window.setTimeout(() => setAlerta((a) => (a === msg ? null : a)), 6000)
        } else if (old.precisaReposicao && !p.precisaReposicao) {
          log('estoque', `"${p.nome}" saiu do alerta de reposição (estoque ${p.estoque})`)
        }
      }
    }
    antesProdutos.current = new Map(produtos.map((p) => [p.id, p]))
  }, [estado.data])

  useEffect(() => {
    fim.current?.scrollIntoView({ block: 'nearest' })
  }, [linhas])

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
  const produtosAtuais = estado.data?.produtos ?? []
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
          <div className="mb-2 flex items-center justify-between">
            <h2 className="titulo mb-0">📡 Feed de eventos</h2>
            <span className="flex items-center gap-2 text-lg text-fosforo-dim">
              <span className="blink inline-block h-2 w-2 rounded-full bg-magenta" /> AO VIVO
              <button className="btn-ghost ml-2" onClick={() => setLinhas([])}>Limpar</button>
            </span>
          </div>
          <div className="h-[420px] overflow-y-auto border-2 border-fosforo-dim bg-black p-3 text-lg leading-snug">
            {linhas.map((l) => (
              <p key={l.id} className={`${corTipo[l.tipo]} ${l.tipo === 'alerta' ? 'alerta-flash' : 'linha-nova'}`}>
                <span className="text-fosforo-dim">{l.hora}</span> <b>{prefixo[l.tipo]}</b> {l.txt}
              </p>
            ))}
            <p className="text-fosforo">
              &gt; <span className="blink">█</span>
            </p>
            <div ref={fim} />
          </div>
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
