# Contrato da API

## Convenções

| Item | Valor |
|---|---|
| Endereço base | `http://localhost:8080` |
| Formato | JSON, na requisição e na resposta |
| Dinheiro | Número com até 2 casas decimais (`89.90`), em reais |
| Erros | Sempre no formato `ErroDTO` (ver [Erros](#erros)) |
| Documentação viva | `http://localhost:8080/swagger-ui.html` |

## Rotas

Todas as rotas abaixo estão implementadas. As quatro listagens (`GET /produtos`, `/clientes`, `/carrinhos`, `/compras`) são **paginadas**: aceitam `page` (começa em 0), `size` (padrão 10, máximo 100) e `sort` (ex.: `sort=preco,desc`), mais os filtros opcionais da tabela de cada recurso. A resposta é uma página:

```json
{ "content": [ ... ], "page": { "size": 10, "number": 0, "totalElements": 42, "totalPages": 5 } }
```

Parâmetro com tipo errado (`precoMin=abc`) ou `sort` por campo que não existe devolve `400`. Também existe a rota de saúde `GET /actuator/health` e as métricas em `GET /actuator/prometheus`.

### Produtos

| Verbo | Caminho | O que faz | Regra | Entrada | Saída | Sucesso | Erros | Funciona |
|---|---|---|---|---|---|---|---|---|
| `POST` | `/produto` | Cadastra uma mídia física | R2 | `ProdutoRequestDTO` | `ProdutoResponseDTO` | `201` | `400` | sim |
| `GET` | `/produtos` | Lista os produtos, paginado. Filtros: `nome`, `precoMin`, `precoMax`, `emEstoque`, `precisaReposicao`. Ranking de mais vendidos: `sort=unidadesVendidas,desc` | Nenhuma | Nenhuma | página de `ProdutoResponseDTO` | `200` | `400` | sim |
| `PUT` | `/produto/{id}` | Troca nome, preço, estoque e estoque mínimo | R2 | `ProdutoRequestDTO` | `ProdutoResponseDTO` | `200` | `400`, `404` | sim |
| `GET` | `/produto/{id}` | Busca um produto pelo id | Nenhuma | Nenhuma | `ProdutoResponseDTO` | `200` | `404` | sim |
| `DELETE` | `/produto/{id}` | Apaga um produto. Não apaga se ele já está em algum carrinho | Nenhuma | Nenhuma | Nenhuma (corpo vazio) | `204` | `400`, `404` | sim |

### Clientes

| Verbo | Caminho | O que faz | Regra | Entrada | Saída | Sucesso | Erros | Funciona |
|---|---|---|---|---|---|---|---|---|
| `POST` | `/cliente` | Cadastra um cliente. O saldo nasce zerado | Nenhuma | `ClienteRequestDTO` | `ClienteResponseDTO` | `201` | `400` | sim |
| `GET` | `/clientes` | Lista os clientes, paginado. Filtros: `nome`, `email` (parte do texto) | Nenhuma | Nenhuma | página de `ClienteResponseDTO` | `200` | `400` | sim |
| `PUT` | `/cliente/{id}` | Troca nome e e-mail (o saldo não muda por aqui) | Nenhuma | `ClienteRequestDTO` | `ClienteResponseDTO` | `200` | `400`, `404` | sim |
| `DELETE` | `/cliente/{id}` | Apaga um cliente. Não apaga se ele tem carrinhos ou compras | Nenhuma | Nenhuma | Nenhuma (corpo vazio) | `204` | `400`, `404` | sim |
| `GET` | `/cliente/{id}` | Busca um cliente pelo id | Nenhuma | Nenhuma | `ClienteResponseDTO` | `200` | `404` | sim |
| `PUT` | `/saldo-cliente` | Carrega saldo: o valor é **somado** ao saldo atual | Nenhuma | `SaldoClienteRequestDTO` | `ClienteResponseDTO` | `200` | `400`, `404` | sim |

### Carrinhos

| Verbo | Caminho | O que faz | Regra | Entrada | Saída | Sucesso | Erros | Funciona |
|---|---|---|---|---|---|---|---|---|
| `POST` | `/carrinho` | Abre um carrinho vazio para um cliente | Nenhuma | `CarrinhoRequestDTO` | `CarrinhoResponseDTO` | `201` | `400`, `404` | sim |
| `POST` | `/carrinho/{idCarrinho}/itens` | Coloca um produto no carrinho. Repetir o produto soma a quantidade | R1 | `ItemCarrinhoRequestDTO` | `CarrinhoResponseDTO` | `200` | `400`, `404` | sim |
| `GET` | `/carrinho/{idCarrinho}` | Lista o carrinho, com itens e total | Nenhuma | Nenhuma | `CarrinhoResponseDTO` | `200` | `404` | sim |
| `GET` | `/carrinhos` | Lista os carrinhos, paginado. Filtros: `clienteId`, `finalizado` | Nenhuma | Nenhuma | página de `CarrinhoResponseDTO` | `200` | `400` | sim |
| `PUT` | `/carrinho/{idCarrinho}` | Atualiza o carrinho inteiro: a lista enviada substitui os itens (o que não vier sai; lista vazia esvazia). Tudo ou nada | R1 | `CarrinhoAtualizacaoRequestDTO` | `CarrinhoResponseDTO` | `200` | `400`, `404` | sim |
| `PUT` | `/carrinho/{idCarrinho}/itens/{produtoId}` | Troca a quantidade de um item | R1 | `QuantidadeItemRequestDTO` | `CarrinhoResponseDTO` | `200` | `400`, `404` | sim |
| `DELETE` | `/carrinho/{idCarrinho}/itens/{produtoId}` | Tira um produto do carrinho | Nenhuma | Nenhuma | `CarrinhoResponseDTO` | `200` | `400`, `404` | sim |
| `DELETE` | `/carrinho/{idCarrinho}` | Apaga um carrinho aberto (finalizado não pode) | Nenhuma | Nenhuma | Nenhuma (corpo vazio) | `204` | `400`, `404` | sim |

### Compras

| Verbo | Caminho | O que faz | Regra | Entrada | Saída | Sucesso | Erros | Funciona |
|---|---|---|---|---|---|---|---|---|
| `POST` | `/compra` | Finaliza a compra de um carrinho: desconta o saldo do cliente, baixa o estoque, fecha o carrinho e publica o evento `compra.finalizada` no RabbitMQ | R1 e R3 | `CompraRequestDTO` | `CompraResponseDTO` | `200` | `400`, `404` | sim |
| `GET` | `/compras` | Lista as compras (inclusive estornadas), paginado, mais recentes primeiro. Filtros: `clienteId`, `dataInicio`, `dataFim` (`yyyy-MM-dd`), `estornada` | Nenhuma | Nenhuma | página de `CompraResponseDTO` | `200` | `400` | sim |
| `GET` | `/compra/{id}` | Busca uma compra pelo id | Nenhuma | Nenhuma | `CompraResponseDTO` | `200` | `404` | sim |
| `DELETE` | `/compra/{id}` | Estorna a compra: devolve o valor ao saldo e as unidades ao estoque, e publica `compra.estornada`. A compra fica no histórico com `estornada = true` | Nenhuma | Nenhuma | `CompraResponseDTO` | `200` | `400`, `404` | sim |

## Regras de negócio nas rotas

| Regra | O que exige | Onde é conferida | Resposta quando violada |
|---|---|---|---|
| `R1` | O produto precisa ter estoque > 0 e suficiente para a quantidade pedida | `POST /carrinho/{id}/itens` (soma o que já está no carrinho) e de novo em `POST /compra`, porque o estoque pode mudar entre pôr no carrinho e pagar | `400` com a mensagem começando em `R1:` |
| `R2` | O cadastro de mídia não pode ter campos em branco | `POST /produto` (validação do DTO e conferência no Service) | `400` com a lista `campos` dizendo o que corrigir |
| `R3` | O cliente só compra com saldo >= total do carrinho | `POST /compra` | `400` com a mensagem começando em `R3:` |

## DTOs

| DTO | Direção | Campos | Validações |
|---|---|---|---|
| `ProdutoRequestDTO` | entrada | `nome`, `preco`, `estoque`, `estoqueMinimo` | `nome` obrigatório, até 255 caracteres. `preco` obrigatório, maior que zero, até 2 casas decimais. `estoque` obrigatório, zero ou mais (R2). `estoqueMinimo` opcional, zero ou mais (padrão 2) |
| `ProdutoResponseDTO` | saída | `id`, `nome`, `preco`, `estoque`, `estoqueMinimo`, `unidadesVendidas`, `precisaReposicao` | Nenhuma. `unidadesVendidas` e `precisaReposicao` são mantidos em segundo plano pelo consumer do RabbitMQ |
| `ClienteRequestDTO` | entrada | `nome`, `email` | os dois obrigatórios, até 255 caracteres; `email` em formato válido |
| `ClienteResponseDTO` | saída | `id`, `nome`, `email`, `saldo` | Nenhuma |
| `SaldoClienteRequestDTO` | entrada | `clienteId`, `valor` | os dois obrigatórios; `valor` maior que zero, até 2 casas decimais |
| `CarrinhoRequestDTO` | entrada | `clienteId` | obrigatório |
| `CarrinhoResponseDTO` | saída | `id`, `clienteId`, `clienteNome`, `dataCriacao`, `itens`, `total`, `finalizado` | Nenhuma. `itens` é lista de `ItemCarrinhoResponseDTO` (vazia se não há itens). `total` é a soma dos subtotais |
| `ItemCarrinhoRequestDTO` | entrada | `produtoId`, `quantidade` | os dois obrigatórios; `quantidade` maior que zero |
| `ItemCarrinhoResponseDTO` | saída | `produtoId`, `produtoNome`, `precoUnitario`, `quantidade`, `subtotal` | Nenhuma. `subtotal` = `precoUnitario` x `quantidade` |
| `CompraRequestDTO` | entrada | `carrinhoId` | obrigatório |
| `QuantidadeItemRequestDTO` | entrada | `quantidade` | obrigatório, maior que zero |
| `CompraResponseDTO` | saída | `id`, `clienteId`, `clienteNome`, `itens`, `valorTotal`, `dataCompra`, `estornada` | Nenhuma. `itens` é lista de `ItemCarrinhoResponseDTO` |
| `CompraEventoDTO` | evento (fila `gamestore.compras`) | `tipo` (`FINALIZADA` ou `ESTORNADA`), `compraId`, `clienteId`, `valorTotal`, `itens` (`produtoId`, `quantidade`), `ocorridoEm` | Não é de rota: é a mensagem que o RabbitMQ leva da compra ao consumer |
| `ErroDTO` | saída | `status`, `erro`, `mensagem`, `caminho`, `timestamp`, `campos` | Nenhuma. `campos` é lista de `CampoErroDTO` |
| `CampoErroDTO` | saída | `campo`, `mensagem` | Nenhuma |

Relacionamento entra como id (`"clienteId": 1`) e sai também como id e nome (`"clienteId": 1, "clienteNome": "João"`).

## Exemplos

### `POST /produto` (funciona)

Requisição:

```json
{
  "nome": "Fita Super Nintendo - Donkey Kong",
  "preco": 89.90,
  "estoque": 5
}
```

Resposta, `201 Created`:

```json
{
  "id": 1,
  "nome": "Fita Super Nintendo - Donkey Kong",
  "preco": 89.90,
  "estoque": 5
}
```

### `GET /produtos` (funciona)

Resposta, `200 OK`:

```json
[
  {
    "id": 1,
    "nome": "Fita Super Nintendo - Donkey Kong",
    "preco": 89.90,
    "estoque": 5
  }
]
```

### `DELETE /produto/{id}` (funciona)

Resposta, `204 No Content`, sem corpo. Se o produto já está em algum carrinho, responde `400`:

```json
{
  "status": 400,
  "erro": "Bad Request",
  "mensagem": "O produto 1 está em carrinhos e não pode ser apagado",
  "caminho": "/produto/1",
  "timestamp": "2026-10-06T19:30:00",
  "campos": []
}
```

### `POST /cliente` (funciona)

Requisição:

```json
{
  "nome": "João",
  "email": "joao@exemplo.com"
}
```

Resposta, `201 Created`:

```json
{
  "id": 1,
  "nome": "João",
  "email": "joao@exemplo.com",
  "saldo": 0
}
```

### `PUT /saldo-cliente` (funciona)

O valor é somado ao saldo atual.

Requisição:

```json
{
  "clienteId": 1,
  "valor": 200.00
}
```

Resposta, `200 OK`:

```json
{
  "id": 1,
  "nome": "João",
  "email": "joao@exemplo.com",
  "saldo": 200.00
}
```

### `POST /carrinho` (funciona)

Requisição:

```json
{
  "clienteId": 1
}
```

Resposta, `201 Created`:

```json
{
  "id": 1,
  "clienteId": 1,
  "clienteNome": "João",
  "dataCriacao": "2026-10-06",
  "itens": [],
  "total": 0,
  "finalizado": false
}
```

### `POST /carrinho/{idCarrinho}/itens` (funciona)

Requisição para `POST /carrinho/1/itens`:

```json
{
  "produtoId": 1,
  "quantidade": 2
}
```

Resposta, `200 OK`, com o carrinho atualizado:

```json
{
  "id": 1,
  "clienteId": 1,
  "clienteNome": "João",
  "dataCriacao": "2026-10-06",
  "itens": [
    {
      "produtoId": 1,
      "produtoNome": "Fita Super Nintendo - Donkey Kong",
      "precoUnitario": 89.90,
      "quantidade": 2,
      "subtotal": 179.80
    }
  ],
  "total": 179.80,
  "finalizado": false
}
```

### `GET /carrinho/{idCarrinho}` (funciona)

Resposta, `200 OK`: o mesmo formato do exemplo acima.

### `POST /compra` (funciona)

Requisição:

```json
{
  "carrinhoId": 1
}
```

Resposta, `200 OK`:

```json
{
  "id": 1,
  "clienteNome": "João",
  "itens": [
    {
      "produtoId": 1,
      "produtoNome": "Fita Super Nintendo - Donkey Kong",
      "precoUnitario": 89.90,
      "quantidade": 2,
      "subtotal": 179.80
    }
  ],
  "valorTotal": 179.80,
  "dataCompra": "2026-10-06"
}
```

Depois da compra, o saldo do cliente cai em 179.80, o estoque do produto cai em 2 unidades e o carrinho passa a `finalizado: true`.

## Erros

Todo erro sai no mesmo formato. Este é o `404` de `GET /produto/999`:

```json
{
  "status": 404,
  "erro": "Not Found",
  "mensagem": "Produto não encontrado: 999",
  "caminho": "/produto/999",
  "timestamp": "2026-10-06T19:30:00",
  "campos": []
}
```

No `400` de validação, a lista `campos` traz um item por campo inválido. Este é o de `POST /produto` com o nome em branco (R2):

```json
{
  "status": 400,
  "erro": "Bad Request",
  "mensagem": "Dados inválidos: confira a lista de campos",
  "caminho": "/produto",
  "timestamp": "2026-10-06T19:30:00",
  "campos": [
    { "campo": "nome", "mensagem": "R2: o nome é obrigatório" }
  ]
}
```

Quando uma regra de negócio barra o pedido, o `400` vem com a regra na `mensagem` e `campos` vazio. Este é o de `POST /compra` com saldo insuficiente (R3):

```json
{
  "status": 400,
  "erro": "Bad Request",
  "mensagem": "R3: o cliente João não possui saldo suficiente para efetuar a compra (saldo: 0.00, total: 179.80)",
  "caminho": "/compra",
  "timestamp": "2026-10-06T19:30:00",
  "campos": []
}
```

E este é o de `POST /carrinho/1/itens` com produto sem estoque suficiente (R1):

```json
{
  "status": 400,
  "erro": "Bad Request",
  "mensagem": "R1: o produto Fita Super Nintendo - Donkey Kong não tem estoque suficiente (disponível: 5)",
  "caminho": "/carrinho/1/itens",
  "timestamp": "2026-10-06T19:30:00",
  "campos": []
}
```

| Status | Quando acontece neste projeto |
|---|---|
| `400` | JSON ilegível ou campo inválido no DTO de entrada (a lista `campos` diz qual) |
| `400` | Regra R1 ou R3 violada. A `mensagem` explica a regra |
| `400` | Item colocado em carrinho já finalizado, compra de carrinho vazio ou já finalizado, ou `DELETE` de produto que já está em carrinhos |
| `404` | Id de produto, cliente ou carrinho que não existe |
 