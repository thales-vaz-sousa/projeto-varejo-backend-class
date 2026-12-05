// Define o pacote da mensageria (carta C★ Mensageiro Interestelar).
package api.messaging;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

import api.config.RabbitConfig;
import api.dto.CompraEventoDTO;
import api.observabilidade.FeedEventos;
import api.service.ReposicaoService;

// CAMADA: Messaging (Aula 12)
// RESPONSABILIDADE: o lado que CONSOME. Lê a fila sozinho, em outra thread, fora da requisição HTTP:
//                   POST /compra já respondeu quando isto roda. Não tem regra: só entrega a
//                   mensagem ao ReposicaoService (que cuida de ranking e reposição).
// SITUAÇÃO: implementada.
@Component
public class CompraEventoListener {

    private static final Logger log = LoggerFactory.getLogger(CompraEventoListener.class);

    private final ReposicaoService reposicaoService;
    private final FeedEventos feed;

    public CompraEventoListener(ReposicaoService reposicaoService, FeedEventos feed) {
        this.reposicaoService = reposicaoService;
        this.feed = feed;
    }

    @RabbitListener(queues = RabbitConfig.FILA_COMPRAS)
    public void receber(CompraEventoDTO evento) {
        log.info("Evento recebido: {} da compra {} (cliente {}, total {})",
                evento.tipo(), evento.compraId(), evento.clienteId(), evento.valorTotal());
        feed.registrar("consumido", "fila " + RabbitConfig.FILA_COMPRAS + " → consumer: compra."
                + evento.tipo().toLowerCase() + " da compra #" + evento.compraId());
        reposicaoService.processar(evento);
    }
}
