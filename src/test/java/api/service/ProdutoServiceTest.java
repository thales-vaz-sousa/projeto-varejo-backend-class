package api.service;

import static api.support.Fabrica.produto;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import api.dto.ProdutoRequestDTO;
import api.dto.ProdutoResponseDTO;
import api.mapper.ProdutoMapper;
import api.model.Produto;
import api.repository.ProdutoRepository;

// Carta C2: teste unitário do ProdutoService (regra R2 e o CRUD).
class ProdutoServiceTest {

    private ProdutoRepository repository;
    private ProdutoService service;

    @BeforeEach
    void preparar() {
        repository = mock(ProdutoRepository.class);
        service = new ProdutoService(repository, new ProdutoMapper());
    }

    @Test
    @DisplayName("cadastrar grava e devolve o produto com id")
    void cadastrar() {
        when(repository.save(any(Produto.class))).thenReturn(produto(1, "Donkey Kong", "89.90", 5));

        ProdutoResponseDTO resposta = service.criar(new ProdutoRequestDTO("Donkey Kong", new BigDecimal("89.90"), 5, null));

        assertThat(resposta.id()).isEqualTo(1L);
        assertThat(resposta.estoque()).isEqualTo(5);
    }

    @Test
    @DisplayName("R2: nome em branco é recusado mesmo se o DTO escapar da validação")
    void r2NomeEmBranco() {
        assertThatThrownBy(() -> service.criar(new ProdutoRequestDTO("  ", new BigDecimal("10"), 1, null)))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageStartingWith("R2:");
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("atualizar troca nome, preço e estoque")
    void atualizar() {
        Produto produto = produto(1, "Donkey Kong", "89.90", 5);
        when(repository.findById(1L)).thenReturn(Optional.of(produto));

        ProdutoResponseDTO resposta = service.atualizar(1L,
                new ProdutoRequestDTO("Donkey Kong Country", new BigDecimal("99.90"), 7, null));

        assertThat(resposta.nome()).isEqualTo("Donkey Kong Country");
        assertThat(produto.getEstoque()).isEqualTo(7);
    }

    @Test
    @DisplayName("atualizar produto inexistente: 404")
    void atualizarInexistente() {
        when(repository.findById(9L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.atualizar(9L, new ProdutoRequestDTO("X", BigDecimal.ONE, 1, null)))
                .isInstanceOf(ProdutoNaoEncontradoException.class);
    }

    @Test
    @DisplayName("apagar produto que está em carrinhos é recusado (400, não 500)")
    void apagarProdutoEmCarrinho() {
        Produto produto = produto(1, "Donkey Kong", "89.90", 5);
        when(repository.findById(1L)).thenReturn(Optional.of(produto));
        doThrow(new DataIntegrityViolationException("fk")).when(repository).flush();

        assertThatThrownBy(() -> service.deletar(1L))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageContaining("está em carrinhos");
    }

    @Test
    @DisplayName("R2 no atualizar: preço zero é recusado e o produto não muda")
    void r2AtualizarPrecoZero() {
        Produto produto = produto(1, "Donkey Kong", "89.90", 5);
        when(repository.findById(1L)).thenReturn(Optional.of(produto));

        assertThatThrownBy(() -> service.atualizar(1L, new ProdutoRequestDTO("Donkey Kong", BigDecimal.ZERO, 5, null)))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageStartingWith("R2:");
        assertThat(produto.getPreco()).isEqualByComparingTo("89.90");
    }

    @Test
    @DisplayName("R2 no cadastro: estoque negativo é recusado")
    void r2EstoqueNegativo() {
        assertThatThrownBy(() -> service.criar(new ProdutoRequestDTO("Sonic", new BigDecimal("10"), -1, null)))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageStartingWith("R2:");
        verify(repository, never()).save(any());
    }
}
