# Roteiro da apresentação (15 minutos)

Tempo total: 5 min de organização, **15 min de apresentação**, 5 min de perguntas. Os três integrantes precisam estar presentes. Os tempos abaixo somam 15 minutos.

## Antes de entrar (organização, 5 min)

- Docker Desktop aberto. `docker compose up --build` já rodou uma vez (as imagens estão baixadas) e `docker compose ps` mostra postgres, rabbitmq e api **healthy**.
- Abertas em abas: Swagger (`http://localhost:8080/swagger-ui.html`), painel do RabbitMQ (`http://localhost:15672`, usuário e senha `gamestore`), e o terminal com `docker compose logs -f api`.
- Banco limpo para a demo: `docker compose down -v && docker compose up -d`.
- Um terminal com `./mvnw test` pronto (JDK 25).

## Roteiro

| Min | Quem | O que mostrar | Ponto da rubrica |
| --- | --- | --- | --- |
| 0:00 | Todos | Quem é cada um e o papel de cada um no projeto | Integrantes e papéis |
| 1:00 | Pedro | Tema e problema: loja de revenda de jogos físicos, estoque de 1 ou 2 unidades por mídia, risco de vender o que não existe. Aplicação escolhida: **Processamento em Tempo Real** (ranking e reposição) | Tema e aplicação, Criatividade |
| 3:00 | José | Arquitetura: Controller → Service → Repository, DTOs, 5 entidades e relacionamentos (diagrama de `docs/modelo-de-dominio.md`), onde moram R1, R2 e R3 | Arquitetura, Código |
| 5:00 | Thales | **Demo das regras** no Swagger: cadastra mídia (estoque 3) e cliente; R1 barra 5 unidades; R3 barra por saldo zero; recarrega saldo; compra passa. Mostrar paginação e filtros em `GET /produtos` | Demo ao vivo |
| 8:00 | Thales | **Demo C★ Mensageiro**: logo após a compra, `GET /produtos?precisaReposicao=true` e `?sort=unidadesVendidas,desc` já mostram o efeito do consumer; mostrar o log `Repor "...": restam 2`. Mostrar a fila e a exchange no painel do RabbitMQ | Carta secreta (Extra) |
| 10:00 | Thales | **Broker fora do ar**: `docker compose stop rabbitmq`, compra de novo, `POST /compra` responde `200` na hora, `WARN` no log. `docker compose start rabbitmq` e a próxima compra volta a atualizar o ranking | Critério: rota nunca trava |
| 11:30 | José | **Demo C2 Caixa de Vidro**: o log da requisição com o mesmo `requisicaoId` em todas as linhas (INFO, WARN, ERROR), `logs/gamestore.json`, `/actuator/health` e a métrica `gamestore_compras_total`; rodar `./mvnw test` e mostrar 62 testes verdes (57 unitários + 5 E2E com Testcontainers) | Carta sorteada |
| 14:00 | Pedro | README: percorrer o índice (os 9 itens do checklist) e mostrar a seção "Limitações" | README |
| 15:00 | | Fim. Perguntas | |

## Se algo der errado

- API não sobe: `docker compose logs api`; quase sempre é o banco ainda iniciando, e a API reinicia sozinha quando o healthcheck passa.
- RabbitMQ não volta depois do `stop`: `docker compose start rabbitmq` e esperar 10 s (healthcheck). A API reconecta sozinha.
- `./mvnw test` lento: o E2E baixa as imagens na primeira vez. Rodar antes da apresentação.
- Plano B se o Docker falhar: mostrar o `docker-compose.yml`, o `docs/openapi.json` e o resultado dos testes unitários (`./mvnw test -Dtest='!GameStoreE2ETest'`).

## Perguntas prováveis

| Pergunta | Resposta curta |
| --- | --- |
| Por que o evento sai depois do commit? | Se a compra for desfeita por erro, nenhum evento sai: o consumer nunca processa compra que não existe (`AFTER_COMMIT`) |
| O que acontece com o evento se o RabbitMQ cair? | Se perde (limitação do README); estoque e saldo continuam certos porque estão na compra. A solução seria um outbox |
| E se a mesma mensagem chegar duas vezes? | O consumer é idempotente: a compra guarda `vendaProcessada` e `estornoProcessado` |
| Por que o E2E é pulado sem Docker? | Para o `./mvnw test` nunca falhar por falta de Docker; os unitários já cobrem as regras |
| Por que não tem `PUT /compra`? | O que foi pago não muda: corrige-se estornando e comprando de novo |
