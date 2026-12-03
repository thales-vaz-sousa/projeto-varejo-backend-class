import { useEffect, useRef, useState } from 'react'
import { som } from '../sons'
import { MacacoSVG } from './MacacoSVG'

// 🐵 Macaco do Caos (modo de teste automatizado da INTERFACE).
// Um cursor-macaco anda pela tela e dispara eventos reais do DOM nos componentes do app:
// troca de aba, digita valores aleatórios/no limite das regras, escolhe opções e clica em botões.
// Segurança:
//  - só toca em elementos desta página (botões, inputs e selects dentro de [data-macaco-area]
//    e nas abas marcadas com data-macaco-nav); nunca clica em links, nunca abre janelas;
//  - window.confirm responde "Cancelar" durante a rajada: o macaco não apaga nem estorna nada;
//  - teto de ações por rajada e pausa de 300-700 ms entre elas; botão Parar sempre visível;
//  - as requisições são as do próprio app (proxy /api → API local); o placar as conta.

type Placar = { acoes: number; ok: number; r400: number; r404: number; r500: number; outros: number }
const zero: Placar = { acoes: 0, ok: 0, r400: 0, r404: 0, r500: 0, outros: 0 }

const rnd = (n: number) => Math.floor(Math.random() * n)
const pick = <T,>(xs: T[]) => xs[rnd(xs.length)]
const dormir = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

const valoresNumero = ['', '-1', '-50', '0', '1', '1', '2', '3', '5', '99999', '0.001', '12.345']
const valoresTexto = () => [
  '',
  '   ',
  `🐵 Banana Kart ${rnd(999)}`,
  `🐵 Fita Macaca ${rnd(99)}: O Cipó Perdido`,
  'x'.repeat(300),
  '🐵-sem-arroba',
  `macaco${rnd(9999)}@caos.local`,
  '🐵🍌🍌',
]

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

export function MacacoUI({ limite, onFechar }: { limite: number; onFechar: () => void }) {
  const [pos, setPos] = useState({ x: innerWidth / 2, y: innerHeight / 2 })
  const [placar, setPlacar] = useState(zero)
  const [ultima, setUltima] = useState('Esquentando os braços...')
  const [rodando, setRodando] = useState(true)
  const [bugs, setBugs] = useState<string[]>([])
  const parar = useRef(false)

  useEffect(() => {
    // cancelado: desmontagem deste efeito (StrictMode monta duas vezes em dev);
    // parar.current: botão Parar.
    let cancelado = false
    const ativo = () => !cancelado && !parar.current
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
      if (url.startsWith('/api') && !url.includes('/actuator') && (metodo !== 'GET' || res.status >= 500)) {
        const s = res.status
        setPlacar((p) => ({
          ...p,
          ok: p.ok + (s < 300 ? 1 : 0),
          r400: p.r400 + (s === 400 ? 1 : 0),
          r404: p.r404 + (s === 404 ? 1 : 0),
          r500: p.r500 + (s >= 500 ? 1 : 0),
          outros: p.outros + (s >= 300 && s !== 400 && s !== 404 && s < 500 ? 1 : 0),
        }))
        if (s >= 500) {
          som.erro()
          setBugs((b) => [`${s} em ${url.replace('/api', '')} (X-Request-Id ${res.headers.get('X-Request-Id') ?? '?'})`, ...b].slice(0, 5))
        }
      }
      return res
    }
    window.confirm = () => false // nada de apagar/estornar de verdade
    const restaurar = () => {
      window.fetch = fetchOriginal
      window.confirm = confirmOriginal
    }

    const mover = async (el: HTMLElement) => {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      await dormir(250)
      const r = el.getBoundingClientRect()
      setPos({ x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 })
      await dormir(380)
      if (!ativo()) throw new Error('parado') // Parar vale mesmo no meio do movimento
      el.classList.add('macaco-alvo')
      setTimeout(() => el.classList.remove('macaco-alvo'), 500)
    }

    const loop = async () => {
      som.powerUp()
      for (let n = 1; n <= limite && ativo(); n++) {
        const c = candidatos()
        const sorteio = Math.random()
        try {
          if (sorteio < 0.18 && c.abas.length) {
            const aba = pick(c.abas)
            await mover(aba)
            aba.click()
            setUltima(`🗂 abriu a aba ${rotulo(aba)}`)
          } else if (sorteio < 0.55 && c.inputs.length) {
            const el = pick(c.inputs)
            const v = el.type === 'number' ? pick(valoresNumero) : pick(valoresTexto())
            await mover(el)
            digitar(el, v)
            setUltima(`⌨ digitou "${v.slice(0, 24)}${v.length > 24 ? '…' : ''}" em ${rotulo(el)}`)
            // Combo: metade das vezes já envia o formulário do campo que acabou de bagunçar.
            const envio = el.closest('form')?.querySelector<HTMLButtonElement>('button:not([type="button"])')
            if (envio && !envio.disabled && Math.random() < 0.5) {
              await dormir(250)
              await mover(envio)
              envio.click()
              som.clique()
              setUltima(`⌨ + 👆 digitou "${v.slice(0, 16)}" e enviou: "${rotulo(envio)}"`)
            }
          } else if (sorteio < 0.68 && c.selects.length) {
            const el = pick(c.selects)
            await mover(el)
            setUltima(`☰ escolheu ${escolher(el).slice(0, 40)}`)
          } else if (c.botoes.length) {
            // Prefere os botões de ação principais (.btn: cadastrar, pegar item, finalizar compra...).
            const principais = c.botoes.filter((b) => b.classList.contains('btn'))
            const el = principais.length && Math.random() < 0.65 ? pick(principais) : pick(c.botoes)
            await mover(el)
            el.click()
            som.clique()
            setUltima(`👆 clicou em "${rotulo(el)}"`)
          }
        } catch {
          setUltima('🙈 tropeçou e seguiu em frente')
        }
        setPlacar((p) => ({ ...p, acoes: n }))
        await dormir(300 + rnd(400))
      }
      // Uma execução cancelada (StrictMode) já foi restaurada no cleanup e não pode
      // desfazer o wrapper da execução atual.
      if (cancelado) return
      restaurar() // confirm e fetch voltam ao normal assim que a rajada acaba
      setRodando(false)
      setUltima(parar.current ? 'Parado por você.' : `Fim da rajada: ${limite} ações.`)
    }
    loop()

    return () => {
      cancelado = true
      restaurar()
    }
  }, [limite])

  const tratados = placar.r400 + placar.r404

  return (
    <>
      {rodando && (
        <div className="macaco-cursor pointer-events-none fixed z-[70]" style={{ left: pos.x - 18, top: pos.y - 10 }}>
          <MacacoSVG agitado className="h-12 w-12 drop-shadow-[0_0_6px_#ff2bd6]" />
        </div>
      )}
      <div data-macaco-ignore className="fixed bottom-4 right-4 z-[60] w-80 border-2 border-magenta bg-black/95 p-3 shadow-[0_0_20px_rgba(255,43,214,0.5)]">
        <div className="mb-2 flex items-center gap-2">
          <MacacoSVG agitado={rodando} className="h-10 w-10" />
          <div className="flex-1">
            <p className="font-pixel text-sm text-magenta">MACACO DO CAOS</p>
            <p className="text-sm text-ambar">Modo de teste automatizado da interface</p>
          </div>
        </div>
        <div className="mb-2 h-2 border border-fosforo-dim">
          <div className="h-full bg-magenta" style={{ width: `${(placar.acoes / limite) * 100}%` }} />
        </div>
        <p className="text-lg">
          {placar.acoes}/{limite} ações · <span className="text-fosforo">{placar.ok} sucesso</span>
        </p>
        <p className="text-lg">
          <span className="text-ambar">{tratados} barrados (400/404)</span> ·{' '}
          <span className={placar.r500 ? 'blink text-[#ff3d3d]' : 'text-fosforo'}>{placar.r500} erros 500</span>
        </p>
        <p className="mt-1 min-h-[2.5rem] text-base leading-tight text-fosforo-dim">{ultima}</p>
        {bugs.length > 0 && (
          <div className="alerta-flash mt-1 border border-[#ff3d3d] p-1 text-sm text-[#ff3d3d]">
            🐛 BUG REAL: {bugs[0]}
          </div>
        )}
        {!rodando && (
          <p className={`mt-1 text-base ${placar.r500 ? 'text-[#ff3d3d]' : 'text-fosforo'}`}>
            {placar.r500 ? '🐛 O macaco achou erro 500!' : '🏆 A API aguentou: nenhum erro 500.'}
          </p>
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
