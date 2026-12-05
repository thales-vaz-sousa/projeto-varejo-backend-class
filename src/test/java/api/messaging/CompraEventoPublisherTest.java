package api.messaging;

import static api.support.Fabrica.carrinho;
import static api.support.Fabrica.cliente;
import static api.support.Fabrica.compra;
import static api.support.Fabrica.produto;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.AmqpConnectException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

import api.observabilidade.FeedEventos;
import api.config.RabbitConfig;
import api.dto.CompraEventoDTO;
import api.model.Carrinho;
import api.model.Compra;

// Carta C★: o lado que PUBLICA. O RabbitTemplate é um dublê: o teste confere para onde a mensagem
// vai e o que ela leva, e que o broker fora do ar não derruba nada.
class CompraEventoPublisherTest {

    private RabbitTemplate rabbit;
    private CompraEventoPublisher publisher;
    private Compra compra;

    @BeforeEach
    void preparar() {
        rabbit = mock(RabbitTemplate.class);
        publisher = new CompraEventoPublisher(rabbit, new FeedEventos());
        Carrinho carrinho = carrinho(1, cliente(3, "João", "0"));
        carrinho.adicionarItem(produto(7, "Donkey Kong", "89.90", 5), 2);
        compra = compra(10, carrinho);
    }

    @Test
    @DisplayName("publica na exchange gamestore.eventos com a routing key compra.finalizada")
    void publicaFinalizada() {
        publisher.publicar(CompraEvento.FINALIZADA, compra);

        ArgumentCaptor<CompraEventoDTO> mensagem = ArgumentCaptor.forClass(CompraEventoDTO.class);
        verify(rabbit).convertAndSend(eq(RabbitConfig.EXCHANGE), eq("compra.finalizada"), mensagem.capture());
        assertThat(mensagem.getValue().tipo()).isEqualTo("FINALIZADA");
        assertThat(mensagem.getValue().compraId()).isEqualTo(10L);
        assertThat(mensagem.getValue().clienteId()).isEqualTo(3L);
        assertThat(mensagem.getValue().valorTotal()).isEqualByComparingTo("179.80");
        assertThat(mensagem.getValue().itens()).containsExactly(new CompraEventoDTO.Item(7L, 2));
    }

    @Test
    @DisplayName("estorno usa a routing key compra.estornada")
    void publicaEstornada() {
        publisher.publicar(CompraEvento.ESTORNADA, compra);

        verify(rabbit).convertAndSend(eq(RabbitConfig.EXCHANGE), eq("compra.estornada"), any(CompraEventoDTO.class));
    }

    @Test
    @DisplayName("broker fora do ar: o erro é engolido (vira WARN), a compra não é afetada")
    void brokerForaDoAr() {
        doThrow(new AmqpConnectException(new java.net.ConnectException("Connection refused")))
                .when(rabbit).convertAndSend(any(String.class), any(String.class), any(Object.class));

        assertThatCode(() -> publisher.publicar(CompraEvento.FINALIZADA, compra)).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("o ouvinte do commit entrega o evento interno ao publish")
    void aoMudarCompra() {
        publisher.aoMudarCompra(new CompraEvento(CompraEvento.FINALIZADA, compra));

        verify(rabbit).convertAndSend(eq(RabbitConfig.EXCHANGE), eq("compra.finalizada"), any(CompraEventoDTO.class));
    }
}
