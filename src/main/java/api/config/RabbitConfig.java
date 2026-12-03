// Declara o pacote das classes de configuração da aplicação.
package api.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// CAMADA: Config (carta C★ Mensageiro Interestelar, Aula 12)
// RESPONSABILIDADE: declarar a topologia do RabbitMQ: exchange, fila e a ligação (binding) entre elas.
//                   O Spring cria tudo no broker na primeira conexão, se ainda não existir.
//
//   CompraService ─> Publisher ─> [exchange gamestore.eventos] ──(compra.*)──> [fila gamestore.compras] ─> Listener
//
// SITUAÇÃO: implementada.
@Configuration
public class RabbitConfig {

    // Nome da exchange: quem publica manda para ela, nunca direto para a fila.
    public static final String EXCHANGE = "gamestore.eventos";

    // Nome da fila lida pelo CompraEventoListener.
    public static final String FILA_COMPRAS = "gamestore.compras";

    // Padrão de roteamento: "compra.finalizada" e "compra.estornada" casam com "compra.*".
    public static final String ROUTING_KEY_PADRAO = "compra.*";

    // Exchange do tipo topic: roteia pela routing key, aceitando curingas (* e #).
    @Bean
    public TopicExchange gamestoreExchange() {
        return new TopicExchange(EXCHANGE, true, false);
    }

    // Fila durável: sobrevive a um restart do broker, e as compras não se perdem.
    @Bean
    public Queue comprasQueue() {
        return QueueBuilder.durable(FILA_COMPRAS).build();
    }

    // Liga a fila à exchange: "toda mensagem compra.* que chegar na exchange vai para a fila".
    @Bean
    public Binding comprasBinding(Queue comprasQueue, TopicExchange gamestoreExchange) {
        return BindingBuilder.bind(comprasQueue).to(gamestoreExchange).with(ROUTING_KEY_PADRAO);
    }

    // Serializa e desserializa as mensagens como JSON (o padrão seria serialização Java, ilegível no painel).
    @Bean
    public MessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }
}
