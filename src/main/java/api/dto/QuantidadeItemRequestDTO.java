// Declara o pacote dos DTOs -- as classes que formam o contrato da API.
package api.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

// CAMADA: DTO
// RESPONSABILIDADE: a quantidade nova de um produto que já está no carrinho
//                   (PUT /carrinho/{id}/itens/{produtoId}). Para tirar o produto,
//                   use o DELETE da mesma rota.
// SITUAÇÃO: implementada.
@Schema(description = "Quantidade nova de um item do carrinho")
public record QuantidadeItemRequestDTO(
        @Schema(description = "Quantidade de unidades", example = "3")
        @NotNull(message = "A quantidade é obrigatória")
        @Positive(message = "A quantidade deve ser maior que zero")
        Integer quantidade
) {
}
