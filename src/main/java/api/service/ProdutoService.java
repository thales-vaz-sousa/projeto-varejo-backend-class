// Define o pacote da camada de regras de negócio.
package api.service;

import java.math.BigDecimal;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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

    // C2: log das operações críticas (INFO = deu certo; os WARN de regra violada saem no ApiExceptionHandler).
    private static final Logger log = LoggerFactory.getLogger(ProdutoService.class);

    private final ProdutoRepository repository;
    private final ProdutoMapper mapper;

    public ProdutoService(ProdutoRepository repository, ProdutoMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    // POST /produto: confere R2, grava e devolve o produto com o id gerado.
    public ProdutoResponseDTO criar(ProdutoRequestDTO dto) {
        conferirR2(dto);
        Produto salvo = repository.save(mapper.toEntity(dto));
        log.info("Produto {} cadastrado: \"{}\" a {} com {} em estoque",
                salvo.getId(), salvo.getNome(), salvo.getPreco(), salvo.getEstoque());
        return mapper.toResponse(salvo);
    }

    // GET /produtos: uma página de produtos, com os filtros que vierem preenchidos.
    // Sem produtos, a página vem vazia (não 404).
    @Transactional(readOnly = true)
    public Page<ProdutoResponseDTO> listarTodos(String nome, BigDecimal precoMin, BigDecimal precoMax,
                                                Boolean emEstoque, Boolean precisaReposicao, Pageable paginacao) {
        return repository.findAll(ProdutoFiltros.com(nome, precoMin, precoMax, emEstoque, precisaReposicao), paginacao)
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
        conferirR2(dto);
        produto.atualizar(dto.nome(), dto.preco(), dto.estoque(), dto.estoqueMinimo());
        log.info("Produto {} atualizado: \"{}\" a {} com {} em estoque", id, dto.nome(), dto.preco(), dto.estoque());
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
            log.info("Produto {} \"{}\" apagado", id, produto.getNome());
        } catch (DataIntegrityViolationException e) {
            // O produto já está em algum carrinho: apagar quebraria o histórico.
            throw new RegraDeNegocioException("O produto " + id + " está em carrinhos e não pode ser apagado");
        }
    }

    // R2: o cadastro não pode ter campos em branco ou inválidos. O @Valid do DTO já barra isso na
    // rota; esta conferência garante a regra mesmo se o Service for chamado por outro caminho.
    private void conferirR2(ProdutoRequestDTO dto) {
        if (dto.nome() == null || dto.nome().isBlank() || dto.preco() == null || dto.estoque() == null) {
            throw new RegraDeNegocioException("R2: nome, preço e estoque são obrigatórios");
        }
        if (dto.preco().signum() <= 0 || dto.estoque() < 0
                || (dto.estoqueMinimo() != null && dto.estoqueMinimo() < 0)) {
            throw new RegraDeNegocioException("R2: o preço deve ser maior que zero e o estoque não pode ser negativo");
        }
    }
}
