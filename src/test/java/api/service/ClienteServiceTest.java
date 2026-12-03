package api.service;

import static api.support.Fabrica.cliente;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import api.dto.ClienteRequestDTO;
import api.dto.ClienteResponseDTO;
import api.dto.SaldoClienteRequestDTO;
import api.mapper.ClienteMapper;
import api.model.Cliente;
import api.repository.CarrinhoRepository;
import api.repository.ClienteRepository;

// Carta C2: teste unitário do ClienteService (saldo e exclusão protegida).
class ClienteServiceTest {

    private ClienteRepository repository;
    private CarrinhoRepository carrinhoRepository;
    private ClienteService service;
    private Cliente joao;

    @BeforeEach
    void preparar() {
        repository = mock(ClienteRepository.class);
        carrinhoRepository = mock(CarrinhoRepository.class);
        service = new ClienteService(repository, carrinhoRepository, new ClienteMapper());
        joao = cliente(1, "João", "10.00");
        when(repository.findById(1L)).thenReturn(Optional.of(joao));
    }

    @Test
    @DisplayName("recarga soma ao saldo atual")
    void recargaSoma() {
        assertThat(service.adicionarSaldo(new SaldoClienteRequestDTO(1L, new BigDecimal("90.00"))).saldo())
                .isEqualByComparingTo("100.00");
    }

    @Test
    @DisplayName("recarga para cliente inexistente: 404")
    void recargaClienteInexistente() {
        when(repository.findById(2L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.adicionarSaldo(new SaldoClienteRequestDTO(2L, BigDecimal.TEN)))
                .isInstanceOf(ClienteNaoEncontradoException.class);
    }

    @Test
    @DisplayName("cliente sem carrinhos pode ser apagado")
    void apagarSemCarrinhos() {
        when(carrinhoRepository.existsByClienteId(1L)).thenReturn(false);

        service.deletar(1L);

        verify(repository).delete((Cliente) joao);
    }

    @Test
    @DisplayName("cliente com carrinhos ou compras não pode ser apagado (histórico)")
    void apagarComCarrinhos() {
        when(carrinhoRepository.existsByClienteId(1L)).thenReturn(true);

        assertThatThrownBy(() -> service.deletar(1L))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageContaining("João");
        verify(repository, never()).delete(any(Cliente.class));
    }

    @Test
    @DisplayName("cadastrar grava o cliente com saldo zerado")
    void cadastrar() {
        when(repository.save(any(Cliente.class))).thenAnswer(inv -> {
            Cliente novo = inv.getArgument(0);
            org.springframework.test.util.ReflectionTestUtils.setField(novo, "id", 7L);
            return novo;
        });

        ClienteResponseDTO resposta = service.criar(new ClienteRequestDTO("Ana", "ana@exemplo.com"));

        assertThat(resposta.id()).isEqualTo(7L);
        assertThat(resposta.saldo()).isEqualByComparingTo(BigDecimal.ZERO);
    }

    @Test
    @DisplayName("atualizar troca nome e e-mail, mas não mexe no saldo")
    void atualizarNaoMexeNoSaldo() {
        ClienteResponseDTO resposta = service.atualizar(1L, new ClienteRequestDTO("João Silva", "joao.silva@exemplo.com"));

        assertThat(resposta.nome()).isEqualTo("João Silva");
        assertThat(joao.getEmail()).isEqualTo("joao.silva@exemplo.com");
        assertThat(joao.getSaldo()).isEqualByComparingTo("10.00");
    }

    @Test
    @DisplayName("atualizar cliente inexistente: 404")
    void atualizarInexistente() {
        when(repository.findById(9L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.atualizar(9L, new ClienteRequestDTO("X", "x@exemplo.com")))
                .isInstanceOf(ClienteNaoEncontradoException.class);
    }
}
