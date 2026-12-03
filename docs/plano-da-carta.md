# Plano da Carta (Entrega 01)

**Equipe:** Pedro Dal Ponte, José Dos Santos, Thales Vaz
**Tema:** GameStore, revenda de mídias físicas de jogos
**Carta sorteada:** C2, Caixa de Vidro (Aula 13: Observabilidade e Testes)
**Extra escolhido:** C★, Mensageiro Interestelar (mensageria com RabbitMQ)
**Aplicação prática:** Processamento em Tempo Real

## A ideia em uma frase

Cada compra finalizada vira um evento no RabbitMQ; um consumer processa o evento em segundo plano, atualiza o ranking de mais vendidos e marca as mídias que precisam de reposição. Tudo isso fica visível nos logs (C2) e coberto por testes JUnit (C2).

```text
POST /compra ──> CompraService ──(depois do commit)──> CompraEventoPublisher
                                                         │
                                       [exchange gamestore.eventos]
                                                         │ compra.*
                                          [fila gamestore.compras]
                                                         │
                                               CompraEventoListener
                                   (unidadesVendidas, precisaReposicao, log WARN)
```

## C2: critérios de aceite e como vamos cumprir

| Critério | Como |
|---|---|
| Operações críticas geram log com nível apropriado | SLF4J em todos os Services: `INFO` em criar, atualizar, excluir, finalizar e estornar compra; `WARN` quando R1, R2 ou R3 barram, quando algo não é encontrado ou quando o broker está fora; `ERROR` em erro inesperado (500). Cada linha leva o `requisicaoId` (filtro `RequisicaoIdFilter`, cabeçalho `X-Request-Id`). Além do console, o log sai em JSON (formato ECS) em `logs/gamestore.json`. |
| Suíte JUnit cobrindo um Service, sucesso e erro | Testes unitários com Mockito para `CompraService`, `CarrinhoService`, `ProdutoService`, `ClienteService`, o publisher e o listener. E2E com Testcontainers (PostgreSQL e RabbitMQ reais). |
| Testes rodam com `./mvnw test` sem intervenção | Os unitários não precisam de nada. Os E2E usam `@Testcontainers(disabledWithoutDocker = true)`: sem Docker eles são pulados, nunca quebram o build. |
| Integração faz sentido no tema | Os logs e as métricas falam a língua da loja: compra barrada por R1 ou R3, estoque baixo, saldo debitado. |

## C★: critérios de aceite e como vamos cumprir

| Critério | Como |
|---|---|
| Producer publicando em broker real via Docker | Serviço `rabbitmq` no `docker-compose.yml`; `CompraEventoPublisher` com `RabbitTemplate` |
| Consumer separado e assíncrono | `CompraEventoListener` com `@RabbitListener`, em outra thread, fora da requisição HTTP |
| Broker atrasado ou fora não trava a rota | O evento só é publicado depois do commit da compra, e qualquer `AmqpException` vira um `WARN` no log. `POST /compra` responde 200 com o RabbitMQ parado |

## Entidades e rotas afetadas

| O quê | Mudança |
|---|---|
| `Produto` | Campos novos `estoqueMinimo`, `unidadesVendidas`, `precisaReposicao` (migration `V6`) |
| `Compra` | Campo novo `eventoProcessado`, para o consumer não processar a mesma compra duas vezes |
| `GET /produtos` | Paginação, ordenação e filtros (`nome`, `precoMin`, `precoMax`, `emEstoque`, `precisaReposicao`); `sort=unidadesVendidas,desc` é o ranking |
| `POST /compra` | Publica `compra.finalizada` |
| `DELETE /compra/{id}` | Nova: estorna a compra (devolve saldo e estoque) e publica `compra.estornada` |
| Demais entidades | CRUD completo, paginação e filtros (requisitos obrigatórios) |

Nenhuma entidade nova foi criada para encaixar a aplicação: tudo usa `Produto` e `Compra`, que já existiam.

## Dependências novas no `pom.xml`

- `spring-boot-starter-amqp` (RabbitMQ)
- `spring-boot-starter-actuator` e `micrometer-registry-prometheus` (saúde e métricas)
- `spring-boot-starter-test` (JUnit 5, Mockito, AssertJ), `spring-boot-testcontainers`, `org.testcontainers:postgresql`, `org.testcontainers:rabbitmq`, `org.testcontainers:junit-jupiter`, `org.awaitility:awaitility` (escopo de teste)

## Maior risco

Compra e evento ficarem inconsistentes: se o evento sair antes do commit e a transação falhar, o consumer processaria uma compra que não existe. Por isso o evento só sai depois do commit (`@TransactionalEventListener(phase = AFTER_COMMIT)`). O risco contrário, o broker cair e o evento se perder, é aceito e fica registrado como `WARN` e como limitação no README.
