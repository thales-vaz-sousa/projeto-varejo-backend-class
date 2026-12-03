package api.service;

import static api.support.Fabrica.carrinho;
import static api.support.Fabrica.cliente;
import static api.support.Fabrica.produto;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import api.dto.CarrinhoAtualizacaoRequestDTO;
import api.dto.CarrinhoRequestDTO;
import api.dto.CarrinhoResponseDTO;
import api.dto.ItemCarrinhoRequestDTO;
import api.dto.QuantidadeItemRequestDTO;
import api.mapper.CarrinhoMapper;
import api.model.Carrinho;
import api.model.Cliente;
import api.model.Produto;
import api.repository.CarrinhoRepository;
import api.repository.ClienteRepository;
import api.repository.ProdutoRepository;

// Carta C2: teste unitário do CarrinhoService (regra R1 na hora de montar o carrinho).
class CarrinhoServiceTest {

    private CarrinhoRepository repository;
    private ClienteRepository clienteRepository;
    private ProdutoRepository produtoRepository;
    private CarrinhoService service;

    private Cliente joao;
    private Produto zelda;
    private Carrinho carrinho;

    @BeforeEach
    void preparar() {
        repository = mock(CarrinhoRepository.class);
        clienteRepository = mock(ClienteRepository.class);
        produtoRepository = mock(ProdutoRepository.class);
        service = new CarrinhoService(repository, clienteRepository, produtoRepository, new CarrinhoMapper());

        joao = cliente(1, "João", "0");
        zelda = produto(5, "Disco GameCube - Zelda Wind Waker", "150.00", 2);
        carrinho = carrinho(1, joao);
        when(repository.findById(1L)).thenReturn(Optional.of(carrinho));
        when(produtoRepository.findById(5L)).thenReturn(Optional.of(zelda));
    }

    @Test
    @DisplayName("abrir carrinho para cliente existente")
    void abrirCarrinho() {
        when(clienteRepository.findById(1L)).thenReturn(Optional.of(joao));
        when(repository.save(any(Carrinho.class))).thenReturn(carrinho);

        CarrinhoResponseDTO resposta = service.criar(new CarrinhoRequestDTO(1L));

        assertThat(resposta.clienteNome()).isEqualTo("João");
        assertThat(resposta.itens()).isEmpty();
    }

    @Test
    @DisplayName("abrir carrinho para cliente inexistente: 404 e nada é salvo")
    void abrirCarrinhoClienteInexistente() {
        when(clienteRepository.findById(9L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.criar(new CarrinhoRequestDTO(9L)))
                .isInstanceOf(ClienteNaoEncontradoException.class);
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("adicionar o mesmo produto duas vezes soma a quantidade")
    void somaQuantidade() {
        service.adicionarItem(1L, new ItemCarrinhoRequestDTO(5L, 1));
        CarrinhoResponseDTO resposta = service.adicionarItem(1L, new ItemCarrinhoRequestDTO(5L, 1));

        assertThat(resposta.itens()).hasSize(1);
        assertThat(resposta.itens().getFirst().quantidade()).isEqualTo(2);
        assertThat(resposta.total()).isEqualByComparingTo("300.00");
    }

    @Test
    @DisplayName("R1: a soma do que já está no carrinho com o pedido não pode passar do estoque")
    void r1SomaPassaDoEstoque() {
        service.adicionarItem(1L, new ItemCarrinhoRequestDTO(5L, 2));

        assertThatThrownBy(() -> service.adicionarItem(1L, new ItemCarrinhoRequestDTO(5L, 1)))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageStartingWith("R1:")
                .hasMessageContaining("disponível: 2");
        assertThat(carrinho.quantidadeDoProduto(5L)).isEqualTo(2);
    }

    @Test
    @DisplayName("R1: produto esgotado não entra no carrinho")
    void r1Esgotado() {
        zelda.baixarEstoque(2);

        assertThatThrownBy(() -> service.adicionarItem(1L, new ItemCarrinhoRequestDTO(5L, 1)))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessage("R1: o produto Disco GameCube - Zelda Wind Waker está sem estoque");
    }

    @Test
    @DisplayName("carrinho finalizado não aceita itens")
    void carrinhoFinalizado() {
        carrinho.finalizar();

        assertThatThrownBy(() -> service.adicionarItem(1L, new ItemCarrinhoRequestDTO(5L, 1)))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageContaining("já foi finalizado");
    }

    @Test
    @DisplayName("produto inexistente: 404")
    void produtoInexistente() {
        when(produtoRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.adicionarItem(1L, new ItemCarrinhoRequestDTO(42L, 1)))
                .isInstanceOf(ProdutoNaoEncontradoException.class);
    }

    @Test
    @DisplayName("trocar a quantidade respeita a R1")
    void atualizarItem() {
        service.adicionarItem(1L, new ItemCarrinhoRequestDTO(5L, 1));

        assertThat(service.atualizarItem(1L, 5L, new QuantidadeItemRequestDTO(2)).total())
                .isEqualByComparingTo("300.00");
        assertThatThrownBy(() -> service.atualizarItem(1L, 5L, new QuantidadeItemRequestDTO(3)))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageStartingWith("R1:");
    }

    @Test
    @DisplayName("tirar um produto que não está no carrinho: 404")
    void removerItemAusente() {
        assertThatThrownBy(() -> service.removerItem(1L, 5L))
                .isInstanceOf(RecursoNaoEncontradoException.class)
                .hasMessageContaining("não está no carrinho");
    }

    @Test
    @DisplayName("apagar carrinho finalizado é recusado")
    void apagarFinalizado() {
        carrinho.finalizar();

        assertThatThrownBy(() -> service.deletar(1L)).isInstanceOf(RegraDeNegocioException.class);
        verify(repository, never()).delete(any(Carrinho.class));
    }

    // ----------------------------------------------------------------- PUT /carrinho/{id}

    @Test
    @DisplayName("PUT /carrinho: a lista substitui os itens (sai o que não veio, repetidos somam)")
    void atualizarSubstituiItens() {
        Produto mario = produto(6, "Cartucho N64 - Mario 64", "120.00", 5);
        when(produtoRepository.findById(6L)).thenReturn(Optional.of(mario));
        carrinho.adicionarItem(zelda, 1);

        CarrinhoResponseDTO resposta = service.atualizar(1L, new CarrinhoAtualizacaoRequestDTO(List.of(
                new ItemCarrinhoRequestDTO(6L, 2), new ItemCarrinhoRequestDTO(6L, 1))));

        assertThat(resposta.itens()).hasSize(1);
        assertThat(carrinho.quantidadeDoProduto(5L)).isZero();   // Zelda saiu
        assertThat(carrinho.quantidadeDoProduto(6L)).isEqualTo(3); // 2 + 1
        assertThat(resposta.total()).isEqualByComparingTo("360.00");
    }

    @Test
    @DisplayName("PUT /carrinho: produto que já estava só troca a quantidade")
    void atualizarMantemItemExistente() {
        carrinho.adicionarItem(zelda, 1);

        service.atualizar(1L, new CarrinhoAtualizacaoRequestDTO(List.of(new ItemCarrinhoRequestDTO(5L, 2))));

        assertThat(carrinho.getItens()).hasSize(1);
        assertThat(carrinho.quantidadeDoProduto(5L)).isEqualTo(2);
    }

    @Test
    @DisplayName("PUT /carrinho: R1 em um item e nada muda (tudo ou nada)")
    void atualizarR1TudoOuNada() {
        Produto mario = produto(6, "Cartucho N64 - Mario 64", "120.00", 5);
        when(produtoRepository.findById(6L)).thenReturn(Optional.of(mario));
        carrinho.adicionarItem(zelda, 1);

        assertThatThrownBy(() -> service.atualizar(1L, new CarrinhoAtualizacaoRequestDTO(List.of(
                new ItemCarrinhoRequestDTO(6L, 1), new ItemCarrinhoRequestDTO(5L, 3))))) // Zelda só tem 2
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageStartingWith("R1:");
        assertThat(carrinho.quantidadeDoProduto(5L)).isEqualTo(1);
        assertThat(carrinho.quantidadeDoProduto(6L)).isZero();
    }

    @Test
    @DisplayName("PUT /carrinho: produto inexistente é 404 e lista vazia esvazia o carrinho")
    void atualizarProdutoInexistenteEListaVazia() {
        carrinho.adicionarItem(zelda, 1);
        when(produtoRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.atualizar(1L,
                new CarrinhoAtualizacaoRequestDTO(List.of(new ItemCarrinhoRequestDTO(99L, 1)))))
                .isInstanceOf(ProdutoNaoEncontradoException.class);
        assertThat(carrinho.getItens()).hasSize(1);

        service.atualizar(1L, new CarrinhoAtualizacaoRequestDTO(List.of()));
        assertThat(carrinho.getItens()).isEmpty();
    }

    @Test
    @DisplayName("PUT /carrinho em carrinho finalizado é recusado")
    void atualizarFinalizado() {
        carrinho.finalizar();

        assertThatThrownBy(() -> service.atualizar(1L, new CarrinhoAtualizacaoRequestDTO(List.of())))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageContaining("já foi finalizado");
    }

    @Test
    @DisplayName("PUT /carrinho: quantidades repetidas que estourariam o int são recusadas (R1), sem mexer no carrinho")
    void atualizarSomaQueEstouraOInt() {
        carrinho.adicionarItem(zelda, 1);

        assertThatThrownBy(() -> service.atualizar(1L, new CarrinhoAtualizacaoRequestDTO(List.of(
                new ItemCarrinhoRequestDTO(5L, Integer.MAX_VALUE),
                new ItemCarrinhoRequestDTO(5L, Integer.MAX_VALUE),
                new ItemCarrinhoRequestDTO(5L, 3)))))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageStartingWith("R1:");
        assertThat(carrinho.quantidadeDoProduto(5L)).isEqualTo(1);
    }

    @Test
    @DisplayName("POST /carrinho/{id}/itens: somar ao que já está no carrinho não estoura o int")
    void adicionarSomaQueEstouraOInt() {
        carrinho.adicionarItem(zelda, 1);

        assertThatThrownBy(() -> service.adicionarItem(1L, new ItemCarrinhoRequestDTO(5L, Integer.MAX_VALUE)))
                .isInstanceOf(RegraDeNegocioException.class)
                .hasMessageStartingWith("R1:");
        assertThat(carrinho.quantidadeDoProduto(5L)).isEqualTo(1);
    }
}
