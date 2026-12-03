import type { Produto } from '../api'

/** Selos de prateleira calculados a partir do estoque, das vendas e do preço. */
export function Badges({ p, topVendas = false }: { p: Produto; topVendas?: boolean }) {
  const selos: { txt: string; cls: string }[] = []
  if (topVendas) selos.push({ txt: '★ Top vendas', cls: 'border-ambar text-ambar' })
  if (p.estoque === 0) selos.push({ txt: 'Esgotado', cls: 'border-magenta text-magenta' })
  else if (p.estoque === 1) selos.push({ txt: 'Última unidade', cls: 'border-ambar text-ambar blink' })
  else if (p.estoque <= 3) selos.push({ txt: 'Raro', cls: 'border-ambar text-ambar' })
  if (p.precisaReposicao) selos.push({ txt: '⚠ Repor estoque', cls: 'border-magenta text-magenta blink' })
  if (p.preco >= 200) selos.push({ txt: 'Edição limitada', cls: 'border-magenta text-magenta' })
  if (p.preco < 30) selos.push({ txt: 'Promo', cls: 'border-fosforo text-fosforo' })
  return (
    <span className="flex flex-wrap gap-1">
      {selos.map((s) => (
        <span key={s.txt} className={`badge ${s.cls}`}>
          {s.txt}
        </span>
      ))}
    </span>
  )
}

/** Nível do jogador pelo saldo, só para diversão. */
export function nivel(saldo: number) {
  if (saldo >= 1000) return { txt: 'LENDÁRIO', cls: 'text-magenta' }
  if (saldo >= 300) return { txt: 'VETERANO', cls: 'text-ambar' }
  if (saldo > 0) return { txt: 'APRENDIZ', cls: 'text-fosforo' }
  return { txt: 'NOOB', cls: 'text-fosforo-dim' }
}
