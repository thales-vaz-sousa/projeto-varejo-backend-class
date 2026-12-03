// Define o pacote da camada de regras de negócio.
package api.service;

import java.util.ArrayList;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import api.dto.CompraEventoDTO;
import api.model.Compra;
import api.model.Produto;
import api.observabilidade.FeedEventos;
import api.repository.CompraRepository;
import api.repository.ProdutoRepository;

import io.micrometer.core.instrument.MeterRegistry;

// CAMADA: Service (carta C★ Mensageiro Interestelar, aplicação "Processamento em Tempo Real")
// RESPONSABILIDADE: o que acontece DEPOIS da compra, em segundo plano, quando o consumer recebe o evento:
//                   somar a venda ao ranking de mais vendidos e ligar o alerta de reposição
//                   quando o estoque chega ao mínimo. A rota POST /compra não espera por nada disso.
// IDEMPOTÊNCIA: o RabbitMQ entrega "pelo menos uma vez". A compra guarda se a venda (e o estorno) já
//               foram processados; um evento repetido é ignorado e a venda não conta em dobro.
// SITUAÇÃO: implementada.
@Service
public class ReposicaoService {

    private static final Logger log = LoggerFactory.getLogger(ReposicaoService.class);

    private final CompraRepository compraRepository;
    private final ProdutoRepository produtoRepository;
    private final MeterRegistry metricas;
    // Painel "Ao Vivo": o resultado de cada mensagem vira uma linha do feed.
    private final FeedEventos feed;

    public ReposicaoService(CompraRepository compraRepository, ProdutoRepository produtoRepository,
                            MeterRegistry metricas, FeedEventos feed) {
        this.compraRepository = compraRepository;
        this.produtoRepository = produtoRepository;
        this.metricas = metricas;
        this.feed = feed;
    }

    // Chamado pelo CompraEventoListener, uma vez por mensagem. Tudo em uma transação:
    // ou a venda entra no ranking e a compra é marcada, ou nada muda e a mensagem é descartada.
    @Transactional
    public void processar(CompraEventoDTO evento) {
        Compra compra = compraRepository.findById(evento.compraId()).orElse(null);
        if (compra == null) {
            log.warn("Evento {} ignorado: a compra {} não existe", evento.tipo(), evento.compraId());
            contar(evento.tipo(), "ignorado");
            feed.registrar("duplicado", "compra #" + evento.compraId() + " não existe: evento ignorado");
            return;
        }
        boolean estorno = "ESTORNADA".equals(evento.tipo());
        if (estorno ? compra.isEstornoProcessado() : compra.isVendaProcessada()) {
            log.info("Evento {} da compra {} já processado: ignorado (idempotência)", evento.tipo(), evento.compraId());
            contar(evento.tipo(), "duplicado");
            feed.registrar("duplicado", "compra." + evento.tipo().toLowerCase() + " da compra #" + evento.compraId()
                    + " já processado: ignorado (idempotência)");
            return;
        }
        List<String> mudancas = new ArrayList<>();
        for (CompraEventoDTO.Item item : evento.itens()) {
            Produto produto = produtoRepository.findById(item.produtoId()).orElse(null);
            if (produto == null) {
                continue;
            }
            if (estorno) {
                produto.desfazerVenda(item.quantidade());
            } else {
                produto.registrarVenda(item.quantidade());
            }
            mudancas.add("\"" + produto.getNome() + "\" " + (estorno ? "-" : "+") + item.quantidade()
                    + " (total " + produto.getUnidadesVendidas() + ")");
            // Esta venda fez o estoque cruzar o mínimo? (antes dela estava acima, agora está no mínimo ou abaixo)
            boolean cruzouOMinimo = !estorno
                    && produto.getEstoque() + item.quantidade() > produto.getEstoqueMinimo()
                    && produto.getEstoque() <= produto.getEstoqueMinimo();
            if (cruzouOMinimo) {
                // O alerta que o dono quer ver: aparece uma vez, na hora em que o estoque cruza o mínimo.
                log.atWarn()
                        .addKeyValue("evento", "reposicao.necessaria")
                        .addKeyValue("produtoId", produto.getId())
                        .addKeyValue("estoque", produto.getEstoque())
                        .log("Repor \"{}\": restam {} (mínimo {})",
                                produto.getNome(), produto.getEstoque(), produto.getEstoqueMinimo());
                feed.registrarAposCommit("alerta", "\"" + produto.getNome() + "\" chegou a " + produto.getEstoque()
                        + " un. (mínimo " + produto.getEstoqueMinimo() + "): hora de repor!");
            }
        }
        if (estorno) {
            compra.marcarEstornoProcessado();
        } else {
            compra.marcarVendaProcessada();
        }
        contar(evento.tipo(), "processado");
        feed.registrarAposCommit(estorno ? "estorno" : "processado", "compra #" + evento.compraId() + " "
                + (estorno ? "estornada" : "processada") + " no ranking: " + String.join(", ", mudancas));
        log.info("Evento {} da compra {} processado: ranking e reposição atualizados", evento.tipo(), evento.compraId());
    }

    private void contar(String tipo, String resultado) {
        metricas.counter("gamestore.eventos.consumidos", "tipo", tipo, "resultado", resultado).increment();
    }
}
