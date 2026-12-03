import { FeedTerminal, useFeedEventos } from '../components/FeedRabbit'

// /telao: só o feed do RabbitMQ, ocupando a tela inteira, para projetar num segundo monitor
// enquanto o Macaco do Caos roda em outra aba. Sem cabeçalho, sem abas, sem som.
export function TelaoPage() {
  const { eventos, online } = useFeedEventos()
  const contar = (...tipos: string[]) => eventos.filter((e) => tipos.includes(e.tipo)).length

  return (
    <div className="flex h-screen flex-col gap-3 p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="glow font-pixel text-2xl">
          📡 <span className="text-magenta">RabbitMQ</span> ao vivo · exchange gamestore.eventos → fila gamestore.compras
        </h1>
        <div className="flex items-center gap-4 text-xl">
          <span className="text-[#00e5ff]">publicados {contar('publicado')}</span>
          <span className="text-fosforo">processados {contar('processado', 'estorno')}</span>
          <span className="text-ambar">barradas {contar('recusada')}</span>
          <span className="text-magenta">alertas {contar('alerta')}</span>
          <span className="flex items-center gap-2">
            <span className={`blink inline-block h-3 w-3 rounded-full ${online === false ? 'bg-[#ff3d3d]' : 'bg-magenta'}`} />
            {online === false ? 'SEM CONEXÃO' : 'AO VIVO'}
          </span>
        </div>
      </header>
      <FeedTerminal eventos={eventos} online={online} className="min-h-0 flex-1 text-2xl" />
      <p className="text-center text-base text-fosforo-dim">
        Contagem e lista dos últimos 300 eventos guardados na API (GET /eventos). Pode abrir quantas abas quiser: todas veem o mesmo feed.
      </p>
    </div>
  )
}
