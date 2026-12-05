package api.service;

import static api.support.Fabrica.carrinho;
import static api.support.Fabrica.cliente;
import static api.support.Fabrica.compra;
import static api.support.Fabrica.produto;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import api.observabilidade.FeedEventos;
import api.dto.CompraEventoDTO;
import api.model.Carrinho;
import api.model.Compra;
import api.model.Produto;
import api.repository.CompraRepository;
import api.repository.ProdutoRepository;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;

// Carta C★: o lado que CONSOME. O que o consumer faz com cada evento: ranking, alerta de
// reposição e idempotência (o RabbitMQ pode entregar a mesma mensagem duas vezes).
class ReposicaoServiceTest {

    private CompraRepository compraRepository;
    private ProdutoRepository produtoRepository;
    private SimpleMeterRegistry metricas;
    private FeedEventos feed;
    private ReposicaoService service;

    private Produto produto;
    private Compra compra;

    @BeforeEach
    void preparar() {
        compraRepository = mock(CompraRepository.class);
        produtoRepository = mock(ProdutoRepository.class);
        metricas = new SimpleMeterRegistry();
        feed = new FeedEventos();
        service = new ReposicaoService(compraRepository, produtoRepository, metricas, feed);

        // estoque 5, mínimo 2: a compra de 2 unidades já baixou o estoque para 3 (como o CompraService faz).
        produto = produto(7, "Donkey Kong", "89.90", 5);
        Carrinho carrinho = carrinho(1, cliente(3, "João", "500"));
        carrinho.adicionarItem(produto, 2);
        compra = compra(10, carrinho);
        produto.baixarEstoque(2);
        when(compraRepository.findById(10L)).thenReturn(Optional.of(compra));
        when(produtoRepository.findById(7L)).thenReturn(Optional.of(produto));
    }

    private CompraEventoDTO evento(String tipo, int quantidade) {
        return new CompraEventoDTO(tipo, 10L, 3L, new BigDecimal("179.80"),
                List.of(new CompraEventoDTO.Item(7L, quantidade)), Instant.now());
    }

    private double contagem(String tipo, String resultado) {
        return metricas.counter("gamestore.eventos.consumidos", "tipo", tipo, "resultado", resultado).count();
    }

    @Test
    @DisplayName("compra finalizada soma ao ranking e marca a compra como processada")
    void somaAoRanking() {
        service.processar(evento("FINALIZADA", 2));

        assertThat(produto.getUnidadesVendidas()).isEqualTo(2);
        assertThat(compra.isVendaProcessada()).isTrue();
        assertThat(produto.isPrecisaReposicao()).isFalse(); // estoque 3 > mínimo 2
        assertThat(contagem("FINALIZADA", "processado")).isEqualTo(1.0);
    }

    @Test
    @DisplayName("idempotência: o mesmo evento duas vezes não conta a venda em dobro")
    void eventoDuplicado() {
        service.processar(evento("FINALIZADA", 2));
        service.processar(evento("FINALIZADA", 2));

        assertThat(produto.getUnidadesVendidas()).isEqualTo(2);
        assertThat(contagem("FINALIZADA", "duplicado")).isEqualTo(1.0);
        assertThat(feed.depois(0).eventos()).extracting(e -> e.tipo()).containsExactly("processado", "duplicado");
    }

    @Test
    @DisplayName("estoque no mínimo liga o alerta de reposição")
    void ligaAlertaDeReposicao() {
        produto.baixarEstoque(1); // estoque 2 = mínimo

        service.processar(evento("FINALIZADA", 2));

        assertThat(produto.isPrecisaReposicao()).isTrue();
        // O painel "Ao Vivo" recebe o alerta e o resultado do processamento.
        assertThat(feed.depois(0).eventos()).extracting(e -> e.tipo()).containsExactly("alerta", "processado");
    }

    @Test
    @DisplayName("estorno tira do ranking e desliga o alerta quando o estoque volta")
    void estornoDesfazVenda() {
        service.processar(evento("FINALIZADA", 2));
        produto.baixarEstoque(1); // estoque 2: precisa repor
        assertThat(produto.isPrecisaReposicao()).isTrue();

        produto.reporEstoque(3); // o estorno devolveu as unidades (CompraService)
        service.processar(evento("ESTORNADA", 2));

        assertThat(produto.getUnidadesVendidas()).isZero();
        assertThat(produto.isPrecisaReposicao()).isFalse();
        assertThat(compra.isEstornoProcessado()).isTrue();
    }

    @Test
    @DisplayName("o ranking nunca fica negativo")
    void rankingNaoFicaNegativo() {
        service.processar(evento("ESTORNADA", 5));

        assertThat(produto.getUnidadesVendidas()).isZero();
    }

    @Test
    @DisplayName("evento de compra que não existe é ignorado, sem erro (a mensagem não fica reenfileirando)")
    void compraInexistente() {
        when(compraRepository.findById(99L)).thenReturn(Optional.empty());

        service.processar(new CompraEventoDTO("FINALIZADA", 99L, 3L, BigDecimal.TEN,
                List.of(new CompraEventoDTO.Item(7L, 1)), Instant.now()));

        assertThat(produto.getUnidadesVendidas()).isZero();
        assertThat(contagem("FINALIZADA", "ignorado")).isEqualTo(1.0);
    }
}
