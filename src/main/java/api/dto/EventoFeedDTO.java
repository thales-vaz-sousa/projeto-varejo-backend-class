// Declara o pacote dos DTOs -- as classes que formam o contrato da API.
package api.dto;

import java.time.Instant;
import java.util.List;

// CAMADA: DTO (cartas C2 Caixa de Vidro + C★ Mensageiro Interestelar)
// RESPONSABILIDADE: uma linha do feed de eventos ao vivo (GET /eventos): o que o publisher mandou
//                   para o RabbitMQ, o que o consumer recebeu e processou, e os alertas de reposição.
// SITUAÇÃO: implementada.
public record EventoFeedDTO(
        // Número crescente: o painel pede "tudo depois do id X" e não recebe nada repetido.
        long id,
        Instant hora,
        // publicado | falha | consumido | processado | estorno | duplicado | alerta | recusada | erro
        String tipo,
        String texto
) {

    // A resposta de GET /eventos. "sessao" muda quando a API reinicia (os ids voltam a 1):
    // o painel percebe a troca e recomeça do zero.
    public record Pagina(String sessao, long ultimoId, List<EventoFeedDTO> eventos) {
    }
}
