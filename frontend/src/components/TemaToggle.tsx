import { useEffect, useState } from 'react'
import { som } from '../sons'

// Alterna entre o tema escuro (CRT verde-fósforo, bom para sala escura/projetor) e o claro
// (papel creme). O tema fica em data-theme no <html> e é lembrado no localStorage; o index.html
// aplica o tema salvo antes da primeira pintura, para não piscar.
// Montado no main.tsx, fora das rotas, para aparecer em todas as páginas.

export type Tema = 'dark' | 'light'
const CHAVE = 'gamestore.tema'

function temaSalvo(): Tema {
  return localStorage.getItem(CHAVE) === 'light' ? 'light' : 'dark'
}

export function TemaToggle() {
  const [tema, setTema] = useState<Tema>(temaSalvo)

  useEffect(() => {
    document.documentElement.dataset.theme = tema
    localStorage.setItem(CHAVE, tema)
  }, [tema])

  const proximo: Tema = tema === 'dark' ? 'light' : 'dark'
  return (
    <button
      data-macaco-ignore
      className="tema-toggle btn-ghost"
      title={`Mudar para o tema ${proximo === 'light' ? 'claro' : 'escuro'}`}
      aria-label={`Tema atual: ${tema === 'dark' ? 'escuro' : 'claro'}. Clique para trocar.`}
      onClick={() => {
        som.clique()
        setTema(proximo)
      }}
    >
      {tema === 'dark' ? '☀ Claro' : '☾ Escuro'}
    </button>
  )
}
