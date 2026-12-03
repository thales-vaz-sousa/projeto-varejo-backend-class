# Modelo de domínio

## Entidades

### Cliente

Pessoa cadastrada na loja, que tem saldo e monta carrinhos.

| Atributo | Tipo Java | Coluna | Obrigatório | Regra |
|---|---|---|---|---|
| `id` | `Long` | `id` | sim | Gerado pelo banco |
| `nome` | `String` | `nome` | sim | Até 255 caracteres |
| `email` | `String` | `email` | sim | Até 255 caracteres. Formato de e-mail válido |
| `saldo` | `BigDecimal` | `saldo` | sim | Nasce zerado; só aumenta pelo `PUT /saldo-cliente` e diminui na compra (R3). O cliente não envia no cadastro |

### Produto

Uma mídia física de jogo à venda, com preço e estoque.

| Atributo | Tipo Java | Coluna | Obrigatório | Regra |
|---|---|---|---|---|
| `id` | `Long` | `id` | sim | Gerado pelo banco |
| `nome` | `String` | `nome` | sim | Até 255 caracteres. Não pode ficar em branco (R2) |
| `preco` | `BigDecimal` | `preco` | sim | Maior que zero, até 2 casas decimais (R2) |
| `estoque` | `Integer` | `estoque` | sim | Zero ou mais (R2). Diminui na compra (R1) |
| `estoqueMinimo` | `Integer` | `estoque_minimo` | sim | Padrão 2. Estoque igual ou abaixo dele liga `precisaReposicao` |
| `unidadesVendidas` | `Integer` | `unidades_vendidas` | sim | Ranking de mais vendidos. Atualizado em segundo plano pelo consumer do RabbitMQ; o cliente não envia |
| `precisaReposicao` | `Boolean` | `precisa_reposicao` | sim | Verdadeiro quando `estoque <= estoqueMinimo`. Filtro `GET /produtos?precisaReposicao=true` |

### Carrinho

Conjunto de produtos que um cliente pretende comprar. Depois da compra, fica finalizado.

| Atributo | Tipo Java | Coluna | Obrigatório | Regra |
|---|---|---|---|---|
| `id` | `Long` | `id` | sim | Gerado pelo banco |
| `cliente` | `Cliente` | `cliente_id` | sim | O cliente precisa existir |
| `dataCriacao` | `LocalDate` | `data_criacao` | sim | A API preenche com a data do dia |
| `finalizado` | `boolean` | `finalizado` | sim | Nasce `false`; vira `true` na compra. Carrinho finalizado não recebe itens nem é comprado de novo |

### ItemCarrinho

Um produto dentro de um carrinho, com a quantidade pedida.

| Atributo | Tipo Java | Coluna | Obrigatório | Regra |
|---|---|---|---|---|
| `id` | `Long` | `id` | sim | Gerado pelo banco |
| `carrinho` | `Carrinho` | `carrinho_id` | sim | O carrinho precisa existir e não estar finalizado |
| `produto` | `Produto` | `produto_id` | sim | O produto precisa existir e ter estoque suficiente (R1) |
| `quantidade` | `Integer` | `quantidade` | sim | Maior que zero. Repetir o produto no carrinho soma a quantidade |

O preço unitário e o subtotal que aparecem na resposta da API vêm do `Produto` (`preco` x `quantidade`); o total do carrinho é a soma dos subtotais.

### Compra

O registro de um carrinho pago. Existe desde a `V5`.

| Atributo | Tipo Java | Coluna | Obrigatório | Regra |
|---|---|---|---|---|
| `id` | `Long` | `id` | sim | Gerado pelo banco |
| `carrinho` | `Carrinho` | `carrinho_id` | sim | Único: um carrinho só é pago uma vez |
| `cliente` | `Cliente` | `cliente_id` | sim | Quem comprou |
| `valorTotal` | `BigDecimal` | `valor_total` | sim | Total debitado do saldo |
| `dataCompra` | `LocalDate` | `data_compra` | sim | Dia da compra |
| `estornada` | `Boolean` | `estornada` | sim | `DELETE /compra/{id}` marca; a compra não é apagada |
| `vendaProcessada`, `estornoProcessado` | `Boolean` | `venda_processada`, `estorno_processado` | sim | Idempotência do consumer: o mesmo evento não conta duas vezes |

## Relacionamentos

| De | Para | Tipo | No banco | No código |
|---|---|---|---|---|
| Carrinho | Cliente | muitos para um | `carrinhos.cliente_id` referencia `clientes(id)` | `@ManyToOne` em `Carrinho` |
| ItemCarrinho | Carrinho | muitos para um | `itens_carrinho.carrinho_id` referencia `carrinhos(id)` | `@ManyToOne` em `ItemCarrinho` |
| ItemCarrinho | Produto | muitos para um | `itens_carrinho.produto_id` referencia `produtos(id)` | `@ManyToOne` em `ItemCarrinho` |
| Compra | Carrinho | um para um | `compras.carrinho_id` único, referencia `carrinhos(id)` | `@OneToOne` em `Compra` |
| Compra | Cliente | muitos para um | `compras.cliente_id` referencia `clientes(id)` | `@ManyToOne` em `Compra` |

`POST /compra` finaliza o carrinho (`finalizado = true`) e grava uma `Compra`. O estorno não apaga a compra: marca `estornada = true`.

Entre Carrinho e Produto a relação é muitos para muitos: um carrinho tem vários produtos e um produto aparece em vários carrinhos. A tabela `itens_carrinho` resolve isso e guarda a quantidade.

## Diagrama ER

```mermaid
erDiagram
    CLIENTES ||--o{ CARRINHOS : "monta"
    CARRINHOS ||--o{ ITENS_CARRINHO : "contém"
    PRODUTOS ||--o{ ITENS_CARRINHO : "aparece em"
    CARRINHOS ||--o| COMPRAS : "vira"
    CLIENTES ||--o{ COMPRAS : "faz"

    CLIENTES {
        bigint id PK
        varchar nome
        varchar email
        numeric saldo
    }
    PRODUTOS {
        bigint id PK
        varchar nome
        numeric preco
        int estoque
        int estoque_minimo
        int unidades_vendidas
        boolean precisa_reposicao
    }
    CARRINHOS {
        bigint id PK
        bigint cliente_id FK
        date data_criacao
        boolean finalizado
    }
    ITENS_CARRINHO {
        bigint id PK
        bigint carrinho_id FK
        bigint produto_id FK
        int quantidade
    }
    COMPRAS {
        bigint id PK
        bigint carrinho_id FK
        bigint cliente_id FK
        numeric valor_total
        date data_compra
        boolean estornada
        boolean venda_processada
        boolean estorno_processado
    }
```

Como ler: `||--o{` é "um para muitos". Um cliente monta zero ou vários carrinhos, e cada carrinho é de exatamente um cliente. Um carrinho tem zero ou vários itens, e cada item é de um carrinho e de um produto.



## Migrations

Todas existem em `src/main/resources/db/migration`.

| Versão | Arquivo | O que cria |
|---|---|---|
| V1 | `V1__criar_clientes.sql` | Tabela `clientes` |
| V2 | `V2__criar_produtos.sql` | Tabela `produtos` |
| V3 | `V3__criar_carrinhos.sql` | Tabela `carrinhos`, com a chave estrangeira para `clientes` |
| V4 | `V4__criar_itens_carrinho.sql` | Tabela `itens_carrinho`, com as chaves estrangeiras |
| V5 | `V5__criar_compras.sql` | Tabela `compras` |
| V6 | `V6__estorno_de_compras.sql` | Coluna `compras.estornada` |
| V7 | `V7__reposicao_e_ranking_de_produtos.sql` | Colunas `estoque_minimo`, `unidades_vendidas`, `precisa_reposicao` em `produtos` e as marcas de idempotência em `compras` |
