// Define o pacote responsável pelas rotas HTTP da aplicação.
package api.controller;

import java.time.LocalDate;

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
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import api.dto.CompraRequestDTO;
import api.dto.CompraResponseDTO;
import api.dto.ErroDTO;
import api.service.CompraService;

// CAMADA: Controller
// RESPONSABILIDADE: receber o pedido de finalizar a compra. As regras R1 e R3
//                   não estão aqui: ficam no CompraService.
// ROTAS ATENDIDAS: POST /compra, GET /compras, GET /compra/{id}, DELETE /compra/{id} (estorno).
// SITUAÇÃO: implementada.
@Tag(name = "Compras", description = "Finalização da compra, com as regras R1 e R3")
@RestController
public class CompraController {

    private final CompraService service;

    public CompraController(CompraService service) {
        this.service = service;
    }

    @Operation(summary = "Finaliza a compra de um carrinho",
            description = "R1: todo produto precisa ter estoque. R3: o saldo do cliente precisa cobrir o total. "
                    + "Se tudo passar, o saldo é descontado e o estoque baixa.")
    @ApiResponse(responseCode = "200", description = "Compra registrada")
    @ApiResponse(responseCode = "400", description = "Corpo inválido, carrinho vazio ou já finalizado, ou regra R1 ou R3 violada (a mensagem diz qual)",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "Não existe carrinho com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @PostMapping("/compra")
    public CompraResponseDTO finalizar(@Valid @RequestBody CompraRequestDTO dto) {
        return service.finalizar(dto);
    }

    @Operation(summary = "Lista as compras (paginado, com filtros)",
            description = "Inclui as estornadas (campo estornada = true). Datas no formato yyyy-MM-dd, inclusivas.")
    @ApiResponse(responseCode = "200", description = "Página de compras (pode vir vazia)")
    @ApiResponse(responseCode = "400", description = "Parâmetro inválido (ex.: data fora do formato)",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @GetMapping("/compras")
    public Page<CompraResponseDTO> listar(
            @Parameter(description = "Id do cliente que comprou", example = "1") @RequestParam(required = false) Long clienteId,
            @Parameter(description = "A partir de (inclusive)", example = "2026-12-01") @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @Parameter(description = "Até (inclusive)", example = "2026-12-31") @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @Parameter(description = "true: só estornadas; false: só válidas") @RequestParam(required = false) Boolean estornada,
            @ParameterObject @PageableDefault(size = 10, sort = "dataCompra", direction = Sort.Direction.DESC) Pageable paginacao) {
        return service.listarTodas(clienteId, dataInicio, dataFim, estornada, paginacao);
    }

    @Operation(summary = "Busca uma compra pelo id")
    @ApiResponse(responseCode = "200", description = "Compra encontrada")
    @ApiResponse(responseCode = "404", description = "Não existe compra com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @GetMapping("/compra/{id}")
    public CompraResponseDTO buscarPorId(@Parameter(description = "Id da compra", example = "1") @PathVariable Long id) {
        return service.buscarPorId(id);
    }

    @Operation(summary = "Estorna uma compra",
            description = "Devolve o valor ao saldo do cliente e as unidades ao estoque. A compra fica no histórico, marcada como estornada.")
    @ApiResponse(responseCode = "200", description = "Compra estornada: o corpo traz a compra com estornada = true")
    @ApiResponse(responseCode = "400", description = "A compra já foi estornada",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "Não existe compra com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @DeleteMapping("/compra/{id}")
    public CompraResponseDTO estornar(@Parameter(description = "Id da compra", example = "1") @PathVariable Long id) {
        return service.estornar(id);
    }
}
