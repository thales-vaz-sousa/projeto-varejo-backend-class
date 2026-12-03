// Declara o pacote dos DTOs -- as classes que formam o contrato da API.
package api.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

// CAMADA: DTO (carta C★ Mensageiro Interestelar)
// RESPONSABILIDADE: o evento que viaja pelo RabbitMQ: "uma compra foi finalizada" ou "foi estornada".
//                   É um fato já ocorrido (por isso o tipo no passado), e não uma ordem.
//                   Leva os itens junto para o consumer não precisar voltar ao banco só para saber o que mudou.
// SITUAÇÃO: implementada.
public record CompraEventoDTO(
        // O que aconteceu: FINALIZADA ou ESTORNADA.
        String tipo,
        // O id da compra envolvida. Também é a chave de idempotência do consumer.
        Long compraId,
        Long clienteId,
        BigDecimal valorTotal,
        // O que foi comprado: produto e quantidade.
        List<Item> itens,
        // Quando o evento foi gerado.
        Instant ocorridoEm
) {

    // Uma linha da compra.
    public record Item(Long produtoId, int quantidade) {
    }
}
