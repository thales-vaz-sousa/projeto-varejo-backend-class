// Define o pacote responsável pelas rotas HTTP da aplicação.
package api.controller;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import api.dto.ErroDTO;
import api.dto.ProdutoRequestDTO;
import api.dto.ProdutoResponseDTO;
import api.service.ProdutoService;

// CAMADA: Controller
// RESPONSABILIDADE: receber as requisições de produtos, validar o DTO de
//                   entrada e devolver o status certo. Não tem regra de negócio.
// ROTAS ATENDIDAS: POST /produto, GET /produtos, GET /produto/{id}, PUT /produto/{id}, DELETE /produto/{id}.
// SITUAÇÃO: implementada.
@Tag(name = "Produtos", description = "Cadastro e consulta das mídias físicas de jogos")
@RestController
public class ProdutoController {

    private final ProdutoService service;

    public ProdutoController(ProdutoService service) {
        this.service = service;
    }

    @Operation(summary = "Cadastra um produto", description = "R2: nenhum campo pode vir em branco. O id é gerado pela API.")
    @ApiResponse(responseCode = "201", description = "Produto cadastrado: o corpo já traz o id gerado")
    @ApiResponse(responseCode = "400", description = "Corpo inválido (R2): a lista \"campos\" diz o que corrigir",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @PostMapping("/produto")
    public ResponseEntity<ProdutoResponseDTO> criar(@Valid @RequestBody ProdutoRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.criar(dto));
    }

    @Operation(summary = "Lista os produtos (paginado, com filtros)",
            description = "Todos os filtros são opcionais e se somam (AND). Ordene com sort, ex.: sort=preco,desc. "
                    + "Ranking de mais vendidos: sort=unidadesVendidas,desc. Lista de reposição: precisaReposicao=true. "
                    + "Sem produtos, a página vem vazia, não 404.")
    @ApiResponse(responseCode = "200", description = "Página de produtos (pode vir vazia)")
    @ApiResponse(responseCode = "400", description = "Parâmetro inválido (ex.: precoMin=abc ou sort por campo que não existe)",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @GetMapping("/produtos")
    public Page<ProdutoResponseDTO> listar(
            @Parameter(description = "Parte do nome, sem diferenciar maiúsculas", example = "kong") @RequestParam(required = false) String nome,
            @Parameter(description = "Preço mínimo", example = "50") @RequestParam(required = false) BigDecimal precoMin,
            @Parameter(description = "Preço máximo", example = "150") @RequestParam(required = false) BigDecimal precoMax,
            @Parameter(description = "true: só com estoque; false: só esgotados") @RequestParam(required = false) Boolean emEstoque,
            @Parameter(description = "true: só os que precisam de reposição (estoque <= estoqueMinimo)") @RequestParam(required = false) Boolean precisaReposicao,
            @ParameterObject @PageableDefault(size = 10, sort = "id", direction = Sort.Direction.ASC) Pageable paginacao) {
        return service.listarTodos(nome, precoMin, precoMax, emEstoque, precisaReposicao, paginacao);
    }

    @Operation(summary = "Busca um produto pelo id")
    @ApiResponse(responseCode = "200", description = "Produto encontrado")
    @ApiResponse(responseCode = "404", description = "Não existe produto com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @GetMapping("/produto/{id}")
    public ProdutoResponseDTO buscarPorId(@Parameter(description = "Id do produto", example = "1") @PathVariable Long id) {
        return service.buscarPorId(id);
    }

    @Operation(summary = "Atualiza um produto", description = "Troca nome, preço e estoque. Mesma R2 do cadastro.")
    @ApiResponse(responseCode = "200", description = "Produto atualizado")
    @ApiResponse(responseCode = "400", description = "Corpo inválido (R2): a lista \"campos\" diz o que corrigir",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "Não existe produto com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @PutMapping("/produto/{id}")
    public ProdutoResponseDTO atualizar(@Parameter(description = "Id do produto", example = "1") @PathVariable Long id,
                                        @Valid @RequestBody ProdutoRequestDTO dto) {
        return service.atualizar(id, dto);
    }

    @Operation(summary = "Deleta um produto pelo id")
    @ApiResponse(responseCode = "204", description = "Produto deletado")
    @ApiResponse(responseCode = "400", description = "O produto já está em carrinhos e não pode ser apagado",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "Não existe produto com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @DeleteMapping("/produto/{id}")
    public ResponseEntity<Void> deletar(@Parameter(description = "Id do produto", example = "1") @PathVariable Long id) {
        service.deletar(id);
        // 204 sem corpo, igual a DELETE /cliente/{id} e DELETE /carrinho/{id}.
        return ResponseEntity.noContent().build();
    }
}
