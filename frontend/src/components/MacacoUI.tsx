import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { api, type Produto } from '../api'
import { som } from '../sons'
import { MacacoSVG, type Pose } from './MacacoSVG'

// 🐵 Macaco do Caos (modo de teste automatizado da INTERFACE), com escalada exponencial.
// Um cursor-macaco anda pela tela e dispara eventos reais do DOM nos componentes do app:
// troca de aba, digita valores aleatórios/no limite das regras, escolhe opções e clica em botões.
//
// Escalada: a cada ONDA de 10 ações a pausa entre ações cai 15% (500 ms → piso de 40 ms), os
// valores ficam mais extremos (textos maiores, números gigantes) e, a partir da onda 6, surgem
// "mãos extras" que fazem ações em paralelo sem mover o cursor.
//
// Segurança:
//  - só toca em elementos desta página (botões, inputs e selects dentro de [data-macaco-area]
//    e nas abas marcadas com data-macaco-nav); nunca clica em links, nunca abre janelas;
//  - window.confirm responde "Cancelar" durante a rajada: o macaco não apaga nem estorna nada;
//  - teto de ações por rajada (no máximo 500), nunca infinito; botão Parar sempre visível;
//  - as requisições são as do próprio app (proxy /api → API local); o placar as conta.
//
// Aba em segundo plano: o navegador limita setTimeout em abas escondidas (chega a 1 disparo
// por minuto), o que faria a escalada "travar" sem aviso. Por isso a rajada PAUSA enquanto a aba
// está escondida (visibilitychange) e o tempo pausado não entra no tempo total.

type Placar = { acoes: number; ok: number; r400: number; r404: number; r500: number; outros: number; compras: number }
const zero: Placar = { acoes: 0, ok: 0, r400: 0, r404: 0, r500: 0, outros: 0, compras: 0 }

// Compra limpa: o caos puro quase nunca fecha uma compra (carrinho vazio, sem saldo...), e só uma
// compra finalizada publica evento no RabbitMQ. A cada COMPRA_A_CADA voltas o macaco faz o fluxo
// completo e válido, com um jogador e uma mídia só dele (não mexe nos dados da demo).
const COMPRA_A_CADA = 5
const PRODUTO_MACACO = '🐵 Banana Kart: Edição do Caos'

type Efeito = { id: number; tipo: 'rastro' | 'confete' | 'raiva' | 'fumaca'; x: number; y: number; atraso?: number; emoji?: string }

const POR_ONDA = 10
const PAUSA_INICIAL = 500 // média de 300-700 ms
const FATOR = 0.85
const PISO = 40

const ondaDe = (acoes: number) => 1 + Math.floor(acoes / POR_ONDA)
const pausaDa = (onda: number) => Math.max(PISO, Math.round(PAUSA_INICIAL * FATOR ** (onda - 1)))
const maosExtras = (onda: number) => (onda < 6 ? 0 : Math.min(3, 1 + Math.floor((onda - 6) / 4)))

const rnd = (n: number) => Math.floor(Math.random() * n)
const pick = <T,>(xs: T[]) => xs[rnd(xs.length)]

const CARACTERES = 'abcXYZ019 !?#%&*()[]{}<>/\\|~^`´çãéü🐵🍌💥ñ€ÆØ漢字'
const lixo = (n: number) => Array.from({ length: n }, () => pick([...CARACTERES])).join('')

// Quanto maior a onda, mais chance de sair um valor extremo.
function valorNumero(onda: number) {
  const calmos = ['', '-1', '0', '1', '1', '2', '3', '5', '12.345']
  const extremos = [
    `-${10 ** Math.min(onda, 15)}`,
    `${10 ** Math.min(onda, 15)}`,
    '99999',
    '0.0000001',
    String(Number.MAX_SAFE_INTEGER),
    '1e308',
    '-0',
    `${onda}${'9'.repeat(Math.min(onda * 2, 40))}`,
  ]
  return Math.random() < Math.min(0.85, 0.15 + onda * 0.07) ? pick(extremos) : pick(calmos)
}
function valorTexto(onda: number) {
  const calmos = [
    '',
    '   ',
    `🐵 Banana Kart ${rnd(999)}`,
    `🐵 Fita Macaca ${rnd(99)}: O Cipó Perdido`,
    '🐵-sem-arroba',
    `macaco${rnd(9999)}@caos.local`,
  ]
  const extremos = [
    'x'.repeat(Math.min(300 * onda, 6000)),
    `🐵 ${lixo(Math.min(20 * onda, 800))}`,
    `🐵${'🍌'.repeat(Math.min(onda * 10, 400))}`,
    `macaco${rnd(99)}@${'a'.repeat(Math.min(onda * 20, 300))}.local`,
    `🐵 '; DROP TABLE produto; --`,
    `🐵 <b>negrito?</b>${lixo(onda)}`,
  ]
  return Math.random() < Math.min(0.85, 0.15 + onda * 0.07) ? pick(extremos) : pick(calmos)
}

function visivel(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && el.offsetParent !== null
}

function candidatos() {
  const area = document.querySelector('[data-macaco-area]')
  const sel = (q: string) =>
    [...(area?.querySelectorAll<HTMLElement>(q) ?? [])].filter((e) => visivel(e) && !(e as HTMLButtonElement).disabled && !e.closest('[data-macaco-ignore]'))
  return {
    abas: [...document.querySelectorAll<HTMLButtonElement>('[data-macaco-nav]')],
    botoes: sel('button'),
    inputs: sel('input') as HTMLInputElement[],
    selects: sel('select') as HTMLSelectElement[],
  }
}

function digitar(el: HTMLInputElement, valor: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(el, valor)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
function escolher(el: HTMLSelectElement) {
  if (el.options.length < 2) return '(vazio)'
  const i = 1 + rnd(el.options.length - 1)
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!
  setter.call(el, el.options[i].value)
  el.dispatchEvent(new Event('change', { bubbles: true }))
  return el.options[i].text
}
const rotulo = (el: HTMLElement) => (el.textContent || el.getAttribute('placeholder') || el.title || el.tagName).trim().slice(0, 40)
const curto = (v: string, n = 24) => `${v.slice(0, n)}${v.length > n ? '…' : ''}`

function mmss(ms: number) {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function MacacoUI({ limite, onFechar }: { limite: number; onFechar: () => void }) {
  const [pos, setPos] = useState({ x: innerWidth / 2, y: innerHeight / 2 })
  const [viagem, setViagem] = useState(350) // duração da transição do cursor (ms)
  const [virado, setVirado] = useState(false)
  const [pose, setPose] = useState<Pose>('parado')
  const [efeitos, setEfeitos] = useState<Efeito[]>([])
  const [placar, setPlacar] = useState(zero)
  const [ultima, setUltima] = useState('Esquentando os braços...')
  const [rodando, setRodando] = useState(true)
  const [pausado, setPausado] = useState(false)
  const [bugs, setBugs] = useState<string[]>([])
  const [resumo, setResumo] = useState<{ onda: number; pausa: number; tempo: number } | null>(null)
  const parar = useRef(false)

  const onda = ondaDe(placar.acoes)
  const pausa = pausaDa(onda)

  useEffect(() => {
    // cancelado: desmontagem deste efeito (StrictMode monta duas vezes em dev);
    // parar.current: botão Parar.
    let cancelado = false
    const ativo = () => !cancelado && !parar.current

    let acoes = 0
    let seq = 0
    let posAtual = { x: innerWidth / 2, y: innerHeight / 2 }
    let travadoAte = 0 // uma reação (comemorar, ficar bravo, cair) segura a pose por um tempinho
    let pausadoMs = 0
    const inicio = performance.now()

    const efeito = (e: Omit<Efeito, 'id'>) => setEfeitos((xs) => [...xs.slice(-40), { ...e, id: ++seq }])
    const mudarPose = (p: Pose) => {
      if (performance.now() >= travadoAte) setPose(p)
    }
    const reagir = (p: Pose, ms: number) => {
      travadoAte = performance.now() + ms
      setPose(p)
    }

    // Espera que respeita o Parar e pausa enquanto a aba estiver escondida.
    const esperarVisivel = async () => {
      if (!document.hidden) return
      const t0 = performance.now()
      setPausado(true)
      await new Promise<void>((ok) => {
        const volta = () => {
          if (!document.hidden || !ativo()) {
            document.removeEventListener('visibilitychange', volta)
            clearInterval(vigia)
            ok()
          }
        }
        document.addEventListener('visibilitychange', volta)
        const vigia = setInterval(volta, 500) // para o Parar funcionar mesmo escondida
      })
      pausadoMs += performance.now() - t0
      setPausado(false)
    }
    const dormir = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

    // Conta as respostas da API enquanto o macaco roda (só as do proxy local /api).
    const fetchOriginal = window.fetch
    const fetchLigado = fetchOriginal.bind(window) // fetch precisa do window como this
    const confirmOriginal = window.confirm
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const res = await fetchLigado(...args)
      const url = String(args[0] instanceof Request ? args[0].url : args[0])
      const metodo = (args[1]?.method ?? (args[0] instanceof Request ? args[0].method : 'GET')).toUpperCase()
      // As telas ficam relendo dados (GET) sozinhas; o placar conta só as escritas que o macaco
      // provocou (POST/PUT/DELETE). Um 500 conta sempre, venha de onde vier.
      if (!cancelado && url.startsWith('/api') && !url.includes('/actuator') && (metodo !== 'GET' || res.status >= 500)) {
        const s = res.status
        setPlacar((p) => ({
          ...p,
          ok: p.ok + (s < 300 ? 1 : 0),
          r400: p.r400 + (s === 400 ? 1 : 0),
          r404: p.r404 + (s === 404 ? 1 : 0),
          r500: p.r500 + (s >= 500 ? 1 : 0),
          outros: p.outros + (s >= 300 && s !== 400 && s !== 404 && s < 500 ? 1 : 0),
        }))
        const { x, y } = posAtual
        const dur = Math.max(250, pausaDa(ondaDe(acoes)) * 1.4)
        if (s >= 500) {
          som.erro()
          reagir('caido', Math.max(900, dur * 2))
          efeito({ tipo: 'fumaca', x, y, emoji: '💨' })
          efeito({ tipo: 'fumaca', x: x + 18, y: y - 10, emoji: '🐛', atraso: 120 })
          setBugs((b) => [`${s} em ${url.replace('/api', '')} (X-Request-Id ${res.headers.get('X-Request-Id') ?? '?'})`, ...b].slice(0, 5))
        } else if (s < 300) {
          reagir('comemorando', dur)
          for (let i = 0; i < 6; i++) efeito({ tipo: 'confete', x, y, emoji: pick(['✓', '🍌', '✦', '★']), atraso: i * 15 })
        } else {
          reagir('bravo', dur)
          efeito({ tipo: 'raiva', x: x + 22, y: y - 18, emoji: '💢' })
        }
      }
      return res
    }
    window.confirm = () => false // nada de apagar/estornar de verdade
    const restaurar = () => {
      window.fetch = fetchOriginal
      window.confirm = confirmOriginal
    }

    // Move o cursor até o elemento, deixando um rastro de poeira/bananas no caminho.
    const mover = async (el: HTMLElement, rapidez: number) => {
      el.scrollIntoView({ block: 'center', behavior: rapidez > 0.6 ? 'smooth' : 'auto' })
      await dormir(Math.max(20, 250 * rapidez))
      const r = el.getBoundingClientRect()
      const alvo = { x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 }
      const tempo = Math.max(70, Math.round(350 * rapidez))
      const de = posAtual
      setVirado(alvo.x < de.x)
      mudarPose('andando')
      setViagem(tempo)
      setPos(alvo)
      posAtual = alvo
      const passos = 4
      for (let i = 1; i <= passos; i++) {
        const t = i / (passos + 1)
        efeito({ tipo: 'rastro', x: de.x + (alvo.x - de.x) * t, y: de.y + (alvo.y - de.y) * t + 24, emoji: pick(['·', '•', '🍌', '·']), atraso: tempo * t })
      }
      await dormir(tempo + 30)
      if (!ativo()) throw new Error('parado') // Parar vale mesmo no meio do movimento
      mudarPose('apontando')
      el.classList.add('macaco-alvo')
      setTimeout(() => el.classList.remove('macaco-alvo'), Math.max(150, 500 * rapidez))
    }

    // Uma ação: com cursor (anda até o alvo) ou de uma "mão extra" (direto, sem andar).
    const agir = async (onda: number, comCursor: boolean) => {
      const c = candidatos()
      const rapidez = pausaDa(onda) / PAUSA_INICIAL
      const ir = async (el: HTMLElement) => {
        if (comCursor) await mover(el, rapidez)
        else {
          el.classList.add('macaco-alvo')
          setTimeout(() => el.classList.remove('macaco-alvo'), 200)
        }
      }
      const extra = comCursor ? '' : '🐒 '
      const sorteio = Math.random()
      if (sorteio < 0.18 && c.abas.length && comCursor) {
        const aba = pick(c.abas)
        await ir(aba)
        aba.click()
        setUltima(`🗂 abriu a aba ${rotulo(aba)}`)
      } else if (sorteio < 0.55 && c.inputs.length) {
        const el = pick(c.inputs)
        const v = el.type === 'number' ? valorNumero(onda) : valorTexto(onda)
        await ir(el)
        digitar(el, v)
        setUltima(`${extra}⌨ digitou "${curto(v)}" (${v.length} car.) em ${rotulo(el)}`)
        // Combo: metade das vezes já envia o formulário do campo que acabou de bagunçar.
        const envio = el.closest('form')?.querySelector<HTMLButtonElement>('button:not([type="button"])')
        if (envio && !envio.disabled && Math.random() < 0.5) {
          await dormir(Math.max(20, 250 * rapidez))
          await ir(envio)
          envio.click()
          if (comCursor) som.clique()
          setUltima(`${extra}⌨ + 👆 digitou "${curto(v, 16)}" e enviou: "${rotulo(envio)}"`)
        }
      } else if (sorteio < 0.68 && c.selects.length) {
        const el = pick(c.selects)
        await ir(el)
        setUltima(`${extra}☰ escolheu ${escolher(el).slice(0, 40)}`)
      } else if (c.botoes.length) {
        // Prefere os botões de ação principais (.btn: cadastrar, pegar item, finalizar compra...).
        const principais = c.botoes.filter((b) => b.classList.contains('btn'))
        const el = principais.length && Math.random() < 0.65 ? pick(principais) : pick(c.botoes)
        await ir(el)
        el.click()
        if (comCursor) som.clique()
        setUltima(`${extra}👆 clicou em "${rotulo(el)}"`)
      }
    }

    let comprador: number | null = null
    let produto: Produto | null = null
    let comprasReais = 0
    const compraLimpa = async () => {
      mudarPose('apontando')
      setUltima('🛒 compra limpa: separando a mídia...')
      try {
        if (!produto || produto.estoque < 1) {
          const ps = await api.listarProdutos()
          produto =
            ps.find((p) => p.nome === PRODUTO_MACACO && p.estoque > 0) ??
            (await api.criarProduto({ nome: PRODUTO_MACACO, preco: 9.9, estoque: 500, estoqueMinimo: 2 }))
        }
        if (comprador == null)
          comprador = (await api.criarCliente({ nome: '🐵 Macaco Comprador', email: `macaco.comprador.${Date.now()}@caos.local` })).id
        await api.carregarSaldo(comprador, produto.preco)
        const carrinho = await api.abrirCarrinho(comprador)
        await api.adicionarItem(carrinho.id, produto.id, 1)
        const compra = await api.finalizarCompra(carrinho.id)
        produto = { ...produto, estoque: produto.estoque - 1 }
        comprasReais++
        setPlacar((p) => ({ ...p, compras: comprasReais }))
        som.moeda()
        setUltima(`🛒 compra limpa #${comprasReais}: recibo #${compra.id} → evento no RabbitMQ`)
      } catch (e) {
        setUltima(`🛒 compra limpa falhou: ${e instanceof Error ? e.message : String(e)}`.slice(0, 120))
      }
    }

    const loop = async () => {
      som.powerUp()
      let ondaAnterior = 1
      let volta = 0
      while (acoes < limite && ativo()) {
        await esperarVisivel()
        if (!ativo()) break
        const onda = ondaDe(acoes)
        if (onda > ondaAnterior) {
          ondaAnterior = onda
          som.powerUp()
        }
        const extras = Math.min(maosExtras(onda), limite - acoes - 1)
        volta++
        const principal = volta % COMPRA_A_CADA === 0 ? compraLimpa() : agir(onda, true)
        const tarefas = [principal, ...Array.from({ length: Math.max(0, extras) }, () => agir(onda, false))]
        const resultados = await Promise.allSettled(tarefas)
        if (resultados.some((r) => r.status === 'rejected') && ativo()) setUltima('🙈 tropeçou e seguiu em frente')
        acoes += tarefas.length
        setPlacar((p) => ({ ...p, acoes }))
        const base = pausaDa(onda)
        await dormir(base * (0.6 + Math.random() * 0.8)) // onda 1: 300-700 ms
        mudarPose('parado')
      }
      // Uma execução cancelada (StrictMode) já foi restaurada no cleanup e não pode
      // desfazer o wrapper da execução atual.
      if (cancelado) return
      restaurar() // confirm e fetch voltam ao normal assim que a rajada acaba
      const ondaFinal = ondaDe(Math.max(0, acoes - 1))
      setResumo({ onda: ondaFinal, pausa: pausaDa(ondaFinal), tempo: performance.now() - inicio - pausadoMs })
      setRodando(false)
      setPose('parado')
      setUltima(parar.current ? 'Parado por você.' : `Fim da rajada: ${acoes} ações.`)
    }
    loop()

    return () => {
      cancelado = true
      restaurar()
    }
  }, [limite])

  const tratados = placar.r400 + placar.r404
  const extras = maosExtras(onda)

  return (
    <>
      {/* efeitos: rastro, confete, raiva e fumaça (só transform/opacity, somem sozinhos) */}
      <div className="pointer-events-none fixed inset-0 z-[69]" aria-hidden>
        {efeitos.map((e) => (
          <span
            key={e.id}
            className={`mc-fx mc-fx-${e.tipo}`}
            style={
              {
                transform: `translate3d(${e.x}px, ${e.y}px, 0)`,
                '--dx': `${rnd(70) - 35}px`,
                '--dy': `${-20 - rnd(40)}px`,
              } as CSSProperties
            }
            onAnimationEnd={() => setEfeitos((xs) => xs.filter((x) => x.id !== e.id))}
          >
            <span style={{ animationDelay: `${e.atraso ?? 0}ms` }}>{e.emoji}</span>
          </span>
        ))}
      </div>

      {rodando && (
        <div
          className="macaco-cursor pointer-events-none fixed left-0 top-0 z-[70]"
          style={{ transform: `translate3d(${pos.x - 24}px, ${pos.y - 14}px, 0)`, transitionDuration: `${viagem}ms` }}
        >
          <div style={{ transform: virado ? 'scaleX(-1)' : undefined }}>
            <MacacoSVG pose={pose} className="h-16 w-16 drop-shadow-[0_0_6px_#ff2bd6]" />
          </div>
        </div>
      )}

      <div data-macaco-ignore className="fixed bottom-4 right-4 z-[60] w-80 border-2 border-magenta bg-black/95 p-3 shadow-[0_0_20px_rgba(255,43,214,0.5)]">
        <div className="mb-2 flex items-center gap-2">
          <MacacoSVG pose={rodando ? pose : placar.r500 ? 'caido' : 'comemorando'} className="h-12 w-12" />
          <div className="flex-1">
            <p className="font-pixel text-sm text-magenta">MACACO DO CAOS</p>
            <p className="text-sm text-ambar">Modo de teste automatizado da interface</p>
          </div>
        </div>
        {rodando && (
          <p className={`font-pixel text-sm ${onda >= 10 ? 'blink text-[#ff3d3d]' : onda >= 5 ? 'text-ambar' : 'text-fosforo'}`}>
            🌊 Onda {onda} · {pausa}ms entre ações{extras ? ` · 🐒×${extras + 1}` : ''}
          </p>
        )}
        <div className="my-2 h-2 border border-fosforo-dim">
          <div className="h-full bg-magenta" style={{ width: `${Math.min(100, (placar.acoes / limite) * 100)}%` }} />
        </div>
        <p className="text-lg">
          {placar.acoes}/{limite} ações · <span className="text-fosforo">{placar.ok} sucesso</span>
        </p>
        <p className="text-lg">
          <span className="text-ambar">{tratados} barrados (400/404)</span> ·{' '}
          <span className={placar.r500 ? 'blink text-[#ff3d3d]' : 'text-fosforo'}>{placar.r500} erros 500</span>
        </p>
        <p className="text-lg text-magenta">🛒 {placar.compras} compras reais → {placar.compras} eventos no RabbitMQ</p>
        {pausado && <p className="blink text-base text-ambar">⏸ Aba em segundo plano: rajada pausada até você voltar.</p>}
        <p className="mt-1 min-h-[2.5rem] break-all text-base leading-tight text-fosforo-dim">{ultima}</p>
        {bugs.length > 0 && (
          <div className="alerta-flash mt-1 border border-[#ff3d3d] p-1 text-sm text-[#ff3d3d]">
            🐛 BUG REAL: {bugs[0]}
          </div>
        )}
        {!rodando && resumo && (
          <div className="mt-2 border border-fosforo-dim p-2 text-base leading-snug">
            <p className="font-pixel text-sm text-magenta">RESUMO DA RAJADA</p>
            <p>🌊 Onda máxima: {resumo.onda} ({resumo.pausa}ms entre ações)</p>
            <p>🐵 Ações: {placar.acoes} em {mmss(resumo.tempo)}</p>
            <p>
              2xx: {placar.ok} · 400: {placar.r400} · 404: {placar.r404} · 500: {placar.r500}
              {placar.outros ? ` · outros: ${placar.outros}` : ''}
            </p>
            <p className="text-magenta">🛒 Compras reais (eventos RabbitMQ): {placar.compras}</p>
            <p className={placar.r500 ? 'text-[#ff3d3d]' : 'text-fosforo'}>
              {placar.r500 ? '🐛 O macaco achou erro 500!' : '🏆 A API aguentou: nenhum erro 500.'}
            </p>
          </div>
        )}
        {rodando ? (
          <button className="btn mt-2 w-full !border-ambar !bg-ambar !text-black" onClick={() => { parar.current = true; som.clique() }}>
            ■ Parar
          </button>
        ) : (
          <button className="btn mt-2 w-full" onClick={onFechar}>
            Fechar placar
          </button>
        )}
      </div>
    </>
  )
}
