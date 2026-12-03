# Autoavaliação

Conferência do projeto contra os critérios de avaliação, com a evidência de cada um. Atualizada para a entrega final (N3).

## Etapa 1 (N2): os 10 critérios de `Aula 10-11/AVALIACAO.md`

| Critério | Marca | Evidência |
|---|---|---|
| P1 A API sobe seguindo o README | ✅ | `README.md`, seção 8 "Como executar localmente" (`docker compose up --build`) |
| P2 Cada classe no pacote da sua camada | ✅ | `src/main/java/api/` (controller, service, repository, model, dto, mapper...); mapa no `README.md`, seção 5 "Arquitetura em camadas" |
| P3 Migrations e `@Entity` de todas as tabelas, e a API sobe | ✅ | `V1` a `V7` em `src/main/resources/db/migration/`; `spring.jpa.hibernate.ddl-auto=validate` confere as `@Entity` contra o banco na subida |
| P4 DTOs de entrada e de saída de todas as entidades | ✅ | Records em `dto/`; nenhuma rota devolve uma `@Entity` |
| P5 Repository, Mapper, Service e Controller de todas, com o comentário no topo, e o mapa da estrutura | ✅ | As classes das pastas; o `ItemCarrinho` é mexido pelo `CarrinhoService` (justificado no `README.md`, seção 5 "CRUD por entidade") |
| P6 API simples: `POST`, `GET` e `GET /{id}`, com `400` e `404` | ✅ | Produtos, clientes, carrinhos e compras, no Swagger e no `README.md`, seção 6 |
| P7 No mínimo 3 regras de negócio implementadas, com `400` quando violadas | ✅ | R1 em `CarrinhoService` e `CompraService` (`POST /carrinho/{id}/itens`, `PUT /carrinho/{id}`, `POST /compra`); R2 em `ProdutoRequestDTO` e `ProdutoService` (`POST` e `PUT /produto`); R3 em `CompraService` (`POST /compra`) |
| P8 As regras atendem ao problema e ao tema | ✅ | `README.md`, seção 2 "O problema": vender mídia que já acabou e vender sem saldo são os erros mais caros da loja |
| P9 Código igual ao desenho | ✅ | `docs/modelo-de-dominio.md` e `docs/contrato-da-api.md` |
| P10 README completo e bem escrito | ✅ | `README.md`, conferido no GitHub |

## Projeto Final (N3): o checklist de `projeto-final.md`

| Item | Marca | Evidência |
|---|---|---|
| Camadas Controller → Service → Repository | ✅ | `README.md`, seção 5 "Arquitetura em camadas" |
| 3+ entidades JPA, duas relacionadas por `@OneToMany` | ✅ | `Carrinho` → `ItemCarrinho` (`@OneToMany`), `Cliente`, `Produto`, `Compra` |
| Service com CRUD por entidade | ✅ | `README.md`, seção 5 "CRUD por entidade" (compra não se edita, por regra) |
| DTOs, Bean Validation e `@RestControllerAdvice` | ✅ | `dto/`, `controller/ApiExceptionHandler` |
| Paginação, ordenação e filtros nas listagens | ✅ | `GET /produtos`, `/clientes`, `/carrinhos`, `/compras` |
| PostgreSQL pelo `docker-compose.yml`, Swagger, `.env` commitado | ✅ | `docker-compose.yml`, `/swagger-ui.html`, `.env` |
| Carta C2 Caixa de Vidro: log por nível nas operações críticas | ✅ | `INFO` nos Services, `WARN` e `ERROR` no `ApiExceptionHandler`, `requisicaoId` em toda linha (inclusive nos eventos assíncronos), JSON em `logs/gamestore.json` |
| Carta C2: suíte JUnit cobrindo um Service, sucesso e erro | ✅ | `src/test/java/api/`: testes unitários dos Services, da validação (`@WebMvcTest`) e da mensageria, mais o E2E com Testcontainers |
| Carta C2: `./mvnw test` sem intervenção | ✅ | O E2E é pulado sozinho sem Docker |
| Extra C★ Mensageiro Interestelar | ✅ | `README.md`, seção 9; `GameStoreE2ETest` derruba o RabbitMQ e confere `200` |
| README: integrantes e papel de cada um | ⚠️ | Papéis ainda a definir pela equipe (`README.md`, seção 1) |
