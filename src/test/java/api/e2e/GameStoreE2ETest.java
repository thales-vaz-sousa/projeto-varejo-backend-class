package api.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.containers.RabbitMQContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

// Teste ponta a ponta (C2 + C★): a aplicação INTEIRA numa porta aleatória, com PostgreSQL e RabbitMQ
// de verdade em containers. Faz requisições HTTP reais e passa por controller, service, banco (com as
// migrations do Flyway) e mensageria. Prova que as peças funcionam JUNTAS.
//
// Precisa do Docker aberto. Sem Docker, o teste é PULADO (disabledWithoutDocker) e o
// "./mvnw test" continua verde: os testes unitários já cobrem as regras.
//
// @ServiceConnection: o Spring Boot aponta spring.datasource.* e spring.rabbitmq.* para os containers.
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class GameStoreE2ETest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Container
    @ServiceConnection
    static final RabbitMQContainer rabbit = new RabbitMQContainer("rabbitmq:3.13-management-alpine");

    @Autowired
    TestRestTemplate http;

    // ----------------------------------------------------------------- ajudantes

    @SuppressWarnings("unchecked")
    private Map<String, Object> postar(String url, Map<String, Object> corpo) {
        ResponseEntity<Map> resposta = http.postForEntity(url, corpo, Map.class);
        assertThat(resposta.getStatusCode().is2xxSuccessful()).as("POST " + url + " -> " + resposta.getBody()).isTrue();
        return resposta.getBody();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> obter(String url) {
        return http.getForObject(url, Map.class);
    }

    private int id(Map<String, Object> corpo) {
        return (Integer) corpo.get("id");
    }

    // Monta um carrinho com a quantidade pedida de um produto e finaliza a compra.
    private ResponseEntity<Map> comprar(int clienteId, int produtoId, int quantidade) {
        int carrinhoId = id(postar("/carrinho", Map.of("clienteId", clienteId)));
        postar("/carrinho/" + carrinhoId + "/itens", Map.of("produtoId", produtoId, "quantidade", quantidade));
        return http.postForEntity("/compra", Map.of("carrinhoId", carrinhoId), Map.class);
    }

    @SuppressWarnings("unchecked")
    private int unidadesVendidas(int produtoId) {
        return (Integer) obter("/produto/" + produtoId).get("unidadesVendidas");
    }

    // ----------------------------------------------------------------- testes

    @Test
    @Order(1)
    @DisplayName("a API sobe com PostgreSQL e RabbitMQ reais e o /actuator/health fica UP")
    void saude() {
        Map<String, Object> saude = obter("/actuator/health");

        assertThat(saude.get("status")).isEqualTo("UP");
    }

    @Test
    @Order(2)
    @DisplayName("C2: R1 e R3 barram com 400 e a mensagem diz qual regra")
    void regrasBarram() {
        int produto = id(postar("/produto", Map.of("nome", "Zelda", "preco", 100, "estoque", 1)));
        int cliente = id(postar("/cliente", Map.of("nome", "Ana", "email", "ana@exemplo.com")));

        // R3: sem saldo
        ResponseEntity<Map> semSaldo = comprar(cliente, produto, 1);
        assertThat(semSaldo.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat((String) semSaldo.getBody().get("mensagem")).startsWith("R3:");

        // R1: mais do que o estoque
        int carrinho = id(postar("/carrinho", Map.of("clienteId", cliente)));
        ResponseEntity<Map> semEstoque = http.postForEntity("/carrinho/" + carrinho + "/itens",
                Map.of("produtoId", produto, "quantidade", 2), Map.class);
        assertThat(semEstoque.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat((String) semEstoque.getBody().get("mensagem")).startsWith("R1:");
    }

    @Test
    @Order(3)
    @DisplayName("C★: a compra passa pelo RabbitMQ e o consumer atualiza ranking e reposição em segundo plano")
    void compraChegaAoConsumer() {
        int produto = id(postar("/produto", Map.of("nome", "Donkey Kong", "preco", 50, "estoque", 5)));
        int cliente = id(postar("/cliente", Map.of("nome", "João", "email", "joao@exemplo.com")));
        http.put("/saldo-cliente", Map.of("clienteId", cliente, "valor", 1000));

        ResponseEntity<Map> compra = comprar(cliente, produto, 4);

        // A rota já respondeu 200; o ranking é atualizado depois, pelo consumer (assíncrono).
        assertThat(compra.getStatusCode()).isEqualTo(HttpStatus.OK);
        await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> {
            assertThat(unidadesVendidas(produto)).isEqualTo(4);
            assertThat(obter("/produto/" + produto).get("precisaReposicao")).isEqualTo(true); // sobrou 1 <= mínimo 2
        });

        // Estorno: devolve estoque e saldo, e o consumer desfaz a venda no ranking.
        int compraId = id(compra.getBody());
        http.delete("/compra/" + compraId);
        await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> {
            assertThat(unidadesVendidas(produto)).isZero();
            assertThat(obter("/produto/" + produto).get("estoque")).isEqualTo(5);
        });
    }

    @Test
    @Order(4)
    @DisplayName("C★: com o RabbitMQ FORA DO AR, POST /compra continua respondendo 200")
    void brokerForaDoArNaoTravaARota() {
        int produto = id(postar("/produto", Map.of("nome", "Sonic", "preco", 10, "estoque", 10)));
        int cliente = id(postar("/cliente", Map.of("nome", "Bia", "email", "bia@exemplo.com")));
        http.put("/saldo-cliente", Map.of("clienteId", cliente, "valor", 100));

        rabbit.stop(); // derruba o broker de verdade

        long inicio = System.nanoTime();
        ResponseEntity<Map> compra = comprar(cliente, produto, 1);
        long ms = (System.nanoTime() - inicio) / 1_000_000;

        assertThat(compra.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(ms).as("a rota não pode ficar esperando o broker").isLessThan(3_000);
        // A compra está gravada e o estoque baixou: só o evento se perdeu (vira WARN no log).
        assertThat(obter("/produto/" + produto).get("estoque")).isEqualTo(9);
    }

    @Test
    @Order(5)
    @DisplayName("PUT /carrinho troca os itens no banco de verdade (UNIQUE carrinho+produto) e R2 barra com 400")
    @SuppressWarnings("unchecked")
    void atualizarCarrinhoInteiroEValidarR2() {
        int mario = id(postar("/produto", Map.of("nome", "Mario 64", "preco", 120, "estoque", 5)));
        int zelda = id(postar("/produto", Map.of("nome", "Zelda", "preco", 150, "estoque", 2)));
        int cliente = id(postar("/cliente", Map.of("nome", "Caio", "email", "caio@exemplo.com")));
        int carrinho = id(postar("/carrinho", Map.of("clienteId", cliente)));
        postar("/carrinho/" + carrinho + "/itens", Map.of("produtoId", mario, "quantidade", 1));

        // Mario fica (muda a quantidade) e Zelda entra, numa chamada só.
        http.put("/carrinho/" + carrinho, Map.of("itens", java.util.List.of(
                Map.of("produtoId", mario, "quantidade", 2), Map.of("produtoId", zelda, "quantidade", 1))));
        Map<String, Object> depois = obter("/carrinho/" + carrinho);
        assertThat((java.util.List<Object>) depois.get("itens")).hasSize(2);
        assertThat(((Number) depois.get("total")).doubleValue()).isEqualTo(390.0);

        // R1 em um item: 400 e o carrinho continua igual.
        ResponseEntity<Map> r1 = http.exchange("/carrinho/" + carrinho, org.springframework.http.HttpMethod.PUT,
                new org.springframework.http.HttpEntity<>(Map.of("itens", java.util.List.of(
                        Map.of("produtoId", zelda, "quantidade", 3)))), Map.class);
        assertThat(r1.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(((Number) obter("/carrinho/" + carrinho).get("total")).doubleValue()).isEqualTo(390.0);

        // R2: cadastro com nome em branco.
        ResponseEntity<Map> r2 = http.postForEntity("/produto", Map.of("nome", " ", "preco", 10, "estoque", 1), Map.class);
        assertThat(r2.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(r2.getBody().get("campos").toString()).contains("R2: o nome é obrigatório");
    }
}
