// Define o pacote da camada de regras de negócio.
package api.service;

import java.math.BigDecimal;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import api.dto.ProdutoRequestDTO;
import api.dto.ProdutoResponseDTO;
import api.mapper.ProdutoMapper;
import api.model.Produto;
import api.repository.ProdutoFiltros;
import api.repository.ProdutoRepository;

// CAMADA: Service
// RESPONSABILIDADE: cadastrar, listar, buscar, atualizar e apagar produtos. Recebe DTO,
//                   usa o mapper e devolve DTO: a entidade não sobe para o Controller.
// REGRAS: R2 (cadastro de mídia sem campos em branco). A validação de formato
//         está no ProdutoRequestDTO; o Service confere de novo porque a regra
//         não pode depender só de quem chama.
// ROTAS ATENDIDAS: POST /produto, GET /produtos, GET /produto/{id}, PUT /produto/{id},
//                 DELETE /produto/{id}.
// SITUAÇÃO: implementada.
@Service
public class ProdutoService {

    private final ProdutoRepository repository;
    private final ProdutoMapper mapper;

    public ProdutoService(ProdutoRepository repository, ProdutoMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    // POST /produto: confere R2, grava e devolve o produto com o id gerado.
    public ProdutoResponseDTO criar(ProdutoRequestDTO dto) {
        // R2: nenhum campo em branco.
        if (dto.nome() == null || dto.nome().isBlank() || dto.preco() == null || dto.estoque() == null) {
            throw new RegraDeNegocioException("R2: nome, preço e estoque são obrigatórios");
        }
        return mapper.toResponse(repository.save(mapper.toEntity(dto)));
    }

    // GET /produtos: uma página de produtos, com os filtros que vierem preenchidos.
    // Sem produtos, a página vem vazia (não 404).
    @Transactional(readOnly = true)
    public Page<ProdutoResponseDTO> listarTodos(String nome, BigDecimal precoMin, BigDecimal precoMax,
                                                Boolean emEstoque, Pageable paginacao) {
        return repository.findAll(ProdutoFiltros.com(nome, precoMin, precoMax, emEstoque), paginacao)
                .map(mapper::toResponse);
    }

    // GET /produto/{id}: devolve um produto ou lança a exceção que vira 404.
    public ProdutoResponseDTO buscarPorId(Long id) {
        Produto produto = repository.findById(id).orElseThrow(() -> new ProdutoNaoEncontradoException(id));
        return mapper.toResponse(produto);
    }

    // PUT /produto/{id}: troca nome, preço e estoque; 404 se não existir. Mesma R2 do cadastro.
    @Transactional
    public ProdutoResponseDTO atualizar(Long id, ProdutoRequestDTO dto) {
        Produto produto = repository.findById(id).orElseThrow(() -> new ProdutoNaoEncontradoException(id));
        produto.atualizar(dto.nome(), dto.preco(), dto.estoque());
        // Dentro do @Transactional, o Hibernate grava a mudança sozinho.
        return mapper.toResponse(produto);
    }

    // DELETE /produto/{id}: apaga o produto; 404 se não existir.
    @Transactional
    public void deletar(Long id) {
        Produto produto = repository.findById(id).orElseThrow(() -> new ProdutoNaoEncontradoException(id));
        try {
            repository.delete(produto);
            // flush força o DELETE agora, para o erro de chave estrangeira aparecer aqui.
            repository.flush();
        } catch (DataIntegrityViolationException e) {
            // O produto já está em algum carrinho: apagar quebraria o histórico.
            throw new RegraDeNegocioException("O produto " + id + " está em carrinhos e não pode ser apagado");
        }
    }
}
