// Define o pacote responsável pelas rotas HTTP da aplicação.
package api.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import api.dto.EventoFeedDTO;
import api.observabilidade.FeedEventos;

// CAMADA: Controller (C2 + C★)
// RESPONSABILIDADE: entregar o feed de eventos da mensageria ao painel "Ao Vivo" do frontend.
// ROTAS ATENDIDAS: GET /eventos.
// SITUAÇÃO: implementada.
@Tag(name = "Eventos", description = "Feed ao vivo do RabbitMQ: publicado, consumido, processado, alertas")
@RestController
public class EventoController {

    private final FeedEventos feed;

    public EventoController(FeedEventos feed) {
        this.feed = feed;
    }

    @Operation(summary = "Últimos eventos da mensageria",
            description = "Sem parâmetro, devolve o histórico recente (até " + FeedEventos.CAPACIDADE + " eventos). "
                    + "Com ?depois=N, só os eventos de id maior que N. Se 'sessao' mudar, a API reiniciou.")
    @ApiResponse(responseCode = "200", description = "Eventos, do mais antigo ao mais novo (pode vir vazio)")
    @GetMapping("/eventos")
    public EventoFeedDTO.Pagina listar(
            @Parameter(description = "Devolve só os eventos com id maior que este", example = "0")
            @RequestParam(defaultValue = "0") long depois) {
        return feed.depois(depois);
    }
}
