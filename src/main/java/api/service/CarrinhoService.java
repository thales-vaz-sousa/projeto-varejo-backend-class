// Define o pacote da camada de regras de negócio.
package api.service;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import api.dto.CarrinhoAtualizacaoRequestDTO;
import api.dto.CarrinhoRequestDTO;
import api.dto.CarrinhoResponseDTO;
import api.dto.ItemCarrinhoRequestDTO;
import api.dto.QuantidadeItemRequestDTO;
import api.mapper.CarrinhoMapper;
import api.model.Carrinho;
import api.model.Cliente;
import api.model.ItemCarrinho;
import api.model.Produto;
import api.repository.CarrinhoFiltros;
import api.repository.CarrinhoRepository;
import api.repository.ClienteRepository;
import api.repository.ProdutoRepository;

// CAMADA: Service
// RESPONSABILIDADE: abrir o carrinho de um cliente, pôr, trocar e tirar produtos (um a um ou
//                   todos de uma vez, no PUT /carrinho/{id}),
//                   consultá-lo e apagá-lo. O ItemCarrinho é parte do carrinho
//                   (agregado): não tem Service próprio, é sempre mexido por aqui.
// REGRAS: R1 (só entra no carrinho produto com estoque). A conferência final
//         acontece de novo no CompraService, porque o estoque pode mudar entre
//         pôr no carrinho e pagar.
// ROTAS ATENDIDAS: POST /carrinho, GET /carrinhos, GET /carrinho/{id}, PUT /carrinho/{id}, DELETE /carrinho/{id},
//                 POST /carrinho/{id}/itens, PUT e DELETE /carrinho/{id}/itens/{produtoId}.
// SITUAÇÃO: implementada.
@Service
public class CarrinhoService {

    // C2: log das operações críticas (INFO = deu certo; os WARN de regra violada saem no ApiExceptionHandler).
    private static final Logger log = LoggerFactory.getLogger(CarrinhoService.class);

    private final CarrinhoRepository repository;
    private final ClienteRepository clienteRepository;
    private final ProdutoRepository produtoRepository;
    private final CarrinhoMapper mapper;

    public CarrinhoService(CarrinhoRepository repository, ClienteRepository clienteRepository,
                           ProdutoRepository produtoRepository, CarrinhoMapper mapper) {
        this.repository = repository;
        this.clienteRepository = clienteRepository;
        this.produtoRepository = produtoRepository;
        this.mapper = mapper;
    }

    // POST /carrinho: abre um carrinho vazio para o cliente (404 se ele não existir).
    @Transactional
    public CarrinhoResponseDTO criar(CarrinhoRequestDTO dto) {
        Cliente cliente = clienteRepository.findById(dto.clienteId())
                .orElseThrow(() -> new ClienteNaoEncontradoException(dto.clienteId()));
        // A data de criação quem decide é a API.
        Carrinho salvo = repository.save(new Carrinho(cliente, LocalDate.now()));
        log.info("Carrinho {} aberto para o cliente {}", salvo.getId(), cliente.getId());
        return mapper.toResponse(salvo);
    }

    // POST /carrinho/{id}/itens: põe um produto no carrinho.
    @Transactional
    public CarrinhoResponseDTO adicionarItem(Long carrinhoId, ItemCarrinhoRequestDTO dto) {
        Carrinho carrinho = buscarAberto(carrinhoId);
        Produto produto = produtoRepository.findById(dto.produtoId())
                .orElseThrow(() -> new ProdutoNaoEncontradoException(dto.produtoId()));

        // R1: estoque > 0 e suficiente para o que já está no carrinho mais o novo pedido.
        conferirEstoque(produto, somarQuantidades(carrinho.quantidadeDoProduto(produto.getId()), dto.quantidade()));

        carrinho.adicionarItem(produto, dto.quantidade());
        log.info("Carrinho {}: +{} x produto {}", carrinhoId, dto.quantidade(), produto.getId());
        return mapper.toResponse(carrinho);
    }

    // PUT /carrinho/{id}: troca os itens do carrinho de uma vez. A lista enviada substitui a atual:
    // produto que não vier sai, produto que vier fica com a quantidade pedida (repetido na lista soma).
    // Tudo ou nada: se um produto não existe (404) ou fere a R1 (400), o carrinho fica como estava.
    @Transactional
    public CarrinhoResponseDTO atualizar(Long carrinhoId, CarrinhoAtualizacaoRequestDTO dto) {
        Carrinho carrinho = buscarAberto(carrinhoId);

        // Junta repetidos: [{1, 2}, {1, 1}] vira produto 1 com 3 unidades. LinkedHashMap mantém a ordem.
        Map<Long, Integer> pedido = new LinkedHashMap<>();
        for (ItemCarrinhoRequestDTO item : dto.itens()) {
            pedido.merge(item.produtoId(), item.quantidade(), CarrinhoService::somarQuantidades);
        }

        // Primeiro confere TUDO (existência e R1); só depois mexe no carrinho.
        Map<Long, Produto> produtos = new LinkedHashMap<>();
        pedido.forEach((produtoId, quantidade) -> {
            Produto produto = produtoRepository.findById(produtoId)
                    .orElseThrow(() -> new ProdutoNaoEncontradoException(produtoId));
            conferirEstoque(produto, quantidade);
            produtos.put(produtoId, produto);
        });

        // Tira o que não veio, ajusta o que já estava e põe o que é novo. Não apaga e recria os itens
        // de propósito: o banco tem UNIQUE (carrinho_id, produto_id), e o Hibernate faria o INSERT antes do DELETE.
        carrinho.getItens().stream()
                .map(item -> item.getProduto().getId())
                .filter(produtoId -> !pedido.containsKey(produtoId))
                .toList()
                .forEach(carrinho::removerItem);
        pedido.forEach((produtoId, quantidade) -> carrinho.itemDoProduto(produtoId).ifPresentOrElse(
                item -> item.definirQuantidade(quantidade),
                () -> carrinho.adicionarItem(produtos.get(produtoId), quantidade)));

        log.info("Carrinho {} atualizado: {} produto(s), total {}", carrinhoId, pedido.size(), carrinho.calcularTotal());
        return mapper.toResponse(carrinho);
    }

    // PUT /carrinho/{id}/itens/{produtoId}: troca a quantidade de um produto que já está no carrinho.
    @Transactional
    public CarrinhoResponseDTO atualizarItem(Long carrinhoId, Long produtoId, QuantidadeItemRequestDTO dto) {
        Carrinho carrinho = buscarAberto(carrinhoId);
        ItemCarrinho item = carrinho.itemDoProduto(produtoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException(
                        "O produto " + produtoId + " não está no carrinho " + carrinhoId));
        // R1 de novo: a quantidade nova precisa caber no estoque.
        conferirEstoque(item.getProduto(), dto.quantidade());
        item.definirQuantidade(dto.quantidade());
        log.info("Carrinho {}: produto {} agora com {} unidades", carrinhoId, produtoId, dto.quantidade());
        return mapper.toResponse(carrinho);
    }

    // DELETE /carrinho/{id}/itens/{produtoId}: tira um produto do carrinho.
    @Transactional
    public CarrinhoResponseDTO removerItem(Long carrinhoId, Long produtoId) {
        Carrinho carrinho = buscarAberto(carrinhoId);
        if (!carrinho.removerItem(produtoId)) {
            throw new RecursoNaoEncontradoException("O produto " + produtoId + " não está no carrinho " + carrinhoId);
        }
        log.info("Carrinho {}: produto {} retirado", carrinhoId, produtoId);
        return mapper.toResponse(carrinho);
    }

    // GET /carrinhos: uma página de carrinhos, filtrando por cliente e por finalizado se vierem.
    @Transactional(readOnly = true)
    public Page<CarrinhoResponseDTO> listarTodos(Long clienteId, Boolean finalizado, Pageable paginacao) {
        return repository.findAll(CarrinhoFiltros.com(clienteId, finalizado), paginacao).map(mapper::toResponse);
    }

    // DELETE /carrinho/{id}: desiste do carrinho. Carrinho já pago virou compra e não pode sumir.
    @Transactional
    public void deletar(Long id) {
        Carrinho carrinho = buscarAberto(id);
        repository.delete(carrinho);
        log.info("Carrinho {} apagado", id);
    }

    // GET /carrinho/{id}: devolve o carrinho com os itens e o total, ou 404.
    @Transactional(readOnly = true)
    public CarrinhoResponseDTO buscarPorId(Long id) {
        return mapper.toResponse(buscarEntidade(id));
    }

    // Busca a entidade ou lança a exceção que vira 404.
    private Carrinho buscarEntidade(Long id) {
        return repository.findById(id).orElseThrow(() -> new CarrinhoNaoEncontradoException(id));
    }

    // Carrinho que ainda aceita mudanças: existe (senão 404) e não foi pago (senão 400).
    private Carrinho buscarAberto(Long id) {
        Carrinho carrinho = buscarEntidade(id);
        if (carrinho.isFinalizado()) {
            throw new RegraDeNegocioException("O carrinho " + id + " já foi finalizado");
        }
        return carrinho;
    }

    // R1: o produto precisa ter estoque > 0 e suficiente para a quantidade pedida.
    private void conferirEstoque(Produto produto, int quantidade) {
        if (produto.getEstoque() <= 0) {
            throw new RegraDeNegocioException("R1: o produto " + produto.getNome() + " está sem estoque");
        }
        if (!produto.temEstoquePara(quantidade)) {
            throw new RegraDeNegocioException("R1: o produto " + produto.getNome()
                    + " não tem estoque suficiente (disponível: " + produto.getEstoque() + ")");
        }
    }

    // Soma quantidades sem deixar o int estourar: 2147483647 + 2 viraria um número negativo (ou pequeno)
    // e passaria pela R1. Um pedido desse tamanho nunca cabe no estoque, então vira 400.
    private static int somarQuantidades(int a, int b) {
        try {
            return Math.addExact(a, b);
        } catch (ArithmeticException e) {
            throw new RegraDeNegocioException("R1: quantidade pedida grande demais para o estoque");
        }
    }
}
