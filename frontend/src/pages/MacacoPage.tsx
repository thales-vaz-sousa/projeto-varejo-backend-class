import { useState } from 'react'
import { MacacoSVG } from '../components/MacacoSVG'

// Página de controle do Macaco do Caos. A rajada em si roda no MacacoUI (montado no App),
// para continuar viva enquanto o macaco troca de aba.

export function MacacoPage({ onSoltar, rodando }: { onSoltar: (limite: number) => void; rodando: boolean }) {
  const [limite, setLimite] = useState(300)
  return (
    <div data-macaco-ignore className="grid gap-6 md:grid-cols-[320px_1fr]">
      <div className="card flex flex-col items-center gap-4">
        <h2 className="titulo self-start">🐵 Macaco do Caos</h2>
        <MacacoSVG pose="parado" className="h-40 w-40" />
        <div className="flex w-full gap-1">
          {[50, 150, 300, 500].map((q) => (
            <button
              key={q}
              disabled={rodando}
              className={`btn-ghost flex-1 ${limite === q ? 'border-magenta text-magenta' : ''}`}
              onClick={() => setLimite(q)}
            >
              {q} ações
            </button>
          ))}
        </div>
        <button className="btn w-full" disabled={rodando} onClick={() => onSoltar(limite)}>
          {rodando ? 'O macaco está solto!' : 'Soltar o macaco'}
        </button>
      </div>

      <div className="card space-y-3 text-xl">
        <div className="border-2 border-dashed border-ambar p-3 text-lg text-ambar">
          ⚠ MODO DE TESTE AUTOMATIZADO: o macaco usa a própria interface, que só conversa com a API local
          deste projeto (proxy <code>/api</code> → localhost:8080). Máximo de 500 ações por rajada (nunca
          infinito). Deixe esta aba na frente: se ela for para segundo plano, a rajada pausa até você voltar.
        </div>
        <p>
          <b className="text-magenta">Escalada exponencial:</b> começa com 300 a 700 ms entre as ações e, a cada{' '}
          <b>onda</b> de 10 ações, fica 15% mais rápido, até o piso de 40 ms. Os valores enlouquecem junto (textos de
          milhares de caracteres, números com 15 dígitos) e, a partir da onda 6, aparecem 🐒 mãos extras fazendo ações
          em paralelo.
        </p>
        <p>
          Ao soltar, um macaquinho assume o cursor e sai mexendo na loja <b className="text-magenta">de verdade</b>:
        </p>
        <ul className="list-['▸_'] space-y-1 pl-6">
          <li>troca de aba (Prateleira, Jogadores, Inventário, Recibos, Ao Vivo);</li>
          <li>digita valores aleatórios e no limite das regras: campos em branco, preço negativo, 99999 unidades, e-mail sem arroba, título com 300 letras;</li>
          <li>escolhe opções nos selects e clica nos botões: cadastrar, pegar item, finalizar compra, + créditos...</li>
        </ul>
        <p>
          O placar flutuante conta as respostas da API: <span className="text-fosforo">sucesso</span>,{' '}
          <span className="text-ambar">barradas com 400/404</span> (R1, R2, R3 e validação funcionando) e{' '}
          <span className="text-[#ff3d3d]">erros 500</span>, que seriam bugs reais.
        </p>
        <p className="text-lg text-fosforo-dim">
          Seguranças: o macaco nunca clica em links nem abre janelas. Toda pergunta de confirmação (apagar, estornar) é
          respondida com "Cancelar", e o botão <b>■ Parar</b> fica sempre visível no canto da tela. Os dados que ele
          cadastrar no banco local aparecem com 🐵 ou "macaco" no nome.
        </p>
      </div>
    </div>
  )
}
