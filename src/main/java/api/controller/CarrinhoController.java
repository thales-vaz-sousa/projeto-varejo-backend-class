// Define o pacote responsável pelas rotas HTTP da aplicação.
package api.controller;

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

import api.dto.CarrinhoAtualizacaoRequestDTO;
import api.dto.CarrinhoRequestDTO;
import api.dto.CarrinhoResponseDTO;
import api.dto.ErroDTO;
import api.dto.ItemCarrinhoRequestDTO;
import api.dto.QuantidadeItemRequestDTO;
import api.service.CarrinhoService;

// CAMADA: Controller
// RESPONSABILIDADE: receber as requisições de carrinho. A regra R1 não está
//                   aqui: fica no CarrinhoService.
// ROTAS ATENDIDAS: POST /carrinho, GET /carrinhos, GET /carrinho/{idCarrinho}, DELETE /carrinho/{idCarrinho},
//                 POST /carrinho/{idCarrinho}/itens, PUT e DELETE /carrinho/{idCarrinho}/itens/{produtoId}.
// SITUAÇÃO: implementada.
@Tag(name = "Carrinhos", description = "Montagem e consulta do carrinho de compras")
@RestController
public class CarrinhoController {

    private final CarrinhoService service;

    public CarrinhoController(CarrinhoService service) {
        this.service = service;
    }

    @Operation(summary = "Abre um carrinho para um cliente")
    @ApiResponse(responseCode = "201", description = "Carrinho aberto, vazio")
    @ApiResponse(responseCode = "400", description = "Corpo inválido",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "O cliente não existe",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @PostMapping("/carrinho")
    public ResponseEntity<CarrinhoResponseDTO> criar(@Valid @RequestBody CarrinhoRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.criar(dto));
    }

    @Operation(summary = "Coloca um produto no carrinho",
            description = "R1: o produto precisa ter estoque > 0 e suficiente. Repetir o produto soma a quantidade.")
    @ApiResponse(responseCode = "200", description = "Item adicionado: o corpo traz o carrinho atualizado")
    @ApiResponse(responseCode = "400", description = "Corpo inválido, carrinho já finalizado ou regra R1 violada",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "O carrinho ou o produto não existe",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @PostMapping("/carrinho/{idCarrinho}/itens")
    public CarrinhoResponseDTO adicionarItem(
            @Parameter(description = "Id do carrinho", example = "1") @PathVariable Long idCarrinho,
            @Valid @RequestBody ItemCarrinhoRequestDTO dto) {
        return service.adicionarItem(idCarrinho, dto);
    }

    @Operation(summary = "Lista o carrinho (itens e total)")
    @ApiResponse(responseCode = "200", description = "Carrinho encontrado")
    @ApiResponse(responseCode = "404", description = "Não existe carrinho com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @GetMapping("/carrinho/{idCarrinho}")
    public CarrinhoResponseDTO buscarPorId(
            @Parameter(description = "Id do carrinho", example = "1") @PathVariable Long idCarrinho) {
        return service.buscarPorId(idCarrinho);
    }

    @Operation(summary = "Lista os carrinhos (paginado, com filtros)", description = "Filtros opcionais por cliente e por finalizado. Sem carrinhos, a página vem vazia.")
    @ApiResponse(responseCode = "200", description = "Página de carrinhos (pode vir vazia)")
    @GetMapping("/carrinhos")
    public Page<CarrinhoResponseDTO> listar(
            @Parameter(description = "Id do cliente dono", example = "1") @RequestParam(required = false) Long clienteId,
            @Parameter(description = "true: já pagos; false: abertos") @RequestParam(required = false) Boolean finalizado,
            @ParameterObject @PageableDefault(size = 10, sort = "id", direction = Sort.Direction.ASC) Pageable paginacao) {
        return service.listarTodos(clienteId, finalizado, paginacao);
    }

    @Operation(summary = "Atualiza o carrinho inteiro (substitui os itens)",
            description = "A lista enviada substitui os itens atuais: o que não vier sai, o que vier fica com a "
                    + "quantidade pedida. Lista vazia esvazia o carrinho. R1 vale para cada produto; se algum falhar, nada muda.")
    @ApiResponse(responseCode = "200", description = "Carrinho atualizado")
    @ApiResponse(responseCode = "400", description = "Corpo inválido, carrinho já finalizado ou regra R1 violada",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "O carrinho ou algum produto não existe",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @PutMapping("/carrinho/{idCarrinho}")
    public CarrinhoResponseDTO atualizar(
            @Parameter(description = "Id do carrinho", example = "1") @PathVariable Long idCarrinho,
            @Valid @RequestBody CarrinhoAtualizacaoRequestDTO dto) {
        return service.atualizar(idCarrinho, dto);
    }

    @Operation(summary = "Troca a quantidade de um item do carrinho", description = "R1: a quantidade nova precisa caber no estoque.")
    @ApiResponse(responseCode = "200", description = "Quantidade trocada: o corpo traz o carrinho atualizado")
    @ApiResponse(responseCode = "400", description = "Corpo inválido, carrinho já finalizado ou regra R1 violada",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "O carrinho não existe ou o produto não está nele",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @PutMapping("/carrinho/{idCarrinho}/itens/{produtoId}")
    public CarrinhoResponseDTO atualizarItem(
            @Parameter(description = "Id do carrinho", example = "1") @PathVariable Long idCarrinho,
            @Parameter(description = "Id do produto", example = "1") @PathVariable Long produtoId,
            @Valid @RequestBody QuantidadeItemRequestDTO dto) {
        return service.atualizarItem(idCarrinho, produtoId, dto);
    }

    @Operation(summary = "Tira um produto do carrinho")
    @ApiResponse(responseCode = "200", description = "Produto retirado: o corpo traz o carrinho atualizado")
    @ApiResponse(responseCode = "400", description = "Carrinho já finalizado",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "O carrinho não existe ou o produto não está nele",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @DeleteMapping("/carrinho/{idCarrinho}/itens/{produtoId}")
    public CarrinhoResponseDTO removerItem(
            @Parameter(description = "Id do carrinho", example = "1") @PathVariable Long idCarrinho,
            @Parameter(description = "Id do produto", example = "1") @PathVariable Long produtoId) {
        return service.removerItem(idCarrinho, produtoId);
    }

    @Operation(summary = "Apaga um carrinho aberto", description = "Carrinho finalizado virou compra e não pode ser apagado.")
    @ApiResponse(responseCode = "204", description = "Carrinho apagado")
    @ApiResponse(responseCode = "400", description = "Carrinho já finalizado",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "Não existe carrinho com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @DeleteMapping("/carrinho/{idCarrinho}")
    public ResponseEntity<Void> deletar(
            @Parameter(description = "Id do carrinho", example = "1") @PathVariable Long idCarrinho) {
        service.deletar(idCarrinho);
        return ResponseEntity.noContent().build();
    }
}
