import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, brl } from '../api'
import { ErroBox } from '../components/ErroBox'
import { Badges } from '../components/Badges'
import { nomeFicticio } from '../nomes'
import { som } from '../sons'

const ordens = [
  { id: 'id,asc', txt: 'Chegada' },
  { id: 'unidadesVendidas,desc', txt: 'Mais vendidos' },
  { id: 'preco,asc', txt: 'Menor preço' },
  { id: 'estoque,asc', txt: 'Menor estoque' },
]

// Campo numérico vazio vira null para a API aplicar a R2.
const num = (v: string) => (v === '' ? (null as unknown as number) : Number(v))

export function ProdutosPage() {
  const qc = useQueryClient()
  const [sort, setSort] = useState('id,asc')
  const produtos = useQuery({ queryKey: ['produtos', sort], queryFn: () => api.listarProdutos(sort) })

  const [nome, setNome] = useState('')
  const [preco, setPreco] = useState('')
  const [estoque, setEstoque] = useState('')
  const [estoqueMinimo, setEstoqueMinimo] = useState('')

  const criar = useMutation({
    mutationFn: api.criarProduto,
    onSuccess: () => {
      som.item()
      setNome('')
      setPreco('')
      setEstoque('')
      setEstoqueMinimo('')
      qc.invalidateQueries({ queryKey: ['produtos'] })
    },
  })

  const apagar = useMutation({
    mutationFn: api.apagarProduto,
    onSuccess: () => {
      som.clique()
      qc.invalidateQueries({ queryKey: ['produtos'] })
    },
  })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    criar.mutate({
      nome,
      preco: num(preco),
      estoque: num(estoque),
      estoqueMinimo: estoqueMinimo === '' ? undefined : Number(estoqueMinimo),
    })
  }

  const maxVendas = Math.max(0, ...(produtos.data ?? []).map((p) => p.unidadesVendidas))
  const repor = produtos.data?.filter((p) => p.precisaReposicao).length ?? 0

  return (
    <div className="grid gap-6 md:grid-cols-[340px_1fr]">
      <form onSubmit={onSubmit} className="card h-fit space-y-3">
        <h2 className="titulo">+ Nova mídia</h2>
        <div>
          <label className="label">Título</label>
          <div className="flex gap-2">
            <input
              className="input"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Cartucho - ..."
            />
            <button
              type="button"
              className="btn-ghost"
              title="Sortear um nome fictício"
              onClick={() => {
                som.clique()
                setNome(nomeFicticio())
              }}
            >
              🎲
            </button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label">Preço R$</label>
            <input className="input" type="number" step="0.01" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="89.90" />
          </div>
          <div>
            <label className="label">Estoque</label>
            <input className="input" type="number" step="1" value={estoque} onChange={(e) => setEstoque(e.target.value)} placeholder="5" />
          </div>
          <div>
            <label className="label" title="Abaixo disso, o produto pede reposição">Mínimo</label>
            <input className="input" type="number" step="1" value={estoqueMinimo} onChange={(e) => setEstoqueMinimo(e.target.value)} placeholder="1" />
          </div>
        </div>
        <button className="btn w-full" disabled={criar.isPending}>
          {criar.isPending ? 'Gravando...' : 'Pôr na prateleira'}
        </button>
        <p className="text-base text-fosforo-dim">
          Dica: envie com o título em branco para ver a regra R2 barrar.
        </p>
        <ErroBox error={criar.error} />
      </form>

      <section className="card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="titulo mb-0">▣ Prateleira de mídias</h2>
          <div className="flex flex-wrap gap-1">
            {ordens.map((o) => (
              <button
                key={o.id}
                className={`btn-ghost ${sort === o.id ? 'border-magenta text-magenta' : ''}`}
                onClick={() => {
                  som.clique()
                  setSort(o.id)
                }}
              >
                {o.txt}
              </button>
            ))}
          </div>
        </div>
        {repor > 0 && (
          <p className="mb-3 border-2 border-dashed border-magenta px-3 py-1 text-lg text-magenta">
            ⚠ {repor} título(s) abaixo do estoque mínimo. Hora de repor a prateleira!
          </p>
        )}
        {produtos.isLoading && <p className="blink">CARREGANDO...</p>}
        <ErroBox error={produtos.error} />
        {produtos.data?.length === 0 && (
          <p className="text-fosforo-dim">Prateleira vazia. Cadastre a primeira mídia ao lado.</p>
        )}
        <ul className="divide-y-2 divide-dashed divide-fosforo-dim/50">
          {produtos.data?.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="font-pixel text-sm text-fosforo-dim">#{String(p.id).padStart(3, '0')}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xl">{p.nome}</p>
                <Badges p={p} topVendas={maxVendas > 0 && p.unidadesVendidas === maxVendas} />
              </div>
              <span className="text-right text-lg leading-tight">
                <span className="text-ambar">x{p.estoque}</span>
                <span className="text-fosforo-dim"> / mín {p.estoqueMinimo}</span>
                <br />
                <span className="text-fosforo-dim">{p.unidadesVendidas} vendido(s)</span>
              </span>
              <span className="glow w-28 text-right text-xl">{brl(p.preco)}</span>
              <button
                className="btn-ghost"
                disabled={apagar.isPending}
                onClick={() => {
                  if (confirm(`Apagar "${p.nome}"?`)) apagar.mutate(p.id)
                }}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
        <ErroBox error={apagar.error} />
      </section>
    </div>
  )
}
