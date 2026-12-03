// Define o pacote das peças de observabilidade (carta C2 Caixa de Vidro).
package api.observabilidade;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import api.dto.EventoFeedDTO;

// CAMADA: Observabilidade (C2 + C★)
// RESPONSABILIDADE: guardar em memória os últimos eventos da mensageria, para o painel "Ao Vivo"
//                   mostrar o que o RabbitMQ está fazendo. Fica no SERVIDOR, e não no navegador, para
//                   que qualquer número de abas veja o mesmo feed, inclusive uma aba aberta depois:
//                   ela recebe o histórico recente na primeira leitura.
// LIMITE: guarda só os últimos CAPACIDADE eventos e some quando a API reinicia. É um painel de
//         demonstração, não um log oficial (esse continua em logs/gamestore.json).
// SITUAÇÃO: implementada.
@Component
public class FeedEventos {

    public static final int CAPACIDADE = 300;

    // Identifica esta execução da API: muda a cada restart, junto com a contagem dos ids.
    private final String sessao = UUID.randomUUID().toString().substring(0, 8);
    private final Deque<EventoFeedDTO> buffer = new ArrayDeque<>();
    private long ultimoId = 0;

    // Chamado de várias threads (publisher @Async, consumer do RabbitMQ, requisições HTTP).
    public synchronized void registrar(String tipo, String texto) {
        buffer.addLast(new EventoFeedDTO(++ultimoId, Instant.now(), tipo, texto));
        while (buffer.size() > CAPACIDADE) {
            buffer.removeFirst();
        }
    }

    // Dentro de uma transação, só registra depois do commit: se ela for desfeita, o painel
    // não anuncia uma mudança que não aconteceu. Fora de transação, registra na hora.
    public void registrarAposCommit(String tipo, String texto) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    registrar(tipo, texto);
                }
            });
        } else {
            registrar(tipo, texto);
        }
    }

    // Os eventos com id maior que "depois" (0 = todo o histórico guardado), do mais antigo ao mais novo.
    public synchronized EventoFeedDTO.Pagina depois(long depois) {
        List<EventoFeedDTO> novos = buffer.stream().filter(e -> e.id() > depois).toList();
        return new EventoFeedDTO.Pagina(sessao, ultimoId, novos);
    }
}
