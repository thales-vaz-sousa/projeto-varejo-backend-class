import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, brl, type Cliente } from '../api'
import { ErroBox } from '../components/ErroBox'
import { nivel } from '../components/Badges'
import { som } from '../sons'

export function ClientesPage() {
  const qc = useQueryClient()
  const clientes = useQuery({ queryKey: ['clientes'], queryFn: () => api.listarClientes() })

  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')

  const criar = useMutation({
    mutationFn: api.criarCliente,
    onSuccess: () => {
      som.item()
      setNome('')
      setEmail('')
      qc.invalidateQueries({ queryKey: ['clientes'] })
    },
  })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    criar.mutate({ nome, email })
  }

  return (
    <div className="grid gap-6 md:grid-cols-[340px_1fr]">
      <form onSubmit={onSubmit} className="card h-fit space-y-3">
        <h2 className="titulo">+ Novo jogador</h2>
        <div>
          <label className="label">Nome</label>
          <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Player 1" />
        </div>
        <div>
          <label className="label">E-mail</label>
          <input
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="player1@exemplo.com"
          />
        </div>
        <button className="btn w-full" disabled={criar.isPending}>
          {criar.isPending ? 'Salvando...' : 'Press start'}
        </button>
        <p className="text-base text-fosforo-dim">Todo jogador começa com 0 créditos.</p>
        <ErroBox error={criar.error} />
      </form>

      <section className="card">
        <h2 className="titulo">☺ Ranking de jogadores</h2>
        {clientes.isLoading && <p className="blink">CARREGANDO...</p>}
        <ErroBox error={clientes.error} />
        {clientes.data?.length === 0 && <p className="text-fosforo-dim">Nenhum jogador ainda.</p>}
        <ul className="space-y-3">
          {clientes.data
            ?.slice()
            .sort((a, b) => b.saldo - a.saldo)
            .map((c, i) => <LinhaCliente key={c.id} c={c} pos={i + 1} />)}
        </ul>
      </section>
    </div>
  )
}

function LinhaCliente({ c, pos }: { c: Cliente; pos: number }) {
  const qc = useQueryClient()
  const [valor, setValor] = useState('')
  const recarregar = useMutation({
    mutationFn: () => api.carregarSaldo(c.id, valor === '' ? (null as unknown as number) : Number(valor)),
    onSuccess: () => {
      som.moeda()
      setValor('')
      qc.invalidateQueries({ queryKey: ['clientes'] })
    },
  })
  const n = nivel(c.saldo)

  return (
    <li className="border-2 border-dashed border-fosforo-dim/60 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-pixel text-sm text-ambar">{pos}º</span>
        <div className="min-w-0 flex-1">
          <p className="text-xl">
            {c.nome} <span className="text-fosforo-dim">#{c.id}</span>
          </p>
          <p className="truncate text-base text-fosforo-dim">{c.email}</p>
        </div>
        <span className={`font-pixel text-xs ${n.cls}`}>LV. {n.txt}</span>
        <span className="glow w-32 text-right text-xl">{brl(c.saldo)}</span>
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          recarregar.mutate()
        }}
      >
        <input
          className="input"
          type="number"
          step="0.01"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="Valor para somar ao saldo"
        />
        <button className="btn whitespace-nowrap" disabled={recarregar.isPending}>
          + Créditos
        </button>
      </form>
      <ErroBox error={recarregar.error} />
    </li>
  )
}
