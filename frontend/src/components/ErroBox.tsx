import { useEffect } from 'react'
import { ApiError } from '../api'
import { som } from '../sons'

/** Mostra o ErroDTO da API (mensagem + lista de campos) no estilo tela de GAME OVER. */
export function ErroBox({ error }: { error: unknown }) {
  useEffect(() => {
    if (error) som.erro()
  }, [error])
  if (!error) return null
  const body = error instanceof ApiError ? error.body : null
  const mensagem = body?.mensagem ?? (error instanceof Error ? error.message : String(error))
  const regra = /^(R\d):/.exec(mensagem)?.[1]
  return (
    <div className="mt-3 border-2 border-magenta bg-magenta/10 p-3 text-lg text-magenta">
      <div className="mb-1 flex items-center gap-2 font-pixel text-sm">
        <span className="glow">{body?.status === 0 ? 'SEM SINAL' : 'GAME OVER'}</span>
        {body && body.status > 0 && <span>· {body.status}</span>}
        {regra && <span className="badge border-ambar text-ambar">REGRA {regra}</span>}
      </div>
      <p className="leading-tight">{mensagem}</p>
      {body && body.campos.length > 0 && (
        <ul className="mt-2 list-['>_'] pl-5">
          {body.campos.map((c) => (
            <li key={c.campo}>
              <span className="text-ambar">{c.campo}</span>: {c.mensagem}
            </li>
          ))}
        </ul>
      )}
      <p className="blink mt-2 font-pixel text-xs">CONTINUE? CORRIJA E TENTE DE NOVO</p>
    </div>
  )
}
