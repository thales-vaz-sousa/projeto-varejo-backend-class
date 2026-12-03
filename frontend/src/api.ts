// Tipos e chamadas da API, conforme docs/contrato-da-api.md.

export interface Produto {
  id: number
  nome: string
  preco: number
  estoque: number
  estoqueMinimo: number
  unidadesVendidas: number
  precisaReposicao: boolean
}
export interface ProdutoRequest {
  nome: string
  preco: number
  estoque: number
  estoqueMinimo?: number
}

/** Página no formato VIA_DTO do Spring Data. */
interface Pagina<T> {
  content: T[]
  page: { size: number; number: number; totalElements: number; totalPages: number }
}

export interface Cliente {
  id: number
  nome: string
  email: string
  saldo: number
}
export interface ClienteRequest {
  nome: string
  email: string
}

export interface ItemCarrinho {
  produtoId: number
  produtoNome: string
  precoUnitario: number
  quantidade: number
  subtotal: number
}
export interface Carrinho {
  id: number
  clienteId: number
  clienteNome: string
  dataCriacao: string
  itens: ItemCarrinho[]
  total: number
  finalizado: boolean
}
export interface Compra {
  id: number
  clienteId: number
  clienteNome: string
  itens: ItemCarrinho[]
  valorTotal: number
  dataCompra: string
  estornada: boolean
}

export interface CampoErro {
  campo: string
  mensagem: string
}
export interface Erro {
  status: number
  erro: string
  mensagem: string
  caminho: string
  timestamp: string
  campos: CampoErro[]
}

/** Erro lançado quando a API responde fora de 2xx; carrega o ErroDTO. */
export class ApiError extends Error {
  readonly body: Erro
  constructor(body: Erro) {
    super(body.mensagem)
    this.body = body
  }
}

const semSinal = (path: string) =>
  new ApiError({
    status: 0,
    erro: 'Sem conexão',
    mensagem: 'Não foi possível falar com a API. Ela está rodando na porta 8080?',
    caminho: path,
    timestamp: new Date().toISOString(),
    campos: [],
  })

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw semSinal(path)
  }
  const text = await res.text()
  let data: unknown
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    data = undefined
  }
  // O proxy do Vite responde 5xx sem ErroDTO quando o backend está desligado,
  // e uma resposta que não é JSON (ex.: HTML) também indica que não falamos com a API.
  if (!res.ok && data === undefined && res.status >= 500) throw semSinal(path)
  if (res.ok && text && data === undefined) throw semSinal(path)
  if (!res.ok) {
    throw new ApiError(
      (data as Erro | undefined) ?? {
        status: res.status,
        erro: res.statusText,
        mensagem: `Erro ${res.status}`,
        caminho: path,
        timestamp: new Date().toISOString(),
        campos: [],
      },
    )
  }
  return data as T
}

// As listas são paginadas e o backend limita size a 100: percorremos todas as
// páginas para que nenhum registro fique de fora das telas.
const TAMANHO_PAGINA = 100
const MAX_PAGINAS = 50

const listar = async <T,>(path: string, params: Record<string, string | undefined> = {}) => {
  const todos: T[] = []
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const q = new URLSearchParams({ size: String(TAMANHO_PAGINA), page: String(pagina) })
    for (const [k, v] of Object.entries(params)) if (v !== undefined) q.set(k, v)
    const data = await request<Pagina<T> | T[] | undefined>('GET', `${path}?${q}`)
    if (Array.isArray(data)) return data
    if (!data || !Array.isArray(data.content)) throw semSinal(path)
    todos.push(...data.content)
    if (pagina + 1 >= data.page.totalPages) break
  }
  return todos
}

export const api = {
  listarProdutos: (sort = 'id,asc') => listar<Produto>('/produtos', { sort }),
  criarProduto: (dto: ProdutoRequest) => request<Produto>('POST', '/produto', dto),
  apagarProduto: (id: number) => request<void>('DELETE', `/produto/${id}`),

  listarClientes: () => listar<Cliente>('/clientes'),
  criarCliente: (dto: ClienteRequest) => request<Cliente>('POST', '/cliente', dto),
  carregarSaldo: (clienteId: number, valor: number) =>
    request<Cliente>('PUT', '/saldo-cliente', { clienteId, valor }),

  listarCarrinhos: (finalizado?: boolean) =>
    listar<Carrinho>('/carrinhos', { finalizado: finalizado?.toString(), sort: 'id,desc' }),
  abrirCarrinho: (clienteId: number) => request<Carrinho>('POST', '/carrinho', { clienteId }),
  apagarCarrinho: (id: number) => request<void>('DELETE', `/carrinho/${id}`),
  removerItem: (idCarrinho: number, produtoId: number) =>
    request<Carrinho>('DELETE', `/carrinho/${idCarrinho}/itens/${produtoId}`),
  buscarCarrinho: (id: number) => request<Carrinho>('GET', `/carrinho/${id}`),
  adicionarItem: (idCarrinho: number, produtoId: number, quantidade: number) =>
    request<Carrinho>('POST', `/carrinho/${idCarrinho}/itens`, { produtoId, quantidade }),

  finalizarCompra: (carrinhoId: number) => request<Compra>('POST', '/compra', { carrinhoId }),
  listarCompras: () => listar<Compra>('/compras'),
  estornarCompra: (id: number) => request<Compra>('DELETE', `/compra/${id}`),
}

export const brl = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
