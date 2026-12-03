// Gerador de nomes de jogos FICTÍCIOS, com "cara de clássico" mas inventados:
// nenhuma marca, franquia ou personagem real. Usado pelo botão 🎲 do cadastro.

const midias = ['Cartucho', 'Cartucho', 'Fita', 'CD', 'Disco']

const herois = [
  'Pixel Knight', 'Capitão Byte', 'Turbo Lagarto', 'Ninja de Silício', 'Mago do Bit',
  'Robô Sucata', 'Raposa Vetorial', 'Astronauta 8-bit', 'Super Encanador Quântico', 'Ouriço Elétrico',
  'Detetive Disquete', 'Princesa Polígono', 'Barão do Joystick', 'Gato Cyberpunk', 'Dragão de Lata',
  'Esquadrão Fliperama', 'Lutador de Rua Imaginária', 'Pinguim Kart', 'Coruja Laser', 'Golem de Pixels',
  'Cavaleiro do Cursor', 'Agente Checkpoint', 'Tartaruga Turbo', 'Bruxa do Bug', 'Mestre Combo',
]

const subtitulos = [
  'A Masmorra Infinita', 'Fúria no Asteroide', 'O Castelo de Polígonos', 'Corrida na Lua Neon',
  'A Vingança do Sprite', 'Tempestade de Bits', 'Arena dos 16 bits', 'O Último Checkpoint',
  'Fuga do Planeta Glitch', 'O Reino do Cartucho Soprado', 'Turbo Edition', 'Missão no Fliperama Abandonado',
  'A Lenda do Save Perdido', 'Rumo à Fase Secreta', 'Ataque dos Chefões', 'Noite no Shopping Neon',
  'O Templo do Pixel Morto', 'Duelo no Cyber-Dojo', 'Continue? 9... 8... 7...', 'Speedrun Galáctico',
  'Edição do Colecionador', 'Hiper Combo Deluxe', 'O Labirinto de Vetores', 'Remasterizado em 32 bits',
]

const sufixos = ['', '', '', ' II', ' III', ' 64', ' Turbo', ' DX', ' Plus', ' Advance']

const sortear = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]

export function nomeFicticio() {
  return `${sortear(midias)} - ${sortear(herois)}${sortear(sufixos)}: ${sortear(subtitulos)}`
}
