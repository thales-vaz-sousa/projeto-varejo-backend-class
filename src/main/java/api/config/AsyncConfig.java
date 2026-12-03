// Declara o pacote das classes de configuração da aplicação.
package api.config;

import java.util.concurrent.Executor;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

// CAMADA: Config (carta C★ Mensageiro Interestelar)
// RESPONSABILIDADE: o pool de threads que publica os eventos fora da requisição HTTP.
//                   Pequeno e com fila limitada de propósito: se o RabbitMQ travar, no máximo
//                   essas threads ficam presas, nunca as do Tomcat que atendem os clientes.
//                   Fila cheia = o evento é descartado (DiscardPolicy), e a rota segue respondendo.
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
        executor.setRejectedExecutionHandler(new java.util.concurrent.ThreadPoolExecutor.DiscardPolicy());
        return executor;
    }
}
