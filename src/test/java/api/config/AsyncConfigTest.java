package api.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;

// Carta C2: o evento da compra é publicado em outra thread (@Async). Este teste garante que o
// requisicaoId da requisição vai junto, para o log do Publisher sair com o mesmo id.
class AsyncConfigTest {

    @AfterEach
    void limpar() {
        MDC.clear();
    }

    @Test
    @DisplayName("o requisicaoId da requisição chega à thread do evento e é limpo no fim")
    void levaOMdcParaAOutraThread() throws Exception {
        MDC.put("requisicaoId", "demo-123");
        AtomicReference<String> visto = new AtomicReference<>();
        AtomicReference<String> depois = new AtomicReference<>("nao-rodou");

        Runnable decorada = AsyncConfig.comMdcDaRequisicao(() -> visto.set(MDC.get("requisicaoId")));
        MDC.clear(); // a requisição terminou: o MDC da thread do Tomcat foi limpo

        Thread outra = new Thread(() -> {
            decorada.run();
            depois.set(MDC.get("requisicaoId"));
        });
        outra.start();
        outra.join();

        assertThat(visto.get()).isEqualTo("demo-123");
        assertThat(depois.get()).isNull(); // não vaza para o próximo evento da mesma thread
    }
}
