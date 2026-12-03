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

import api.dto.ClienteRequestDTO;
import api.dto.ClienteResponseDTO;
import api.dto.ErroDTO;
import api.dto.SaldoClienteRequestDTO;
import api.service.ClienteService;

// CAMADA: Controller
// RESPONSABILIDADE: receber as requisições de clientes e de saldo.
// ROTAS ATENDIDAS: POST /cliente, GET /clientes, GET /cliente/{id}, PUT /cliente/{id},
//                 DELETE /cliente/{id}, PUT /saldo-cliente.
// SITUAÇÃO: implementada.
@Tag(name = "Clientes", description = "Cadastro de clientes e saldo")
@RestController
public class ClienteController {

    private final ClienteService service;

    public ClienteController(ClienteService service) {
        this.service = service;
    }

    @Operation(summary = "Cadastra um cliente", description = "O saldo nasce zerado; use PUT /saldo-cliente para carregar.")
    @ApiResponse(responseCode = "201", description = "Cliente cadastrado: o corpo já traz o id gerado")
    @ApiResponse(responseCode = "400", description = "Corpo inválido: a lista \"campos\" diz o que corrigir",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @PostMapping("/cliente")
    public ResponseEntity<ClienteResponseDTO> criar(@Valid @RequestBody ClienteRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.criar(dto));
    }

    @Operation(summary = "Lista os clientes (paginado, com filtros)", description = "Filtros opcionais por nome e e-mail. Sem clientes, a página vem vazia, não 404.")
    @ApiResponse(responseCode = "200", description = "Lista de clientes (pode vir vazia)")
    @GetMapping("/clientes")
    public Page<ClienteResponseDTO> listar(
            @Parameter(description = "Parte do nome", example = "jo") @RequestParam(required = false) String nome,
            @Parameter(description = "Parte do e-mail", example = "@exemplo.com") @RequestParam(required = false) String email,
            @ParameterObject @PageableDefault(size = 10, sort = "id", direction = Sort.Direction.ASC) Pageable paginacao) {
        return service.listarTodos(nome, email, paginacao);
    }

    @Operation(summary = "Busca um cliente pelo id")
    @ApiResponse(responseCode = "200", description = "Cliente encontrado")
    @ApiResponse(responseCode = "404", description = "Não existe cliente com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @GetMapping("/cliente/{id}")
    public ClienteResponseDTO buscarPorId(@Parameter(description = "Id do cliente", example = "1") @PathVariable Long id) {
        return service.buscarPorId(id);
    }

    @Operation(summary = "Atualiza nome e e-mail de um cliente", description = "O saldo não muda por aqui: use PUT /saldo-cliente.")
    @ApiResponse(responseCode = "200", description = "Cliente atualizado")
    @ApiResponse(responseCode = "400", description = "Corpo inválido: a lista \"campos\" diz o que corrigir",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "Não existe cliente com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @PutMapping("/cliente/{id}")
    public ClienteResponseDTO atualizar(@Parameter(description = "Id do cliente", example = "1") @PathVariable Long id,
                                        @Valid @RequestBody ClienteRequestDTO dto) {
        return service.atualizar(id, dto);
    }

    @Operation(summary = "Apaga um cliente", description = "Só apaga cliente sem carrinhos nem compras, para não perder o histórico.")
    @ApiResponse(responseCode = "204", description = "Cliente apagado")
    @ApiResponse(responseCode = "400", description = "O cliente tem carrinhos ou compras",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "Não existe cliente com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @DeleteMapping("/cliente/{id}")
    public ResponseEntity<Void> deletar(@Parameter(description = "Id do cliente", example = "1") @PathVariable Long id) {
        service.deletar(id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Carrega saldo de um cliente", description = "O valor é somado ao saldo atual.")
    @ApiResponse(responseCode = "200", description = "Saldo atualizado: o corpo traz o saldo novo")
    @ApiResponse(responseCode = "400", description = "Corpo inválido (valor ausente ou não positivo)",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @ApiResponse(responseCode = "404", description = "Não existe cliente com esse id",
            content = @Content(schema = @Schema(implementation = ErroDTO.class)))
    @PutMapping("/saldo-cliente")
    public ClienteResponseDTO adicionarSaldo(@Valid @RequestBody SaldoClienteRequestDTO dto) {
        return service.adicionarSaldo(dto);
    }
}
