// Declara o pacote das classes de configuração da aplicação.
package api.config;

import java.util.Map;
import java.util.concurrent.Executor;

import org.slf4j.MDC;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

// CAMADA: Config (carta C★ Mensageiro Interestelar)
// RESPONSABILIDADE: o pool de threads que publica os eventos fora da requisição HTTP.
//                   Pequeno e com fila limitada de propósito: se o RabbitMQ travar, no máximo
//                   essas threads ficam presas, nunca as do Tomcat que atendem os clientes.
//                   Fila cheia = o evento é descartado (DiscardPolicy), e a rota segue respondendo.
//                   C2: o TaskDecorator leva o requisicaoId (MDC) da requisição para a thread do evento,
//                   então o log do Publisher ("Evento publicado" ou o WARN do broker fora) sai com o
//                   mesmo id da requisição que fez a compra.
// SITUAÇÃO: implementada.
@Configuration
@EnableAsync
public class AsyncConfig {

    @Bean("eventosExecutor")
    public Executor eventosExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(2);
        executor.setQueueCapacity(500);
        executor.setThreadNamePrefix("eventos-");
        executor.setTaskDecorator(AsyncConfig::comMdcDaRequisicao);
        executor.setRejectedExecutionHandler(new java.util.concurrent.ThreadPoolExecutor.DiscardPolicy());
        return executor;
    }

    // Copia o MDC da thread que agendou a tarefa (a do Tomcat) para a thread do pool, e limpa no fim
    // (a thread do pool é reaproveitada: sem limpar, o id vazaria para o próximo evento).
    static Runnable comMdcDaRequisicao(Runnable tarefa) {
        Map<String, String> mdc = MDC.getCopyOfContextMap();
        return () -> {
            if (mdc != null) {
                MDC.setContextMap(mdc);
            }
            try {
                tarefa.run();
            } finally {
                MDC.clear();
            }
        };
    }
}
