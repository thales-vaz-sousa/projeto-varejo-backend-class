// Declara o pacote dos DTOs -- as classes que formam o contrato da API.
package api.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

// CAMADA: DTO
// RESPONSABILIDADE: o carrinho inteiro de uma vez (PUT /carrinho/{id}). A lista enviada SUBSTITUI
//                   os itens atuais: o que não vier sai do carrinho, o que vier fica com a quantidade
//                   enviada. Lista vazia esvazia o carrinho. O @Valid confere cada item da lista.
// SITUAÇÃO: implementada.
@Schema(description = "Itens que o carrinho deve ter (substituem os atuais)")
public record CarrinhoAtualizacaoRequestDTO(

        @Schema(description = "Produtos e quantidades; lista vazia esvazia o carrinho")
        @NotNull(message = "A lista de itens é obrigatória (pode ser vazia)")
        List<@Valid @NotNull(message = "Item nulo na lista") ItemCarrinhoRequestDTO> itens
) {
}
