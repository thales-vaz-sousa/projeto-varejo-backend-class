// Define o pacote da mensageria (carta C★ Mensageiro Interestelar).
package api.messaging;

import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import api.config.RabbitConfig;
import api.dto.CompraEventoDTO;
import api.model.Compra;
import api.observabilidade.FeedEventos;

// CAMADA: Messaging (Aula 12)
// RESPONSABILIDADE: o lado que PUBLICA. O CompraService avisa "isto aconteceu" e segue a vida,
//                   sem saber quem escuta. Duas garantias, que são os critérios da carta C★:
//
//   1. SÓ DEPOIS DO COMMIT (@TransactionalEventListener AFTER_COMMIT): se a compra for desfeita,
//      nenhum evento sai. O consumer nunca processa uma compra que não existe.
//   2. NUNCA TRAVA A ROTA: roda em outra thread (@Async) e engole AmqpException. Com o RabbitMQ
//      lento ou fora do ar, POST /compra continua respondendo 200 normalmente; o problema
//      vira um WARN no log. O custo aceito: o evento daquela compra se perde (ver "Limitações" no README).
// SITUAÇÃO: implementada.
@Component
public class CompraEventoPublisher {

    private static final Logger log = LoggerFactory.getLogger(CompraEventoPublisher.class);

    private final RabbitTemplate rabbitTemplate;
    // Painel "Ao Vivo": cada publicação (ou falha) vira uma linha do feed.
    private final FeedEventos feed;

    public CompraEventoPublisher(RabbitTemplate rabbitTemplate, FeedEventos feed) {
        this.rabbitTemplate = rabbitTemplate;
        this.feed = feed;
    }

    // Chamado pelo Spring depois do commit, em uma thread do eventosExecutor (AsyncConfig).
    @Async("eventosExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void aoMudarCompra(CompraEvento evento) {
        publicar(evento.tipo(), evento.compra());
    }

    // Monta o evento e manda para a exchange com a routing key "compra.<tipo>".
    public void publicar(String tipo, Compra compra) {
        CompraEventoDTO dto = new CompraEventoDTO(
                tipo.toUpperCase(),
                compra.getId(),
                compra.getCliente().getId(),
                compra.getValorTotal(),
                compra.getCarrinho().getItens().stream()
                        .map(item -> new CompraEventoDTO.Item(item.getProduto().getId(), item.getQuantidade()))
                        .toList(),
                Instant.now());
        try {
            rabbitTemplate.convertAndSend(RabbitConfig.EXCHANGE, "compra." + tipo, dto);
            log.info("Evento publicado: compra.{} (compra {})", tipo, compra.getId());
            feed.registrar("publicado", "compra." + tipo + " → exchange " + RabbitConfig.EXCHANGE
                    + " · compra #" + compra.getId() + " de " + compra.getCliente().getNome()
                    + ", R$ " + compra.getValorTotal() + " (" + dto.itens().size() + " item(ns))");
        } catch (AmqpException e) {
            // A compra já está gravada no banco: o broker fora do ar não pode derrubar nada.
            log.warn("Não foi possível publicar compra.{} (compra {}): {}", tipo, compra.getId(), e.getMessage());
            feed.registrar("falha", "não foi possível publicar compra." + tipo + " (compra #" + compra.getId()
                    + "): broker fora do ar? A compra continua gravada.");
        }
    }
}
