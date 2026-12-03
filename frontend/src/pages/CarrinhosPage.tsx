import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, brl, type Carrinho, type Compra } from '../api'
import { ErroBox } from '../components/ErroBox'
import { CapaSVG } from '../components/Capa'
import { som } from '../sons'

export function CarrinhosPage() {
  const qc = useQueryClient()
  const clientes = useQuery({ queryKey: ['clientes'], queryFn: () => api.listarClientes() })
  const abertos = useQuery({ queryKey: ['carrinhos', 'abertos'], queryFn: () => api.listarCarrinhos(false) })
  const [ativo, setAtivo] = useState<number | null>(null)
  const [clienteId, setClienteId] = useState('')

  const atual = ativo ?? abertos.data?.[0]?.id ?? null

  const abrir = useMutation({
    mutationFn: () => api.abrirCarrinho(Number(clienteId)),
    onSuccess: (c) => {
      som.item()
      qc.setQueryData(['carrinho', c.id], c)
      qc.invalidateQueries({ queryKey: ['carrinhos'] })
      setAtivo(c.id)
    },
  })

  const apagar = useMutation({
    mutationFn: api.apagarCarrinho,
    onSuccess: (_, id) => {
      som.clique()
      if (ativo === id) setAtivo(null)
      qc.invalidateQueries({ queryKey: ['carrinhos'] })
    },
  })

  return (
    <div className="grid gap-6 md:grid-cols-[340px_1fr]">
      <div className="space-y-6">
        <div className="card space-y-3">
          <h2 className="titulo">+ Novo inventário</h2>
          <label className="label">Jogador</label>
          <select className="input" value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
            <option value="">-- escolha --</option>
            {clientes.data?.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.id} {c.nome} ({brl(c.saldo)})
              </option>
            ))}
          </select>
          <button className="btn w-full" disabled={!clienteId || abrir.isPending} onClick={() => abrir.mutate()}>
            Abrir carrinho
          </button>
          <ErroBox error={abrir.error ?? clientes.error} />
        </div>

        <div className="card space-y-3">
          <h2 className="titulo">◆ Save slots (abertos)</h2>
          {abertos.isLoading && <p className="blink">CARREGANDO...</p>}
          <ErroBox error={abertos.error ?? apagar.error} />
          {abertos.data?.length === 0 && <p className="text-fosforo-dim">Nenhum carrinho aberto.</p>}
          <ul className="space-y-1">
            {abertos.data?.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <button
                  className={`flex-1 border-2 px-2 py-1 text-left text-lg ${
                    atual === c.id ? 'border-magenta text-magenta' : 'border-fosforo-dim hover:border-fosforo'
                  }`}
                  onClick={() => {
                    som.clique()
                    setAtivo(c.id)
                  }}
                >
                  {atual === c.id ? '▶ ' : ''}SLOT {String(c.id).padStart(2, '0')} · {c.clienteNome} ·{' '}
                  {brl(c.total)}
                </button>
                <button
                  className="btn-ghost"
                  title="Apagar carrinho aberto"
                  onClick={() => {
                    if (confirm(`Apagar o carrinho #${c.id}?`)) apagar.mutate(c.id)
                  }}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {atual ? (
        // Ao finalizar, o carrinho sai da lista de abertos; congelamos o id selecionado
        // para o detalhe (e o recibo LEVEL CLEAR) continuar na tela.
        <CarrinhoDetalhe key={atual} id={atual} onComprado={() => setAtivo(atual)} />
      ) : (
        <section className="card grid place-items-center text-center text-fosforo-dim">
          <p className="font-pixel text-sm leading-loose">
            NENHUM SAVE CARREGADO
            <br />
            <span className="blink">ABRA UM CARRINHO PARA COMEÇAR</span>
          </p>
        </section>
      )}
    </div>
  )
}

function CarrinhoDetalhe({ id, onComprado }: { id: number; onComprado: () => void }) {
  const qc = useQueryClient()
  const carrinho = useQuery({ queryKey: ['carrinho', id], queryFn: () => api.buscarCarrinho(id) })
  const produtos = useQuery({ queryKey: ['produtos', 'id,asc'], queryFn: () => api.listarProdutos() })
  const [produtoId, setProdutoId] = useState('')
  const [quantidade, setQuantidade] = useState('1')
  const [recibo, setRecibo] = useState<Compra | null>(null)

  const atualizar = (c: Carrinho) => {
    qc.setQueryData(['carrinho', id], c)
    qc.invalidateQueries({ queryKey: ['carrinhos'] })
  }

  const adicionar = useMutation({
    mutationFn: () => api.adicionarItem(id, Number(produtoId), Number(quantidade)),
    onSuccess: (c) => {
      som.item()
      atualizar(c)
      setQuantidade('1')
    },
  })

  const remover = useMutation({
    mutationFn: (produtoId: number) => api.removerItem(id, produtoId),
    onSuccess: (c) => {
      som.clique()
      atualizar(c)
    },
  })

  const comprar = useMutation({
    mutationFn: () => api.finalizarCompra(id),
    onMutate: onComprado,
    onSuccess: (compra) => {
      som.vitoria()
      setRecibo(compra)
      for (const k of ['carrinho', 'carrinhos', 'produtos', 'clientes', 'compras'])
        qc.invalidateQueries({ queryKey: [k] })
    },
  })

  const c = carrinho.data
  return (
    <section className="card">
      {carrinho.isLoading && <p className="blink">CARREGANDO SAVE...</p>}
      <ErroBox error={carrinho.error} />
      {c && (
        <>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="titulo mb-0">◆ Inventário #{c.id}</h2>
            <span className="text-lg text-fosforo-dim">
              Jogador: <span className="text-fosforo">{c.clienteNome}</span> · aberto em {c.dataCriacao}
            </span>
            {c.finalizado && <span className="badge border-magenta text-magenta">Finalizado</span>}
          </div>

          {!c.finalizado && (
            <form
              className="mb-4 flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                adicionar.mutate()
              }}
            >
              <select className="input min-w-0 flex-1" value={produtoId} onChange={(e) => setProdutoId(e.target.value)}>
                <option value="">-- escolha uma mídia --</option>
                {produtos.data?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} · {brl(p.preco)} · estoque {p.estoque}
                  </option>
                ))}
              </select>
              <input
                className="input w-20"
                type="number"
                min={1}
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
              />
              <button className="btn" disabled={!produtoId || adicionar.isPending}>
                + Pegar item
              </button>
            </form>
          )}
          <ErroBox error={adicionar.error ?? remover.error} />

          {c.itens.length === 0 ? (
            <p className="py-6 text-center text-fosforo-dim">Inventário vazio.</p>
          ) : (
            <table className="mt-2 w-full text-lg">
              <thead className="font-pixel text-xs text-fosforo-dim">
                <tr>
                  <th className="py-2 text-left">ITEM</th>
                  <th className="pl-3 text-right">PREÇO</th>
                  <th className="pl-3 text-right">QTD</th>
                  <th className="pl-3 text-right">SUBTOTAL</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {c.itens.map((i) => (
                  <tr key={i.produtoId} className="border-t border-dashed border-fosforo-dim/50">
                    <td className="py-1.5">
                      <span className="flex items-center gap-2">
                        <CapaSVG nome={i.produtoNome} className="h-12 w-9 shrink-0 shadow-[3px_3px_0_#000]" />
                        {i.produtoNome}
                      </span>
                    </td>
                    <td className="pl-3 text-right">{brl(i.precoUnitario)}</td>
                    <td className="pl-3 text-right text-ambar">x{i.quantidade}</td>
                    <td className="pl-3 text-right">{brl(i.subtotal)}</td>
                    <td className="pl-2 text-right">
                      {!c.finalizado && (
                        <button
                          className="btn-ghost"
                          title="Largar item"
                          disabled={remover.isPending}
                          onClick={() => remover.mutate(i.produtoId)}
                        >
                          ✕
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t-2 border-fosforo-dim pt-4">
            <span className="font-pixel text-base">
              TOTAL: <span className="glow text-magenta">{brl(c.total)}</span>
            </span>
            {!c.finalizado && (
              <button className="btn" disabled={comprar.isPending} onClick={() => comprar.mutate()}>
                Finalizar compra ▶
              </button>
            )}
          </div>
          <ErroBox error={comprar.error} />
        </>
      )}

      {recibo && (
        <div className="mt-6 border-2 border-fosforo p-4 text-center">
          <p className="glow font-pixel text-lg text-magenta">LEVEL CLEAR!</p>
          <p className="mt-2 text-xl">
            Compra #{recibo.id} de {recibo.clienteNome} em {recibo.dataCompra}
          </p>
          <p className="text-xl">
            {recibo.itens.reduce((s, i) => s + i.quantidade, 0)} item(ns) ·{' '}
            <span className="text-ambar">{brl(recibo.valorTotal)}</span> descontados dos créditos
          </p>
          <p className="mt-2 font-pixel text-xs text-fosforo-dim">+1000 PTS · SALDO E ESTOQUE ATUALIZADOS</p>
        </div>
      )}
    </section>
  )
}
