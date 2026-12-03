package api.service;

import static api.support.Fabrica.carrinho;
import static api.support.Fabrica.cliente;
import static api.support.Fabrica.compra;
import static api.support.Fabrica.produto;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.springframework.context.ApplicationEventPublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import api.dto.CompraRequestDTO;
import api.dto.CompraResponseDTO;
import api.mapper.CarrinhoMapper;
import api.mapper.CompraMapper;
import api.messaging.CompraEvento;
import api.model.Carrinho;
import api.model.Cliente;
import api.model.Compra;
import api.model.Produto;
import api.repository.CarrinhoRepository;
import api.repository.CompraRepository;

// Carta C2: teste unitário do CompraService, o coração da loja (regras R1 e R3).
// Os repositórios são dublês (Mockito): o teste não sobe banco nem Spring, roda em milissegundos.
// Os mappers são os de verdade: são classes puras, não vale a pena fingir.
class CompraServiceTest {

    private CompraRepository repository;
    private CarrinhoRepository carrinhoRepository;
    private CompraService service;
    private SimpleMeterRegistry metricas;
    private ApplicationEventPublisher eventos;

    private Cliente joao;
    private Produto donkeyKong;
    private Carrinho carrinho;

    @BeforeEach
    void preparar() {
        repository = mock(CompraRepository.class);
        carrinhoRepository = mock(CarrinhoRepository.class);
        metricas = new SimpleMeterRegistry();
        eventos = mock(ApplicationEventPublisher.class);
        service = new CompraService(repository, carrinhoRepository, new CompraMapper(new CarrinhoMapper()), metricas, eventos);

        joao = cliente(1, "João", "200.00");
        donkeyKong = produto(1, "Fita Super Nintendo - Donkey Kong", "89.90", 3);
        carrinho = carrinho(1, joao);
        when(carrinhoRepository.findById(1L)).thenReturn(Optional.of(carrinho));
        // save devolve a própria compra, com id 10, como o banco faria.
        when(repository.save(any(Compra.class))).thenAnswer(inv -> {
            Compra nova = inv.getArgument(0);
            org.springframework.test.util.ReflectionTestUtils.setField(nova, "id", 10L);
            return nova;
        });
    }

    // Quantas vezes a métrica gamestore.compras{resultado=...} foi incrementada.
    private double contagem(String resultado) {
        return metricas.counter("gamestore.compras", "resultado", resultado).count();
    }

    @Nested
    @DisplayName("finalizar (POST /compra)")
    class Finalizar {

        @Test
        @DisplayName("sucesso: baixa o estoque, debita o saldo, fecha o carrinho e grava a compra")
        void compraComSucesso() {
            carrinho.adicionarItem(donkeyKong, 2);

            CompraResponseDTO resposta = service.finalizar(new CompraRequestDTO(1L));

            assertThat(resposta.id()).isEqualTo(10L);
            assertThat(resposta.valorTotal()).isEqualByComparingTo("179.80");
            assertThat(resposta.estornada()).isFalse();
            assertThat(donkeyKong.getEstoque()).isEqualTo(1);
            assertThat(joao.getSaldo()).isEqualByComparingTo("20.20");
            assertThat(carrinho.isFinalizado()).isTrue();
            verify(repository).save(any(Compra.class));
            assertThat(contagem("sucesso")).isEqualTo(1.0);
            // C★: a compra gera exatamente um evento "finalizada" (o Publisher o leva ao RabbitMQ depois do commit).
            verify(eventos).publishEvent(argThat((CompraEvento e) -> e.tipo().equals(CompraEvento.FINALIZADA)));
        }

        @Test
        @DisplayName("saldo exatamente igual ao total passa (R3 é >=)")
        void saldoExato() {
            Cliente justo = cliente(2, "Ana", "89.90");
            Carrinho doAna = carrinho(2, justo);
            doAna.adicionarItem(donkeyKong, 1);
            when(carrinhoRepository.findById(2L)).thenReturn(Optional.of(doAna));

            service.finalizar(new CompraRequestDTO(2L));

            assertThat(justo.getSaldo()).isEqualByComparingTo(BigDecimal.ZERO);
        }

        @Test
        @DisplayName("R3: saldo menor que o total barra a compra e nada muda")
        void r3SaldoInsuficiente() {
            carrinho.adicionarItem(donkeyKong, 3); // 269.70 > 200.00

            assertThatThrownBy(() -> service.finalizar(new CompraRequestDTO(1L)))
                    .isInstanceOf(RegraDeNegocioException.class)
                    .hasMessageStartingWith("R3:")
                    .hasMessageContaining("João");
            assertThat(donkeyKong.getEstoque()).isEqualTo(3);
            assertThat(joao.getSaldo()).isEqualByComparingTo("200.00");
            assertThat(carrinho.isFinalizado()).isFalse();
            verify(repository, never()).save(any());
            assertThat(contagem("r3_sem_saldo")).isEqualTo(1.0);
            verify(eventos, never()).publishEvent(any(Object.class)); // compra barrada não gera evento
            assertThat(contagem("sucesso")).isZero();
        }

        @Test
        @DisplayName("R1: estoque que acabou depois de pôr no carrinho barra a compra")
        void r1EstoqueAcabou() {
            carrinho.adicionarItem(donkeyKong, 2);
            donkeyKong.baixarEstoque(2); // outra pessoa comprou antes: sobrou 1

            assertThatThrownBy(() -> service.finalizar(new CompraRequestDTO(1L)))
                    .isInstanceOf(RegraDeNegocioException.class)
                    .hasMessageStartingWith("R1:");
            assertThat(contagem("r1_sem_estoque")).isEqualTo(1.0);
            assertThat(joao.getSaldo()).isEqualByComparingTo("200.00");
            verify(repository, never()).save(any());
        }

        @Test
        @DisplayName("R1 com dois produtos: se o segundo não tem estoque, o primeiro também não baixa")
        void r1SegundoItemSemEstoqueNaoBaixaOPrimeiro() {
            Produto sonic = produto(2, "Cartucho Mega Drive - Sonic", "30.00", 1);
            carrinho.adicionarItem(donkeyKong, 1);
            carrinho.adicionarItem(sonic, 1);
            sonic.baixarEstoque(1); // o Sonic acabou depois de entrar no carrinho

            assertThatThrownBy(() -> service.finalizar(new CompraRequestDTO(1L)))
                    .isInstanceOf(RegraDeNegocioException.class)
                    .hasMessageStartingWith("R1:")
                    .hasMessageContaining("Sonic");
            assertThat(donkeyKong.getEstoque()).isEqualTo(3); // nada baixou: a R1 confere tudo antes
            assertThat(joao.getSaldo()).isEqualByComparingTo("200.00");
            assertThat(carrinho.isFinalizado()).isFalse();
            verify(repository, never()).save(any());
        }

        @Test
        @DisplayName("R1: produto com estoque zero barra a compra")
        void r1EstoqueZero() {
            carrinho.adicionarItem(donkeyKong, 1);
            donkeyKong.baixarEstoque(3); // zerou

            assertThatThrownBy(() -> service.finalizar(new CompraRequestDTO(1L)))
                    .isInstanceOf(RegraDeNegocioException.class)
                    .hasMessageContaining("disponível: 0");
        }

        @Test
        @DisplayName("carrinho vazio não vira compra")
        void carrinhoVazio() {
            assertThatThrownBy(() -> service.finalizar(new CompraRequestDTO(1L)))
                    .isInstanceOf(RegraDeNegocioException.class)
                    .hasMessageContaining("vazio");
        }

        @Test
        @DisplayName("carrinho já finalizado não é pago duas vezes")
        void carrinhoJaFinalizado() {
            carrinho.adicionarItem(donkeyKong, 1);
            carrinho.finalizar();

            assertThatThrownBy(() -> service.finalizar(new CompraRequestDTO(1L)))
                    .isInstanceOf(RegraDeNegocioException.class)
                    .hasMessageContaining("já foi finalizado");
            verify(repository, never()).save(any());
        }

        @Test
        @DisplayName("carrinho inexistente: 404")
        void carrinhoInexistente() {
            when(carrinhoRepository.findById(99L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> service.finalizar(new CompraRequestDTO(99L)))
                    .isInstanceOf(CarrinhoNaoEncontradoException.class)
                    .hasMessage("Carrinho não encontrado: 99");
        }
    }

    @Nested
    @DisplayName("estornar (DELETE /compra/{id})")
    class Estornar {

        private Compra compraFeita;

        @BeforeEach
        void comprar() {
            carrinho.adicionarItem(donkeyKong, 2);
            // Compra feita de verdade pelo Service (debita 179.80 e baixa 2 unidades); o repositório
            // devolve a entidade que ele gravou quando o estorno a procurar pelo id.
            service.finalizar(new CompraRequestDTO(1L));
            compraFeita = compra(10, carrinho);
            when(repository.findById(10L)).thenReturn(Optional.of(compraFeita));
        }

        @Test
        @DisplayName("sucesso: devolve o saldo e o estoque e marca a compra")
        void estornoComSucesso() {
            // a compra de 179.80 já foi debitada: saldo 20.20, estoque 1
            CompraResponseDTO resposta = service.estornar(10L);

            assertThat(resposta.estornada()).isTrue();
            verify(eventos).publishEvent(argThat((CompraEvento e) -> e.tipo().equals(CompraEvento.ESTORNADA)));
            assertThat(joao.getSaldo()).isEqualByComparingTo("200.00");
            assertThat(donkeyKong.getEstoque()).isEqualTo(3);
        }

        @Test
        @DisplayName("estornar duas vezes é recusado e não devolve em dobro")
        void estornoDuplo() {
            service.estornar(10L);

            assertThatThrownBy(() -> service.estornar(10L))
                    .isInstanceOf(RegraDeNegocioException.class)
                    .hasMessageContaining("já foi estornada");
            assertThat(joao.getSaldo()).isEqualByComparingTo("200.00");
            assertThat(donkeyKong.getEstoque()).isEqualTo(3);
        }

        @Test
        @DisplayName("compra inexistente: 404")
        void compraInexistente() {
            when(repository.findById(77L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> service.estornar(77L))
                    .isInstanceOf(CompraNaoEncontradaException.class);
        }
    }
}
