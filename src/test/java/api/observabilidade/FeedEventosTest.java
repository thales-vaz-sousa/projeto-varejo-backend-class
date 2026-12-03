package api.observabilidade;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import api.dto.EventoFeedDTO;

// Painel "Ao Vivo": o feed fica no servidor para que toda aba veja o mesmo histórico.
class FeedEventosTest {

    @Test
    @DisplayName("uma aba nova (depois=0) recebe o histórico; uma aba que já leu recebe só o que chegou depois")
    void historicoENovos() {
        FeedEventos feed = new FeedEventos();
        feed.registrar("publicado", "a");
        feed.registrar("consumido", "b");

        EventoFeedDTO.Pagina primeira = feed.depois(0);
        assertThat(primeira.eventos()).extracting(EventoFeedDTO::texto).containsExactly("a", "b");
        assertThat(primeira.ultimoId()).isEqualTo(2);

        feed.registrar("processado", "c");
        assertThat(feed.depois(primeira.ultimoId()).eventos()).extracting(EventoFeedDTO::texto).containsExactly("c");
        assertThat(feed.depois(3).eventos()).isEmpty();
    }

    @Test
    @DisplayName("guarda só os últimos CAPACIDADE eventos")
    void limiteDeMemoria() {
        FeedEventos feed = new FeedEventos();
        for (int i = 1; i <= FeedEventos.CAPACIDADE + 50; i++) {
            feed.registrar("publicado", "evento " + i);
        }

        EventoFeedDTO.Pagina pagina = feed.depois(0);
        assertThat(pagina.eventos()).hasSize(FeedEventos.CAPACIDADE);
        assertThat(pagina.eventos().get(0).id()).isEqualTo(51);
        assertThat(pagina.ultimoId()).isEqualTo(FeedEventos.CAPACIDADE + 50);
    }
}
