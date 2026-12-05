package api.messaging;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import api.observabilidade.FeedEventos;
import api.dto.CompraEventoDTO;
import api.service.ReposicaoService;

// Carta C★: o listener não tem regra, só entrega a mensagem ao ReposicaoService.
class CompraEventoListenerTest {

    @Test
    @DisplayName("a mensagem recebida da fila chega ao ReposicaoService")
    void entregaAoService() {
        ReposicaoService service = mock(ReposicaoService.class);
        CompraEventoDTO evento = new CompraEventoDTO("FINALIZADA", 10L, 3L, BigDecimal.TEN,
                List.of(new CompraEventoDTO.Item(7L, 1)), Instant.now());

        new CompraEventoListener(service, new FeedEventos()).receber(evento);

        verify(service).processar(evento);
    }
}
