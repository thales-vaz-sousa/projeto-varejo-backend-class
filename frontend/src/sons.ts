// Efeitos sonoros 8-bit gerados na hora com Web Audio (nenhum arquivo de áudio de terceiros).

let ctx: AudioContext | null = null
let mudo = localStorage.getItem('gamestore.mudo') === '1'

export const estaMudo = () => mudo
export function alternarMudo() {
  mudo = !mudo
  localStorage.setItem('gamestore.mudo', mudo ? '1' : '0')
  return mudo
}

function tocar(notas: [freq: number, dur: number][], tipo: OscillatorType = 'square') {
  if (mudo) return
  ctx ??= new AudioContext()
  let t = ctx.currentTime
  for (const [freq, dur] of notas) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = tipo
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.06, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + dur)
    t += dur
  }
}

export const som = {
  clique: () => tocar([[880, 0.04]]),
  moeda: () => tocar([[988, 0.07], [1319, 0.25]]),
  item: () => tocar([[523, 0.06], [659, 0.06], [784, 0.12]]),
  erro: () => tocar([[220, 0.12], [165, 0.25]], 'sawtooth'),
  vitoria: () => tocar([[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.3]]),
  powerUp: () => tocar([[262, 0.05], [330, 0.05], [392, 0.05], [523, 0.05], [659, 0.05], [784, 0.2]]),
}
