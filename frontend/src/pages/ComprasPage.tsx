import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, brl } from '../api'
import { ErroBox } from '../components/ErroBox'
import { som } from '../sons'

export function ComprasPage() {
  const qc = useQueryClient()
  const compras = useQuery({ queryKey: ['compras'], queryFn: () => api.listarCompras() })

  const estornar = useMutation({
    mutationFn: api.estornarCompra,
    onSuccess: () => {
      som.erro()
      qc.invalidateQueries({ queryKey: ['compras'] })
      qc.invalidateQueries({ queryKey: ['produtos'] })
      qc.invalidateQueries({ queryKey: ['clientes'] })
    },
  })

  return (
    <section className="card">
      <h2 className="titulo">✉ Recibos (high scores)</h2>
      {compras.isLoading && <p className="blink">CARREGANDO...</p>}
      <ErroBox error={compras.error} />
      <ErroBox error={estornar.error} />
      {compras.data?.length === 0 && <p className="text-fosforo-dim">Nenhuma compra ainda. Vá ao Inventário!</p>}
      <ul className="space-y-3">
        {compras.data?.map((c) => (
          <li
            key={c.id}
            className={`border-2 border-dashed p-3 ${c.estornada ? 'border-fosforo-dim/40 opacity-60' : 'border-fosforo-dim'}`}
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-pixel text-sm text-ambar">#{String(c.id).padStart(3, '0')}</span>
              <span className="flex-1 text-xl">
                {c.clienteNome} <span className="text-fosforo-dim">· {c.dataCompra}</span>
              </span>
              {c.estornada && <span className="badge border-magenta text-magenta">Estornada</span>}
              <span className={`glow text-xl ${c.estornada ? 'line-through' : ''}`}>{brl(c.valorTotal)}</span>
              {!c.estornada && (
                <button
                  className="btn-ghost"
                  disabled={estornar.isPending}
                  title="Devolve o saldo e o estoque"
                  onClick={() => {
                    if (confirm(`Estornar a compra #${c.id}? O saldo e o estoque voltam.`)) estornar.mutate(c.id)
                  }}
                >
                  ↺ Estornar
                </button>
              )}
            </div>
            <ul className="mt-1 pl-8 text-lg text-fosforo-dim">
              {c.itens.map((i) => (
                <li key={i.produtoId}>
                  {i.quantidade}x {i.produtoNome} · {brl(i.subtotal)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
