# GameStore

API REST de uma loja de revenda de mídias físicas de jogos: controla o estoque, os clientes e as compras, e avisa o dono, em tempo real, o que está vendendo e o que precisa repor.

Projeto Final (N3) da disciplina de Backend, Engenharia de Software, SATC 2026.2, professor Daniel Plácido.

## Índice

1. [Descrição do projeto e integrantes](#1-descrição-do-projeto-e-integrantes)
2. [O problema: tema e aplicação prática](#2-o-problema-tema-e-aplicação-prática)
3. [Tecnologias utilizadas](#3-tecnologias-utilizadas)
4. [Limitações do projeto](#4-limitações-do-projeto)
5. [Entidades](#5-entidades)
6. [Rotas](#6-rotas)
7. [Erros HTTP](#7-erros-http)
8. [Como executar localmente](#8-como-executar-localmente)
9. [Carta-desafio: C2 Caixa de Vidro e Mensageiro Interestelar](#9-carta-desafio-c2-caixa-de-vidro-e-mensageiro-interestelar)

---

## 1. Descrição do projeto e integrantes

O GameStore centraliza o cadastro de mídias, clientes e carrinhos de uma loja de jogos físicos. O dono cadastra as mídias com preço e estoque e administra o saldo dos clientes. O cliente monta o carrinho e finaliza a compra, e o sistema desconta o saldo e baixa o estoque sozinho, recusando vendas inválidas. A cada compra, um evento segue por uma fila de mensagens e atualiza, em segundo plano, o ranking de mais vendidos e a lista de reposição.

| Nome | GitHub | Papel na apresentação |
| --- | --- | --- |
| Pedro Dal Ponte | [@PedroDPavei](https://github.com/PedroDPavei) | A definir pela equipe |
| José Dos Santos | [@JooJ-E](https://github.com/JooJ-E) | A definir pela equipe |
| Thales Vaz | [@thales-vaz-sousa](https://github.com/thales-vaz-sousa) | A definir pela equipe |

## 2. O problema: tema e aplicação prática

**Tema:** revenda de mídias físicas de jogos (CDs, cartuchos, discos de videogame).

**O problema.** Uma loja de revenda controla estoque, clientes e vendas em planilhas e anotações soltas, e expõe os produtos em marketplaces separados. Isso causa três dores: o dono não sabe ao certo quantas unidades de cada jogo ainda tem, pode vender um produto que já acabou, e não enxerga rápido o que vende mais nem o que precisa repor. Como cada mídia usada costuma ter **uma ou duas unidades**, vender o que não existe é o erro mais caro da loja.

**Quem usa:**

| Quem | O que faz no sistema |
| --- | --- |
| Dono da loja | Cadastra mídias, clientes e saldo; consulta o ranking e a lista de reposição |
| Cliente | Consulta as mídias, monta o carrinho e finaliza a compra |

**Regras de negócio.**

| # | Regra | Onde está | Rotas |
| --- | --- | --- | --- |
| R1 | Só se compra produto com estoque maior que zero e suficiente para a quantidade pedida (conferida ao pôr no carrinho e de novo ao pagar, porque o estoque muda no meio do caminho) | `CarrinhoService`, `CompraService` | `POST /carrinho/{id}/itens`, `PUT /carrinho/{id}/itens/{produtoId}`, `POST /compra` |
| R2 | O cadastro de uma mídia não pode ter campos em branco ou inválidos (nome, preço, estoque) | `ProdutoRequestDTO`, `ProdutoService` | `POST /produto`, `PUT /produto/{id}` |
| R3 | O cliente só compra se o saldo for maior ou igual ao total do carrinho | `CompraService` | `POST /compra` |

**Aplicação prática escolhida: ⏱️ Processamento em Tempo Real.** Cada compra finalizada (ou estornada) vira um evento numa fila RabbitMQ, processado assim que chega. O consumer soma a venda ao **ranking de mais vendidos** (`unidadesVendidas`) e liga o alerta de **reposição** (`precisaReposicao`) quando o estoque de uma mídia chega ao mínimo, registrando `Repor "Donkey Kong": restam 2 (mínimo 2)` no log. Nenhuma entidade foi criada só para isso: usa `Produto` e `Compra`, que já existiam.

## 3. Tecnologias utilizadas

| O quê | Qual |
| --- | --- |
| Linguagem | Java 25 |
| Framework | Spring Boot 3.5 (Web, Validation, Data JPA, Actuator, AMQP) |
| Banco de dados | PostgreSQL 16, pelo Docker |
| Migrations | Flyway (V1 a V7) |
| Documentação da API | springdoc-openapi (Swagger UI) |
| Mensageria (carta C★) | RabbitMQ 3.13, pelo Docker (`spring-boot-starter-amqp`) |
| Logs (carta C2) | SLF4J + Logback, console legível e arquivo JSON (ECS) |
| Métricas (carta C2) | Micrometer + Prometheus (`/actuator/prometheus`) |
| Testes (carta C2) | JUnit 5, Mockito, AssertJ, Testcontainers, Awaitility |
| Empacotamento | Docker (`Dockerfile` e `docker-compose.yml`) |

## 4. Limitações do projeto

- **Evento perdido se o RabbitMQ estiver fora do ar.** A compra é gravada e a rota responde `200`, mas o evento daquela compra não é reenviado depois (não há outbox). Efeito: o ranking `unidadesVendidas` daquela venda não é contado. O estoque e o saldo continuam corretos, porque são gravados na compra, e o aviso fica registrado como `WARN` no log.
- **Sem autenticação.** Qualquer cliente da API chama qualquer rota (a carta de segurança, C4, não é a nossa). Em produção, as rotas de escrita precisariam de login.
- **Sem controle de concorrência no estoque.** Duas compras simultâneas da última unidade podem passar pela conferência da R1; o banco recusa a segunda (`CHECK estoque >= 0`) e a API responde com erro.
- **Cliente com carrinho ou compra não pode ser apagado** (para não perder o histórico); não existe "desativar cliente".
- **Compra não é editada** (não existe `PUT /compra/{id}`): o que foi pago não muda, como num caixa de verdade. Para corrigir, estorna (`DELETE /compra/{id}`) e compra de novo. Por isso o `CompraService` não tem método de atualizar.
- **Sem deploy em produção** e sem frontend: a API é demonstrada pelo Swagger, Postman ou curl.
- O build completo da imagem Docker (`docker compose up --build`) depende de acesso à internet para o Maven baixar as dependências.

## 5. Entidades

Atributos, tipos e o diagrama ER completo estão em [docs/modelo-de-dominio.md](docs/modelo-de-dominio.md).

| Entidade | O que representa | Relacionamentos |
| --- | --- | --- |
| `Cliente` | Pessoa cadastrada, com `nome`, `email` e `saldo` | Tem vários carrinhos e várias compras |
| `Produto` | Mídia física: `nome`, `preco`, `estoque`, mais `estoqueMinimo`, `unidadesVendidas` e `precisaReposicao` (mantidos pelo consumer) | Aparece em vários itens de carrinho |
| `Carrinho` | Conjunto de produtos que o cliente pretende comprar; `finalizado` vira `true` na compra | Pertence a um cliente (`@ManyToOne`); tem vários itens (`@OneToMany`) |
| `ItemCarrinho` | Um produto dentro de um carrinho, com a `quantidade` | Liga carrinho e produto (relação N:N resolvida por esta tabela) |
| `Compra` | O registro de um carrinho pago: `valorTotal`, `dataCompra`, `estornada` | Um carrinho (`@OneToOne`) e um cliente (`@ManyToOne`) |

### Arquitetura em camadas

```text
src/main/java/api/
├── controller/       Recebe o HTTP, valida o DTO (@Valid) e chama o Service. Sem regra de negócio.
│                     ApiExceptionHandler (@RestControllerAdvice) transforma toda exceção em ErroDTO.
├── service/          As regras (R1, R2, R3), as transações e os logs das operações críticas.
├── repository/       Spring Data JPA, mais os filtros das listagens (Specifications).
├── model/            As @Entity, com os relacionamentos e o comportamento delas (baixarEstoque, debitar...).
├── dto/              Records de entrada e saída: nenhuma rota devolve uma @Entity.
├── mapper/           Converte entidade em DTO e DTO em entidade.
├── messaging/        Carta C★: publisher e consumer do RabbitMQ.
├── observabilidade/  Carta C2: o filtro do X-Request-Id.
└── config/           RabbitMQ, pool assíncrono, OpenAPI e paginação.
```

Toda classe abre com um comentário `CAMADA / RESPONSABILIDADE / SITUAÇÃO`.

### CRUD por entidade

Cada entidade tem o seu Service, com os métodos de buscar um, listar, criar, atualizar e apagar. As exceções são de propósito, por regra do negócio:

| Entidade | Service | Buscar um | Listar | Criar | Atualizar | Apagar |
| --- | --- | --- | --- | --- | --- | --- |
| `Produto` | `ProdutoService` | `buscarPorId` | `listarTodos` | `criar` | `atualizar` | `deletar` |
| `Cliente` | `ClienteService` | `buscarPorId` | `listarTodos` | `criar` | `atualizar`, `adicionarSaldo` | `deletar` |
| `Carrinho` | `CarrinhoService` | `buscarPorId` | `listarTodos` | `criar` | `atualizar` (`PUT /carrinho/{id}`) | `deletar` |
| `ItemCarrinho` | `CarrinhoService` (é parte do carrinho) | dentro do carrinho | dentro do carrinho | `adicionarItem` | `atualizarItem` | `removerItem` |
| `Compra` | `CompraService` | `buscarPorId` | `listarTodas` | `finalizar` | não existe: compra paga não muda | `estornar` (fica no histórico, marcada) |

`ItemCarrinho` não tem Service próprio porque não existe sozinho: é sempre um produto **dentro** de um carrinho, e mexer nele precisa conferir o carrinho (aberto ou finalizado) e a R1. Um `ItemCarrinhoService` separado teria que repetir essas conferências.

## 6. Rotas

O contrato completo, com todos os DTOs, está em [docs/contrato-da-api.md](docs/contrato-da-api.md). O mesmo contrato em formato OpenAPI está em [docs/openapi.json](docs/openapi.json) e, com a API no ar, em `http://localhost:8080/v3/api-docs`.

**Listagens.** `GET /produtos`, `/clientes`, `/carrinhos` e `/compras` são paginadas e ordenáveis: `?page=0&size=10&sort=preco,desc` (`size` máximo 100). A resposta é `{ "content": [...], "page": { "size", "number", "totalElements", "totalPages" } }`.

| Verbo | Caminho | O que faz | Filtros opcionais | Sucesso | Erros |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/produto` | Cadastra uma mídia (R2) | | `201` | `400` |
| `GET` | `/produtos` | Lista as mídias | `nome`, `precoMin`, `precoMax`, `emEstoque`, `precisaReposicao` | `200` | `400` |
| `GET` | `/produto/{id}` | Busca uma mídia | | `200` | `404` |
| `PUT` | `/produto/{id}` | Atualiza uma mídia (R2) | | `200` | `400`, `404` |
| `DELETE` | `/produto/{id}` | Apaga (se não estiver em carrinho) | | `204` | `400`, `404` |
| `POST` | `/cliente` | Cadastra um cliente (saldo zerado) | | `201` | `400` |
| `GET` | `/clientes` | Lista os clientes | `nome`, `email` | `200` | `400` |
| `GET` | `/cliente/{id}` | Busca um cliente | | `200` | `404` |
| `PUT` | `/cliente/{id}` | Atualiza nome e e-mail | | `200` | `400`, `404` |
| `DELETE` | `/cliente/{id}` | Apaga (se não tem carrinho nem compra) | | `204` | `400`, `404` |
| `PUT` | `/saldo-cliente` | Soma um valor ao saldo | | `200` | `400`, `404` |
| `POST` | `/carrinho` | Abre um carrinho vazio | | `201` | `400`, `404` |
| `GET` | `/carrinhos` | Lista os carrinhos | `clienteId`, `finalizado` | `200` | `400` |
| `GET` | `/carrinho/{id}` | Mostra itens e total | | `200` | `404` |
| `DELETE` | `/carrinho/{id}` | Apaga um carrinho aberto | | `204` | `400`, `404` |
| `POST` | `/carrinho/{id}/itens` | Coloca um produto (R1; repetir soma) | | `200` | `400`, `404` |
| `PUT` | `/carrinho/{id}` | Troca os itens de uma vez (R1; a lista substitui a atual) | | `200` | `400`, `404` |
| `PUT` | `/carrinho/{id}/itens/{produtoId}` | Troca a quantidade (R1) | | `200` | `400`, `404` |
| `DELETE` | `/carrinho/{id}/itens/{produtoId}` | Tira um produto | | `200` | `400`, `404` |
| `POST` | `/compra` | Finaliza a compra (R1, R3) e publica o evento | | `200` | `400`, `404` |
| `GET` | `/compras` | Lista as compras (mais recentes primeiro) | `clienteId`, `dataInicio`, `dataFim`, `estornada` | `200` | `400` |
| `GET` | `/compra/{id}` | Busca uma compra | | `200` | `404` |
| `DELETE` | `/compra/{id}` | Estorna a compra (devolve saldo e estoque) | | `200` | `400`, `404` |
| `GET` | `/eventos` | Feed ao vivo do RabbitMQ: últimos 300 eventos publicados, consumidos e processados | `depois` | `200` | |
| `GET` | `/actuator/health` | A API, o banco e o RabbitMQ estão vivos? | | `200` | |
| `GET` | `/actuator/prometheus` | Métricas | | `200` | |

### Exemplos de requisição e resposta

Os exemplos seguem o fluxo da loja, na ordem. Todos foram executados contra a API de verdade.

**Cadastrar uma mídia** (`POST /produto`, `201`). `estoqueMinimo` é opcional (padrão 2).

```http
POST /produto
Content-Type: application/json

{ "nome": "Fita Super Nintendo - Donkey Kong", "preco": 89.90, "estoque": 5, "estoqueMinimo": 2 }
```

```json
{ "id": 1, "nome": "Fita Super Nintendo - Donkey Kong", "preco": 89.90, "estoque": 5,
  "estoqueMinimo": 2, "unidadesVendidas": 0, "precisaReposicao": false }
```

**Atualizar uma mídia** (`PUT /produto/{id}`, `200`) recebe o mesmo corpo e devolve o produto atualizado. **Buscar** (`GET /produto/{id}`, `200`) devolve o mesmo formato acima. **Apagar** (`DELETE /produto/{id}`, `204`) devolve corpo vazio.

**Listar com filtros, ordenação e ranking** (`GET /produtos`, `200`): o ranking de mais vendidos é só uma ordenação.

```http
GET /produtos?nome=kong&precoMax=100&sort=unidadesVendidas,desc&size=2
```

```json
{ "content": [ { "id": 1, "nome": "Fita Super Nintendo - Donkey Kong", "preco": 89.90, "estoque": 3,
                 "estoqueMinimo": 2, "unidadesVendidas": 2, "precisaReposicao": false } ],
  "page": { "size": 2, "number": 0, "totalElements": 1, "totalPages": 1 } }
```

A lista de compras do dono é `GET /produtos?precisaReposicao=true`.

**Cadastrar um cliente** (`POST /cliente`, `201`). **Atualizar** (`PUT /cliente/{id}`, `200`) usa o mesmo corpo.

```http
POST /cliente
Content-Type: application/json

{ "nome": "João", "email": "joao@exemplo.com" }
```

```json
{ "id": 1, "nome": "João", "email": "joao@exemplo.com", "saldo": 0 }
```

`GET /clientes?nome=jo&email=exemplo` devolve uma página desse formato, `GET /cliente/{id}` devolve um cliente, e `DELETE /cliente/{id}` responde `204` sem corpo.

**Carregar saldo** (`PUT /saldo-cliente`, `200`): o valor é somado.

```http
PUT /saldo-cliente
Content-Type: application/json

{ "clienteId": 1, "valor": 300.00 }
```

```json
{ "id": 1, "nome": "João", "email": "joao@exemplo.com", "saldo": 300.00 }
```

**Abrir carrinho** (`POST /carrinho`, `201`) e **colocar um produto** (`POST /carrinho/{id}/itens`, `200`, R1):

```http
POST /carrinho/1/itens
Content-Type: application/json

{ "produtoId": 1, "quantidade": 2 }
```

```json
{ "id": 1, "clienteId": 1, "clienteNome": "João", "dataCriacao": "2026-12-03",
  "itens": [ { "produtoId": 1, "produtoNome": "Fita Super Nintendo - Donkey Kong",
               "precoUnitario": 89.90, "quantidade": 2, "subtotal": 179.80 } ],
  "total": 179.80, "finalizado": false }
```

`POST /carrinho` recebe `{ "clienteId": 1 }` e devolve esse mesmo formato com `itens: []`. `PUT /carrinho/1` recebe `{ "itens": [ { "produtoId": 1, "quantidade": 1 }, { "produtoId": 2, "quantidade": 1 } ] }` e troca o carrinho inteiro de uma vez (o que não vier sai; se algum item ferir a R1, nada muda). `PUT /carrinho/1/itens/1` recebe `{ "quantidade": 3 }`, `DELETE /carrinho/1/itens/1` tira o produto, ambos devolvem o carrinho atualizado. `GET /carrinho/1` mostra o carrinho, `GET /carrinhos?clienteId=1&finalizado=false` lista, e `DELETE /carrinho/1` (`204`) apaga um carrinho aberto.

**Finalizar a compra** (`POST /compra`, `200`, R1 e R3): desconta o saldo, baixa o estoque, fecha o carrinho e **publica o evento no RabbitMQ**.

```http
POST /compra
Content-Type: application/json

{ "carrinhoId": 1 }
```

```json
{ "id": 1, "clienteId": 1, "clienteNome": "João",
  "itens": [ { "produtoId": 1, "produtoNome": "Fita Super Nintendo - Donkey Kong",
               "precoUnitario": 89.90, "quantidade": 2, "subtotal": 179.80 } ],
  "valorTotal": 179.80, "dataCompra": "2026-12-03", "estornada": false }
```

`GET /compras?clienteId=1&dataInicio=2026-12-01&dataFim=2026-12-31&estornada=false` lista as compras (página), `GET /compra/1` busca uma. **Estornar** (`DELETE /compra/1`, `200`) devolve o valor ao saldo e as unidades ao estoque e responde com a compra com `"estornada": true`. Estornar duas vezes responde `400`.

## 7. Erros HTTP

Todo erro sai no mesmo formato (`ErroDTO`). `campos` só vem preenchido nos erros de validação.

**`400`, regra de negócio** (R3, saldo insuficiente; R1 e R2 saem iguais, com a mensagem começando em `R1:` e `R2:`):

```json
{ "status": 400, "erro": "Bad Request",
  "mensagem": "R3: o cliente João não possui saldo suficiente para efetuar a compra (saldo: 0.00, total: 179.80)",
  "caminho": "/compra", "timestamp": "2026-12-03T01:39:05", "campos": [] }
```

**`400`, validação do corpo** (`PUT /produto/1` com nome em branco e preço negativo):

```json
{ "status": 400, "erro": "Bad Request", "mensagem": "Dados inválidos: confira a lista de campos",
  "caminho": "/produto/1", "timestamp": "2026-12-03T01:39:05",
  "campos": [ { "campo": "estoque", "mensagem": "R2: o estoque é obrigatório" },
              { "campo": "nome", "mensagem": "R2: o nome é obrigatório" },
              { "campo": "preco", "mensagem": "O preço deve ser maior que zero" } ] }
```

**`400`, exclusão protegida** (`DELETE /cliente/1` de quem já comprou):

```json
{ "status": 400, "erro": "Bad Request",
  "mensagem": "O cliente João tem carrinhos ou compras e não pode ser apagado",
  "caminho": "/cliente/1", "timestamp": "2026-12-03T01:39:05", "campos": [] }
```

**`400`, parâmetro inválido** (`GET /produtos?precoMin=abc` ou `?sort=banana`): `"mensagem": "Parâmetro inválido: precoMin = abc"` e `"Ordenação inválida: use um campo da resposta, ex.: sort=nome,asc"`.

**`404`, não encontrado** (`GET /produto/999`):

```json
{ "status": 404, "erro": "Not Found", "mensagem": "Produto não encontrado: 999",
  "caminho": "/produto/999", "timestamp": "2026-12-03T01:39:05", "campos": [] }
```

**`405`, `415`** (verbo ou tipo de conteúdo errado) saem no mesmo formato, com o status certo. **`500`** (bug inesperado) responde com mensagem genérica, sem stack trace, e o `X-Request-Id` da resposta localiza o erro no log.

## 8. Como executar localmente

Pré-requisitos: **Docker Desktop aberto** e Git. Para rodar os testes ou desenvolver pela IDE, também JDK 25.

### Tudo pelo Docker (um comando)

```bash
git clone https://github.com/thales-vaz-sousa/projeto-varejo-backend-class.git
cd projeto-varejo-backend-class
docker compose up --build
```

Sobe o PostgreSQL, o RabbitMQ e a API, nessa ordem (cada um espera o anterior ficar saudável). As variáveis de conexão estão no arquivo [`.env`](.env), já commitado, com valores locais de desenvolvimento: ninguém precisa configurar nada.

| Endereço | O que é |
| --- | --- |
| <http://localhost:8080/swagger-ui.html> | Swagger UI: as rotas, com **Try it out** |
| <http://localhost:8080/v3/api-docs> | O contrato OpenAPI em JSON (no Postman: **Import → Link**) |
| <http://localhost:8080/actuator/health> | Saúde da API, do banco e do RabbitMQ |
| <http://localhost:8080/actuator/prometheus> | Métricas |
| <http://localhost:15672> | Painel do RabbitMQ (usuário e senha `gamestore`) |

Para parar: `docker compose down`. Para apagar o banco e rodar as migrations do zero: `docker compose down -v`.

### Desenvolvendo pela IDE

```bash
docker compose up -d postgres rabbitmq   # só a infraestrutura
./mvnw spring-boot:run                   # Windows: .\mvnw.cmd spring-boot:run
```

### Frontend (Locadora Retrô)

Interface web em `frontend/` (Vite + React + TypeScript + Tailwind + TanStack Query). Pré-requisito: Node 20+. Com a API no ar:

```bash
cd frontend
npm install
npm run dev                   # abre em http://localhost:5173
```

O Vite repassa `/api/*` para a API em `http://localhost:8080`, então não precisa de CORS. Telas: **Prateleira** (produtos, R2, ranking e alerta de reposição), **Jogadores** (clientes e saldo), **Inventário** (carrinhos e compra, R1 e R3) e **Recibos** (compras e estorno). Os erros da API aparecem com a regra violada. Os nomes de jogos sugeridos pelo botão 🎲 são fictícios.

**Feed do RabbitMQ em várias abas.** O feed da tela **Ao Vivo** vem da API (`GET /eventos`), que guarda em memória os últimos 300 eventos da mensageria: o publisher mandou para a exchange, o consumer recebeu, processou (ou ignorou um duplicado), alerta de reposição, compra barrada. Por isso qualquer aba mostra o mesmo feed, e uma aba aberta no meio do caos já chega com o histórico. Para projetar só o feed em tela cheia, abra <http://localhost:5173/telao> (ou o botão **⧉ Telão** na tela Ao Vivo).

### Rodando os testes

```bash
./mvnw test                              # Windows: .\mvnw.cmd test
```

Não exige nada manual. Os testes unitários rodam em segundos, sem banco. O teste ponta a ponta (`GameStoreE2ETest`) sobe PostgreSQL e RabbitMQ reais com Testcontainers e **é pulado sozinho se o Docker não estiver aberto**.

### Vendo as regras funcionando

1. Cadastre um produto com `estoque` 3 (`POST /produto`) e um cliente (`POST /cliente`, saldo 0).
2. Abra um carrinho (`POST /carrinho`) e peça 5 unidades (`POST /carrinho/1/itens`): a **R1** barra.
3. Peça 2 unidades e chame `POST /compra`: a **R3** barra, porque o saldo é zero.
4. Dê saldo (`PUT /saldo-cliente`) e compre de novo: a compra passa, o estoque vai a 1.
5. Em poucos segundos, `GET /produtos?precisaReposicao=true` mostra o produto, e `GET /produtos?sort=unidadesVendidas,desc` mostra o ranking: foi o consumer do RabbitMQ.
6. Estorne (`DELETE /compra/1`): saldo e estoque voltam e o ranking desfaz a venda.
7. Para a **R2**, envie `POST /produto` com o `nome` em branco.

## 9. Carta-desafio: C2 Caixa de Vidro e Mensageiro Interestelar

**Carta sorteada: 🔬 C2, Caixa de Vidro** (Aula 13: Observabilidade e Testes). **Extra: 🚀 C★, Mensageiro Interestelar** (mensageria real com RabbitMQ). O plano da carta, entregue antes de implementar, está em [docs/plano-da-carta.md](docs/plano-da-carta.md).

### C2: Caixa de Vidro

| Critério | Como foi implementado | Onde |
| --- | --- | --- |
| Operações críticas geram log com nível apropriado | `INFO` em criar, atualizar, apagar, recarga de saldo e compra finalizada ou estornada; `WARN` central para todo `4xx` (R1, R2, R3, 404...); `ERROR` com stack trace para erro inesperado (`500`). Cada linha leva o `requisicaoId`, inclusive as do evento publicado em outra thread; o mesmo log sai em JSON estruturado (ECS) em `logs/gamestore.json`, com campos de negócio (`compraId`, `clienteId`, `valorTotal`) | `service/*Service`, `controller/ApiExceptionHandler`, `observabilidade/RequisicaoIdFilter` |
| Suíte JUnit cobrindo um Service, sucesso e erro | 59 testes unitários, sem banco: `CompraService` (R1, inclusive com dois produtos, R3, carrinho vazio ou finalizado, 404, estorno), `CarrinhoService` (R1 e o `PUT` tudo ou nada), `ProdutoService` (R2), `ClienteService`, `ReposicaoService`, Publisher, Listener, o repasse do `requisicaoId` para a thread do evento e a camada web (`@WebMvcTest`: R2 pelo `@Valid`, formato do `ErroDTO`, `X-Request-Id`). Mais 5 testes ponta a ponta com PostgreSQL e RabbitMQ reais | `src/test/java/api/` |
| Testes rodam com `./mvnw test` sem intervenção | Os unitários não precisam de nada; o E2E é pulado sem Docker | `pom.xml` (Surefire) |

Além disso, `/actuator/health` mostra o banco e o RabbitMQ, e o contador `gamestore_compras_total{resultado="sucesso|r1_sem_estoque|r3_sem_saldo"}` mostra quantas compras a loja fecha e quantas as regras barram. Exemplo de log de uma compra:

```text
INFO [demo-123] api.service.CompraService : Compra 2 finalizada: João pagou 50.00 (saldo restante 450.00)
INFO [demo-123] api.observabilidade.RequisicaoIdFilter : POST /compra -> 200 (20 ms)
WARN [562456c9] api.controller.ApiExceptionHandler : POST /compra recusada com 400: O carrinho 2 já foi finalizado
WARN [] api.service.ReposicaoService : Repor "Pokemon": restam 2 (mínimo 2)
```

### C★: Mensageiro Interestelar

```text
POST /compra ─> CompraService ─(depois do commit)─> CompraEventoPublisher
                                                          │
                                        [exchange gamestore.eventos] ──compra.*──> [fila gamestore.compras]
                                                                                         │
                                                                              CompraEventoListener
                                                                          ─> ReposicaoService (ranking e reposição)
```

| Critério | Como foi implementado | Onde |
| --- | --- | --- |
| Producer publicando em broker real via Docker | `CompraEventoPublisher` publica `compra.finalizada` e `compra.estornada` na exchange `gamestore.eventos` do RabbitMQ, que sobe pelo `docker-compose.yml` | `messaging/CompraEventoPublisher`, `config/RabbitConfig`, `docker-compose.yml` |
| Consumer separado, assíncrono | `CompraEventoListener` (`@RabbitListener`) lê a fila `gamestore.compras` em outra thread, depois que `POST /compra` já respondeu, e o `ReposicaoService` atualiza ranking e reposição, com idempotência (o mesmo evento duas vezes não conta em dobro) | `messaging/CompraEventoListener`, `service/ReposicaoService` |
| Broker atrasado ou fora do ar não trava a rota | O evento só é publicado **depois do commit** (`@TransactionalEventListener AFTER_COMMIT`), **em outra thread** (`@Async`, pool pequeno), com timeout de conexão de 2 s; a falha vira `WARN` | `config/AsyncConfig`, `application.properties` |

**Como ver funcionando na demo:** `docker compose stop rabbitmq`, faça uma compra e veja `POST /compra` responder `200` na hora, com o `WARN "Não foi possível publicar compra.finalizada"` no log; `docker compose start rabbitmq` e as próximas compras voltam a atualizar o ranking. O teste `GameStoreE2ETest` automatiza exatamente isso (derruba o RabbitMQ de verdade e confere `200` em menos de 3 s).

## Documentação

| Documento | O que tem |
| --- | --- |
| [Plano da carta](docs/plano-da-carta.md) | Entrega 01: carta, entidades e rotas afetadas, dependências, maior risco |
| [Modelo de domínio](docs/modelo-de-dominio.md) | Entidades, relacionamentos, diagrama ER, migrations |
| [Contrato da API](docs/contrato-da-api.md) | Todas as rotas, DTOs, exemplos e erros |
| [OpenAPI](docs/openapi.json) | O contrato em JSON, importável no Postman |
| [Roteiro da apresentação](docs/roteiro-apresentacao.md) | Os 15 minutos, passo a passo |
