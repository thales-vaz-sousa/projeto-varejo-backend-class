// Documentação visual do projeto (rota /docs). Diagramas desenhados em SVG, fiéis ao código da
// API (src/main/java/api) e deste frontend. Pensada para estudo e para a apresentação.

import type { ReactNode } from 'react'
import { SimuladorFluxo } from '../components/SimuladorFluxo'

const F = '#39ff14' // fósforo
const D = '#1f8a0e' // fósforo apagado
const M = '#ff2bd6' // magenta
const A = '#ffb000' // âmbar
const C = '#00e5ff' // ciano
const BG = '#0b120b'
const TXT = '#c8ffc0'

type Cor = string

function Marcadores() {
  return (
    <defs>
      {[F, M, A, C, D].map((cor) => (
        <marker key={cor} id={`seta${cor.slice(1)}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={cor} />
        </marker>
      ))}
      <pattern id="grade" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M20 0 L0 0 0 20" fill="none" stroke={D} strokeOpacity="0.15" />
      </pattern>
    </defs>
  )
}

function Caixa({
  x, y, w, h, titulo, linhas = [], cor = F, preenchida = false,
}: { x: number; y: number; w: number; h: number; titulo: string; linhas?: string[]; cor?: Cor; preenchida?: boolean }) {
  return (
    <g>
      <rect x={x + 4} y={y + 4} width={w} height={h} fill="#000" />
      <rect x={x} y={y} width={w} height={h} fill={preenchida ? cor : BG} stroke={cor} strokeWidth="2" />
      <rect x={x} y={y} width={w} height="22" fill={cor} fillOpacity={preenchida ? 0 : 0.18} />
      <text x={x + w / 2} y={y + 16} textAnchor="middle" fontFamily="Pixelify Sans" fontWeight="700" fontSize="13" fill={preenchida ? '#000' : cor}>
        {titulo}
      </text>
      {linhas.map((l, i) => (
        <text key={i} x={x + 8} y={y + 40 + i * 17} fontFamily="VT323" fontSize="17" fill={preenchida ? '#000' : TXT}>
          {l}
        </text>
      ))}
    </g>
  )
}

function Seta({
  d, cor = F, rotulo, rx, ry, tracejada = false, ancora = 'middle',
}: { d: string; cor?: Cor; rotulo?: string; rx?: number; ry?: number; tracejada?: boolean; ancora?: 'start' | 'middle' | 'end' }) {
  return (
    <g>
      <path d={d} fill="none" stroke={cor} strokeWidth="2" strokeDasharray={tracejada ? '6 5' : undefined} markerEnd={`url(#seta${cor.slice(1)})`} />
      {rotulo && rx !== undefined && ry !== undefined && (
        <text x={rx} y={ry} textAnchor={ancora} fontFamily="VT323" fontSize="16" fill={cor} stroke="#050805" strokeWidth="4" paintOrder="stroke">
          {rotulo}
        </text>
      )}
    </g>
  )
}

function Rotulo({ x, y, t, cor = A, tam = 16, ancora = 'middle' }: { x: number; y: number; t: string; cor?: Cor; tam?: number; ancora?: 'start' | 'middle' | 'end' }) {
  return (
    <text x={x} y={y} textAnchor={ancora} fontFamily="VT323" fontSize={tam} fill={cor} stroke="#050805" strokeWidth="4" paintOrder="stroke">
      {t}
    </text>
  )
}

function Diagrama({ vb, children, titulo }: { vb: string; children: ReactNode; titulo: string }) {
  return (
    <div className="tela-crt overflow-x-auto border-2 border-fosforo-dim bg-black/60 p-2">
      <svg viewBox={vb} className="min-w-[720px] w-full" role="img" aria-label={titulo}>
        <Marcadores />
        <rect width="100%" height="100%" fill="url(#grade)" />
        {children}
      </svg>
    </div>
  )
}

function Codigo({ children }: { children: ReactNode }) {
  return <code className="border border-fosforo-dim/60 bg-black px-1 text-ambar">{children}</code>
}

function Secao({ id, fase, titulo, children }: { id: string; fase: number; titulo: string; children: ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-6 space-y-4">
      <h2 className="font-pixel text-lg text-magenta">
        <span className="text-fosforo-dim">STAGE {fase} ·</span> {titulo}
      </h2>
      {children}
    </section>
  )
}

const secoes = [
  { id: 'arquitetura', t: 'Camadas' },
  { id: 'entidades', t: 'Entidades' },
  { id: 'regras', t: 'Regras R1 R2 R3' },
  { id: 'compra', t: 'Fluxo da compra' },
  { id: 'caixa-de-vidro', t: 'C2 Caixa de Vidro' },
  { id: 'mensageiro', t: 'C★ Mensageiro' },
]

export function DocsPage() {
  return (
    <div className="space-y-8">
      <div className="card">
        <h2 className="titulo">▤ Manual do jogo · como a GameStore funciona</h2>
        <p className="mb-4 text-xl text-fosforo-dim">
          Seis fases, do pedido HTTP ao evento no RabbitMQ. Tudo aqui reflete o código em{' '}
          <Codigo>src/main/java/api</Codigo> e em <Codigo>frontend/src</Codigo>.
        </p>
        <nav className="grid grid-cols-2 gap-2 md:grid-cols-6">
          {secoes.map((s, i) => (
            <a key={s.id} href={`#${s.id}`} className="btn-ghost block py-2 text-center">
              <span className="text-magenta">{i + 1}</span> {s.t}
            </a>
          ))}
        </nav>
      </div>

      {/* ------------------------------------------------------------ 1. CAMADAS */}
      <Secao id="arquitetura" fase={1} titulo="Arquitetura em camadas">
        <Diagrama vb="0 0 960 380" titulo="Caminho de uma requisição pelas camadas">
          <Caixa x={10} y={40} w={150} h={110} titulo="FRONTEND" cor={C} linhas={['React + Query', 'fetch /api/*', 'proxy Vite → :8080']} />
          <Caixa x={205} y={40} w={165} h={110} titulo="CONTROLLER" linhas={['@RestController', '@Valid no DTO', 'status HTTP']} />
          <Caixa x={415} y={40} w={165} h={110} titulo="SERVICE" cor={M} linhas={['regras R1 R2 R3', '@Transactional', 'logs + métricas']} />
          <Caixa x={625} y={40} w={150} h={110} titulo="REPOSITORY" linhas={['Spring Data JPA', 'filtros', 'paginação']} />
          <Caixa x={820} y={40} w={130} h={110} titulo="POSTGRES" cor={A} linhas={['tabelas', 'Flyway V1..', 'porta 5438']} />

          <Seta d="M160 70 L203 70" rotulo="RequestDTO" rx={182} ry={62} />
          <Seta d="M370 70 L413 70" rotulo="DTO" rx={392} ry={62} />
          <Seta d="M580 70 L623 70" rotulo="entidade" rx={602} ry={62} />
          <Seta d="M775 70 L818 70" rotulo="SQL" rx={797} ry={62} />

          <Seta d="M818 125 L777 125" tracejada rotulo="linhas" rx={797} ry={142} />
          <Seta d="M623 125 L582 125" tracejada rotulo="entidade" rx={602} ry={142} />
          <Seta d="M413 125 L372 125" tracejada rotulo="ResponseDTO" rx={392} ry={142} />
          <Seta d="M203 125 L162 125" tracejada rotulo="JSON 2xx" rx={182} ry={142} />

          <Caixa x={335} y={225} w={200} h={90} titulo="MAPPER" cor={D} linhas={['DTO ⇄ entidade', 'ProdutoMapper, ...']} />
          <Seta d="M330 152 L390 222" cor={D} tracejada />
          <Seta d="M480 222 L520 152" cor={D} tracejada />

          <Caixa x={10} y={225} w={265} h={110} titulo="API EXCEPTION HANDLER" cor={M} linhas={['exceção → ErroDTO', '400 regra / validação', '404 não encontrado', '500 sem stack trace']} />
          <Seta d="M440 152 C 420 200, 330 200, 277 250" cor={M} rotulo="RegraDeNegocioException" rx={350} ry={196} />
          <Seta d="M80 223 L80 152" cor={M} rotulo="ErroDTO" rx={118} ry={195} />

          <Caixa x={600} y={225} w={350} h={110} titulo="LEGENDA" cor={D} linhas={['── pedido (ida)', '- - resposta (volta)', 'magenta = caminho do erro', 'DTO na borda, entidade dentro']} />
          <Rotulo x={480} y={370} t="Uma requisição entra pelo Controller, a regra vive no Service e só o Repository fala com o banco." cor={F} />
        </Diagrama>
        <ul className="list-['▸_'] space-y-1 pl-6 text-xl">
          <li><b className="text-magenta">Controller</b> recebe o JSON, valida o DTO com <Codigo>@Valid</Codigo> e escolhe o status (201, 200, 204).</li>
          <li><b className="text-magenta">Service</b> aplica as regras e abre a transação: ou tudo é gravado, ou nada.</li>
          <li><b className="text-magenta">Repository</b> é a única camada que conversa com o PostgreSQL (consultas, filtros e páginas).</li>
          <li><b className="text-magenta">Mapper</b> converte DTO em entidade e entidade em DTO: a entidade nunca sai pela API.</li>
          <li><b className="text-magenta">ApiExceptionHandler</b> transforma qualquer exceção no mesmo formato <Codigo>ErroDTO</Codigo>.</li>
        </ul>
      </Secao>

      {/* ------------------------------------------------------------ 2. ENTIDADES */}
      <Secao id="entidades" fase={2} titulo="Modelo de entidades">
        <Diagrama vb="0 0 960 430" titulo="Entidades e relacionamentos">
          <Caixa x={20} y={40} w={200} h={130} titulo="CLIENTE" cor={C} linhas={['id', 'nome', 'email', 'saldo = 0']} />
          <Caixa x={380} y={40} w={200} h={130} titulo="CARRINHO" linhas={['id', 'cliente_id  (FK)', 'data_criacao', 'finalizado']} />
          <Caixa x={740} y={40} w={200} h={150} titulo="COMPRA" cor={A} linhas={['id', 'carrinho_id (FK)', 'cliente_id  (FK)', 'valor_total, data', 'estornada']} />
          <Caixa x={380} y={270} w={200} h={110} titulo="ITEM CARRINHO" linhas={['id', 'carrinho_id (FK)', 'produto_id  (FK)', 'quantidade']} />
          <Caixa x={740} y={250} w={200} h={150} titulo="PRODUTO" cor={M} linhas={['id, nome, preco', 'estoque', 'estoque_minimo = 2', 'unidades_vendidas', 'precisa_reposicao']} />

          <Seta d="M220 105 L378 105" cor={C} />
          <Rotulo x={232} y={98} t="1" ancora="start" />
          <Rotulo x={366} y={98} t="N" ancora="end" />
          <Rotulo x={299} y={125} t="abre" cor={C} />

          <Seta d="M480 170 L480 268" />
          <Rotulo x={492} y={188} t="1" ancora="start" />
          <Rotulo x={492} y={262} t="N" ancora="start" />
          <Rotulo x={430} y={222} t="contém" cor={F} />

          <Seta d="M738 325 L582 325" cor={M} />
          <Rotulo x={726} y={318} t="1" ancora="end" />
          <Rotulo x={596} y={318} t="N" ancora="start" />
          <Rotulo x={660} y={345} t="aparece em" cor={M} />

          <Seta d="M580 105 L738 105" cor={A} />
          <Rotulo x={592} y={98} t="1" ancora="start" />
          <Rotulo x={726} y={98} t="0..1" ancora="end" />
          <Rotulo x={659} y={125} t="vira" cor={A} />

          <Seta d="M120 40 C 120 0, 840 0, 840 38" cor={C} tracejada />
          <Rotulo x={300} y={32} t="1 cliente → N compras" cor={C} />
          <Rotulo x={480} y={420} t="ItemCarrinho é a tabela de ligação N:N entre Carrinho e Produto." cor={F} />
        </Diagrama>
        <ul className="list-['▸_'] space-y-1 pl-6 text-xl">
          <li>Um <b className="text-ambar">Cliente</b> abre vários <b>Carrinhos</b>; o saldo nasce zerado e só cresce com <Codigo>PUT /saldo-cliente</Codigo>.</li>
          <li><b>ItemCarrinho</b> liga carrinho e produto (N:N) com a quantidade. Pôr o mesmo produto de novo soma a quantidade.</li>
          <li>Ao finalizar, o carrinho vira uma <b className="text-ambar">Compra</b> (no máximo uma por carrinho) e fica <Codigo>finalizado</Codigo>.</li>
          <li><b className="text-magenta">Produto</b> guarda o ranking (<Codigo>unidades_vendidas</Codigo>) e o alerta <Codigo>precisa_reposicao</Codigo> (estoque ≤ mínimo).</li>
        </ul>
      </Secao>

      {/* ------------------------------------------------------------ 3. REGRAS */}
      <Secao id="regras" fase={3} titulo="Regras de negócio: onde cada uma barra">
        <Diagrama vb="0 0 960 330" titulo="Barreiras R1 R2 R3 no fluxo">
          <Caixa x={20} y={40} w={170} h={70} titulo="POST /produto" cor={C} linhas={['cadastra mídia']} />
          <Caixa x={270} y={40} w={200} h={70} titulo="POST /carrinho/{id}/itens" cor={C} linhas={['põe produto']} />
          <Caixa x={550} y={40} w={170} h={70} titulo="POST /compra" cor={C} linhas={['finaliza']} />
          <Caixa x={800} y={40} w={140} h={70} titulo="200 / 201" cor={F} preenchida linhas={['passou!']} />

          <Seta d="M190 75 L268 75" tracejada cor={D} />
          <Seta d="M470 75 L548 75" />
          <Seta d="M720 75 L798 75" />

          {/* portões */}
          {[
            { x: 40, r: 'R2', t: ['campos em branco', 'nome, preço, estoque'], onde: 'ProdutoRequestDTO + Service' },
            { x: 300, r: 'R1', t: ['estoque > 0 e', 'suficiente (soma)'], onde: 'CarrinhoService' },
            { x: 520, r: 'R1', t: ['estoque de novo', '(pode ter mudado)'], onde: 'CompraService' },
            { x: 720, r: 'R3', t: ['saldo ≥ total', 'do carrinho'], onde: 'CompraService' },
          ].map((g, i) => (
            <g key={i}>
              <line x1={g.x + 65} y1={112} x2={g.x + 65} y2={150} stroke={M} strokeWidth="2" strokeDasharray="4 4" />
              <rect x={g.x} y={150} width={130} height={110} fill="#1a0616" stroke={M} strokeWidth="2" />
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <rect key={k} x={g.x + 6 + k * 21} y={150} width="10" height="8" fill={M} />
              ))}
              <text x={g.x + 65} y={186} textAnchor="middle" fontFamily="Pixelify Sans" fontWeight="700" fontSize="22" fill={M}>{g.r}</text>
              <text x={g.x + 65} y={207} textAnchor="middle" fontFamily="VT323" fontSize="16" fill={TXT}>{g.t[0]}</text>
              <text x={g.x + 65} y={223} textAnchor="middle" fontFamily="VT323" fontSize="16" fill={TXT}>{g.t[1]}</text>
              <text x={g.x + 65} y={250} textAnchor="middle" fontFamily="VT323" fontSize="14" fill={A}>{g.onde}</text>
            </g>
          ))}
          <Rotulo x={480} y={295} t="Violou? 400 com a mensagem começando em R1:, R2: ou R3: (e, na R2, a lista campos)." cor={M} />
          <Rotulo x={480} y={318} t="A R1 é conferida duas vezes: o estoque pode mudar entre pôr no carrinho e pagar." cor={F} />
        </Diagrama>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            ['R1 · Estoque', 'Só entra no carrinho (e só é pago) produto com estoque > 0 e suficiente para a quantidade, somando o que já está no carrinho.', 'CarrinhoService, CompraService'],
            ['R2 · Cadastro completo', 'Nome, preço e estoque são obrigatórios; preço > 0 e estoque ≥ 0. Vale para POST e PUT /produto.', '@NotBlank/@NotNull no ProdutoRequestDTO + ProdutoService'],
            ['R3 · Saldo', 'O cliente só compra se o saldo cobrir o total do carrinho. A compra desconta o saldo e baixa o estoque na mesma transação.', 'CompraService (@Transactional)'],
          ].map(([t, d, o]) => (
            <div key={t} className="border-2 border-magenta/60 p-3">
              <p className="font-pixel text-sm text-magenta">{t}</p>
              <p className="text-lg leading-tight">{d}</p>
              <p className="mt-1 text-base text-ambar">{o}</p>
            </div>
          ))}
        </div>
      </Secao>

      {/* ------------------------------------------------------------ 4. FLUXO DA COMPRA */}
      <Secao id="compra" fase={4} titulo="Fluxo de uma compra, ponta a ponta">
        <SimuladorFluxo />
        <Diagrama vb="0 0 960 470" titulo="Diagrama de sequência da compra">
          {[
            { x: 70, t: 'FRONTEND', c: C },
            { x: 250, t: 'API (Service)', c: M },
            { x: 430, t: 'POSTGRES', c: A },
            { x: 610, t: 'RABBITMQ', c: F },
            { x: 820, t: 'CONSUMER', c: M },
          ].map((p) => (
            <g key={p.t}>
              <rect x={p.x - 70} y={10} width={140} height={30} fill={BG} stroke={p.c} strokeWidth="2" />
              <text x={p.x} y={31} textAnchor="middle" fontFamily="Pixelify Sans" fontWeight="700" fontSize="13" fill={p.c}>{p.t}</text>
              <line x1={p.x} y1={40} x2={p.x} y2={460} stroke={p.c} strokeOpacity="0.4" strokeDasharray="3 5" />
            </g>
          ))}
          <Seta d="M70 70 L248 70" rotulo="1. POST /carrinho" rx={160} ry={64} />
          <Seta d="M250 80 L428 80" cor={A} rotulo="INSERT carrinho" rx={340} ry={74} />
          <Seta d="M70 115 L248 115" rotulo="2. POST /carrinho/1/itens" rx={160} ry={109} />
          <Rotulo x={258} y={133} t="R1 ✓" cor={M} ancora="start" />
          <Seta d="M250 140 L428 140" cor={A} rotulo="INSERT item" rx={340} ry={134} />
          <Seta d="M70 180 L248 180" rotulo="3. POST /compra" rx={160} ry={174} />
          <rect x={244} y={188} width={192} height={74} fill="none" stroke={A} strokeDasharray="5 4" />
          <Rotulo x={340} y={202} t="@Transactional" cor={A} />
          <Rotulo x={258} y={222} t="R1 ✓ R3 ✓" cor={M} ancora="start" />
          <Seta d="M250 240 L428 240" cor={A} rotulo="saldo−, estoque−, compra" rx={340} ry={234} />
          <Seta d="M248 280 L72 280" tracejada rotulo="200 CompraResponseDTO" rx={160} ry={274} />
          <Rotulo x={258} y={300} t="COMMIT → evento" cor={A} ancora="start" />
          <Seta d="M250 320 L608 320" rotulo="4. publica compra.finalizada (@Async)" rx={430} ry={314} />
          <Seta d="M610 350 L818 350" rotulo="5. fila gamestore.compras" rx={714} ry={344} />
          <Seta d="M820 390 L432 390" cor={M} rotulo="6. unidades_vendidas+, precisa_reposicao" rx={626} ry={384} />
          <Seta d="M70 430 L428 430" tracejada cor={C} rotulo="7. Prateleira relê a cada 4s e mostra TOP VENDAS / REPOR" rx={250} ry={424} />
          <Rotulo x={940} y={462} t="a resposta do passo 3 não espera os passos 4 a 6" cor={F} ancora="end" />
        </Diagrama>
        <ol className="list-decimal space-y-1 pl-8 text-xl">
          <li>O jogador abre um carrinho para um cliente (<Codigo>POST /carrinho</Codigo>).</li>
          <li>Põe itens: a R1 confere o estoque somando o que já está no carrinho.</li>
          <li><Codigo>POST /compra</Codigo> confere R1 e R3 de novo e, numa transação só, cobra o saldo, baixa o estoque, grava a compra e fecha o carrinho.</li>
          <li>Depois do commit, um publisher em outra thread manda <Codigo>compra.finalizada</Codigo> para o RabbitMQ.</li>
          <li>O consumer lê a fila e atualiza ranking e reposição. Estornar (<Codigo>DELETE /compra/id</Codigo>) faz o caminho inverso com <Codigo>compra.estornada</Codigo>.</li>
        </ol>
      </Secao>

      {/* ------------------------------------------------------------ 5. CAIXA DE VIDRO */}
      <Secao id="caixa-de-vidro" fase={5} titulo="C2 · Caixa de Vidro (observabilidade)">
        <Diagrama vb="0 0 960 400" titulo="Logs, X-Request-Id e Actuator">
          <Caixa x={10} y={40} w={170} h={80} titulo="REQUISIÇÃO" cor={C} linhas={['X-Request-Id?', '(opcional)']} />
          <Caixa x={230} y={30} w={230} h={100} titulo="REQUISICAO ID FILTER" cor={A} linhas={['reaproveita ou gera id', 'MDC requisicaoId = id', 'devolve no cabeçalho']} />
          <Caixa x={510} y={30} w={200} h={100} titulo="CONTROLLER/SERVICE" linhas={['log.info / warn', 'log.error', 'counter métricas']} />
          <Caixa x={760} y={40} w={190} h={80} titulo="RESPOSTA" cor={C} linhas={['X-Request-Id: 9f3a…', '(mesmo id)']} />
          <Seta d="M180 80 L228 80" cor={C} />
          <Seta d="M460 80 L508 80" cor={A} />
          <Seta d="M710 80 L758 80" cor={C} />

          {/* níveis de log */}
          <Rotulo x={20} y={172} t="NÍVEIS DE LOG (cada linha leva o id da requisição):" cor={F} ancora="start" tam={18} />
          {[
            { y: 186, n: 'INFO ', c: F, t: '[9f3a] Carrinho 1: +2 x produto 1   · Evento publicado: compra.finalizada' },
            { y: 216, n: 'WARN ', c: A, t: '[9f3a] POST /compra recusada com 400: R3: o cliente ... não possui saldo' },
            { y: 246, n: 'ERROR', c: M, t: '[9f3a] Erro inesperado em GET /x → 500 genérico, stack trace só no log' },
          ].map((l) => (
            <g key={l.n}>
              <rect x={20} y={l.y} width={70} height={22} fill={l.c} />
              <text x={55} y={l.y + 16} textAnchor="middle" fontFamily="Pixelify Sans" fontWeight="700" fontSize="12" fill="#000">{l.n}</text>
              <text x={100} y={l.y + 16} fontFamily="VT323" fontSize="17" fill={TXT}>{l.t}</text>
            </g>
          ))}
          <Rotulo x={20} y={292} t="Console: texto legível  ·  logs/gamestore.json: JSON estruturado (ECS) para buscar por requisicaoId" cor={D} ancora="start" />

          <Caixa x={10} y={310} w={300} h={80} titulo="/actuator/health" cor={F} linhas={['status UP/DOWN da API,', 'do PostgreSQL e do RabbitMQ']} />
          <Caixa x={330} y={310} w={330} h={80} titulo="/actuator/metrics/gamestore.compras" cor={M} linhas={['contador por resultado: sucesso,', 'r1_sem_estoque, r3_sem_saldo']} />
          <Caixa x={680} y={310} w={270} h={80} titulo="/actuator/prometheus" cor={A} linhas={['todas as métricas para', 'Prometheus/Grafana']} />
        </Diagrama>
        <ul className="list-['▸_'] space-y-1 pl-6 text-xl">
          <li><Codigo>RequisicaoIdFilter</Codigo> põe um id no MDC do SLF4J: todo log daquela requisição sai com ele (<Codigo>logging.pattern.level</Codigo>).</li>
          <li>O mesmo id volta no cabeçalho <Codigo>X-Request-Id</Codigo>: um erro 500 na tela leva direto à linha do log.</li>
          <li><b className="text-fosforo">INFO</b> conta o que aconteceu, <b className="text-ambar">WARN</b> marca pedidos recusados (4xx) e falhas de publicação, <b className="text-magenta">ERROR</b> só bug inesperado (500).</li>
          <li>Métricas de negócio: <Codigo>gamestore.compras</Codigo> (por resultado) e <Codigo>gamestore.eventos.consumidos</Codigo> (lado do consumer).</li>
        </ul>
      </Secao>

      {/* ------------------------------------------------------------ 6. MENSAGEIRO */}
      <Secao id="mensageiro" fase={6} titulo="C★ · Mensageiro Interestelar (RabbitMQ)">
        <Diagrama vb="0 0 960 360" titulo="Topologia do RabbitMQ">
          <Caixa x={10} y={60} w={180} h={100} titulo="COMPRA SERVICE" cor={M} linhas={['commit da compra', 'dispara evento', 'interno (Spring)']} />
          <Caixa x={230} y={60} w={180} h={100} titulo="PUBLISHER" cor={A} linhas={['AFTER_COMMIT', '@Async (outra', 'thread)']} />
          {/* exchange como losango */}
          <polygon points="545,40 640,110 545,180 450,110" fill={BG} stroke={F} strokeWidth="2" />
          <text x={545} y={100} textAnchor="middle" fontFamily="Pixelify Sans" fontWeight="700" fontSize="12" fill={F}>EXCHANGE topic</text>
          <text x={545} y={120} textAnchor="middle" fontFamily="VT323" fontSize="16" fill={TXT}>gamestore.eventos</text>
          {/* fila como cilindro de mensagens */}
          <rect x={690} y={80} width={150} height={60} fill={BG} stroke={F} strokeWidth="2" />
          {[0, 1, 2, 3].map((k) => (
            <rect key={k} x={700 + k * 34} y={92} width="26" height="36" fill={k === 3 ? A : D} />
          ))}
          <Rotulo x={765} y={165} t="fila gamestore.compras (durável)" cor={F} />
          <Caixa x={870} y={60} w={85} h={100} titulo="LISTENER" cor={M} linhas={['@Rabbit', 'Listener']} />

          <Seta d="M190 110 L228 110" cor={M} />
          <Seta d="M410 110 L448 110" cor={A} />
          <Rotulo x={320} y={182} t="routing key: compra.finalizada | compra.estornada" cor={A} />
          <Seta d="M640 110 L688 110" rotulo="compra.*" rx={664} ry={100} />
          <Seta d="M840 110 L868 110" cor={M} />

          <Caixa x={560} y={240} w={390} h={110} titulo="REPOSICAO SERVICE (@Transactional)" cor={M} linhas={['finalizada: unidadesVendidas += qtd', 'estornada: unidadesVendidas −= qtd', 'precisaReposicao = estoque ≤ estoqueMinimo', 'idempotente: evento repetido é ignorado']} />
          <Seta d="M912 160 L912 238" cor={M} />

          <Caixa x={10} y={240} w={500} h={110} titulo="POR QUE NÃO TRAVA O POST /compra?" cor={C} linhas={['1. só publica depois do COMMIT (compra desfeita = sem evento)', '2. publica em outra thread: a resposta 200 já foi', '3. RabbitMQ fora do ar? log WARN, a compra continua valendo', '4. o consumer processa no seu tempo (assíncrono)']} />
        </Diagrama>
        <ul className="list-['▸_'] space-y-1 pl-6 text-xl">
          <li>Topologia em <Codigo>RabbitConfig</Codigo>: exchange <b>topic</b> <Codigo>gamestore.eventos</Codigo>, fila durável <Codigo>gamestore.compras</Codigo>, binding <Codigo>compra.*</Codigo>.</li>
          <li><Codigo>CompraEventoPublisher</Codigo> escuta o evento interno com <Codigo>@TransactionalEventListener(AFTER_COMMIT)</Codigo> + <Codigo>@Async</Codigo>.</li>
          <li><Codigo>CompraEventoListener</Codigo> consome a fila e chama <Codigo>ReposicaoService</Codigo>, que usa as marcas <Codigo>venda_processada</Codigo> / <Codigo>estorno_processado</Codigo> da compra para não contar duas vezes.</li>
          <li>Painel do RabbitMQ em <a className="text-ambar underline" href="http://localhost:15672" target="_blank" rel="noreferrer">localhost:15672</a> (usuário e senha <Codigo>gamestore</Codigo>).</li>
        </ul>
      </Secao>

      <p className="text-center font-pixel text-sm text-fosforo-dim">
        FIM DO MANUAL · <a href="#top" className="text-magenta">▲ voltar ao topo</a>
      </p>
    </div>
  )
}
