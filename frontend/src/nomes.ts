// Gerador de nomes de jogos FICTÍCIOS (inventados, sem marcas ou personagens reais),
// usado pelo botão de dado no cadastro de produto.

const midias = ['Cartucho', 'Fita', 'CD', 'Disco', 'Cartão de memória']
const herois = ['Pixel Knight', 'Capitão Byte', 'Turbo Lagarto', 'Ninja de Silício', 'Mago do Bit', 'Robô Sucata', 'Raposa Vetorial', 'Astronauta 8-bit']
const subtitulos = ['A Masmorra Infinita', 'Fúria no Asteroide', 'O Castelo de Polígonos', 'Corrida na Lua Neon', 'A Vingança do Sprite', 'Tempestade de Bits', 'Arena dos 16 bits', 'O Último Checkpoint']

const sortear = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]

export function nomeFicticio() {
  return `${sortear(midias)} - ${sortear(herois)}: ${sortear(subtitulos)}`
}
