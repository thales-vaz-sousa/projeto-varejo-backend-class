// Define o pacote da camada de regras de negócio.
package api.service;

import java.math.BigDecimal;
import java.time.LocalDate;

import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.context.ApplicationEventPublisher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import api.dto.CompraRequestDTO;
import api.dto.CompraResponseDTO;
import api.mapper.CompraMapper;
import api.messaging.CompraEvento;
import api.model.Carrinho;
import api.model.Cliente;
import api.model.Compra;
import api.model.ItemCarrinho;
import api.model.Produto;
import api.repository.CarrinhoRepository;
import api.repository.CompraFiltros;
import api.repository.CompraRepository;

// CAMADA: Service
// RESPONSABILIDADE: finalizar a compra de um carrinho (conferir as regras,
//                   descontar o saldo do cliente e baixar o estoque), consultar
//                   as compras e estorná-las.
// REGRAS: R1 (todo produto precisa ter estoque > 0 e suficiente) e
//         R3 (o cliente só compra com saldo >= total).
// ROTAS ATENDIDAS: POST /compra, GET /compras, GET /compra/{id}, DELETE /compra/{id} (estorno).
// Uma compra não se edita (PUT): o que foi pago não muda. Para corrigir, estorna e compra de novo.
// SITUAÇÃO: implementada.
@Service
public class CompraService {

    // C2: log das operações críticas (INFO = deu certo; os WARN de regra violada saem no ApiExceptionHandler).
    private static final Logger log = LoggerFactory.getLogger(CompraService.class);

    private final CompraRepository repository;
    private final CarrinhoRepository carrinhoRepository;
    private final CompraMapper mapper;
    // C2: métrica de negócio. gamestore_compras_total{resultado="sucesso|r1_sem_estoque|r3_sem_saldo"}
    // responde "quantas compras a loja está fechando e quantas as regras estão barrando?".
    private final MeterRegistry metricas;
    // C★: avisa "a compra mudou". O CompraEventoPublisher só manda ao RabbitMQ depois do commit.
    private final ApplicationEventPublisher eventos;

    public CompraService(CompraRepository repository, CarrinhoRepository carrinhoRepository,
                         CompraMapper mapper, MeterRegistry metricas, ApplicationEventPublisher eventos) {
        this.repository = repository;
        this.carrinhoRepository = carrinhoRepository;
        this.mapper = mapper;
        this.metricas = metricas;
        this.eventos = eventos;
    }

    private void contar(String resultado) {
        metricas.counter("gamestore.compras", "resultado", resultado).increment();
    }

    // POST /compra. @Transactional: cobrar o saldo, baixar o estoque e gravar a
    // compra acontecem juntos; se qualquer regra falhar, nada fica gravado.
    @Transactional
    public CompraResponseDTO finalizar(CompraRequestDTO dto) {
        // 404 se o carrinho não existir.
        Carrinho carrinho = carrinhoRepository.findById(dto.carrinhoId())
                .orElseThrow(() -> new CarrinhoNaoEncontradoException(dto.carrinhoId()));

        // Um carrinho não é pago duas vezes.
        if (carrinho.isFinalizado()) {
            throw new RegraDeNegocioException("O carrinho " + carrinho.getId() + " já foi finalizado");
        }
        // Não existe compra de carrinho vazio.
        if (carrinho.getItens().isEmpty()) {
            throw new RegraDeNegocioException("O carrinho " + carrinho.getId() + " está vazio");
        }

        // R1: confere o estoque de cada item antes de mexer em qualquer coisa.
        for (ItemCarrinho item : carrinho.getItens()) {
            Produto produto = item.getProduto();
            if (!produto.temEstoquePara(item.getQuantidade())) {
                contar("r1_sem_estoque");
                throw new RegraDeNegocioException("R1: o produto " + produto.getNome()
                        + " não tem estoque suficiente (disponível: " + produto.getEstoque() + ")");
            }
        }

        // R3: o saldo precisa cobrir o total.
        BigDecimal total = carrinho.calcularTotal();
        Cliente cliente = carrinho.getCliente();
        if (!cliente.temSaldoPara(total)) {
            contar("r3_sem_saldo");
            throw new RegraDeNegocioException("R3: o cliente " + cliente.getNome()
                    + " não possui saldo suficiente para efetuar a compra (saldo: " + cliente.getSaldo()
                    + ", total: " + total + ")");
        }

        // Todas as regras passaram: baixa o estoque, cobra o saldo e fecha o carrinho.
        for (ItemCarrinho item : carrinho.getItens()) {
            item.getProduto().baixarEstoque(item.getQuantidade());
        }
        cliente.debitar(total);
        carrinho.finalizar();

        // A data da compra quem decide é a API.
        Compra salva = repository.save(new Compra(carrinho, cliente, total, LocalDate.now()));
        contar("sucesso");
        eventos.publishEvent(new CompraEvento(CompraEvento.FINALIZADA, salva));
        // Log estruturado: além da frase, os campos vão separados para o JSON (logs/gamestore.json),
        // e dá para filtrar "todas as compras do cliente 3" sem ler texto.
        log.atInfo()
                .addKeyValue("evento", "compra.finalizada")
                .addKeyValue("compraId", salva.getId())
                .addKeyValue("clienteId", cliente.getId())
                .addKeyValue("valorTotal", total)
                .log("Compra {} finalizada: {} pagou {} (saldo restante {})",
                        salva.getId(), cliente.getNome(), total, cliente.getSaldo());
        return mapper.toResponse(salva);
    }

    // GET /compras: uma página de compras (inclusive estornadas), com os filtros que vierem.
    @Transactional(readOnly = true)
    public Page<CompraResponseDTO> listarTodas(Long clienteId, LocalDate dataInicio, LocalDate dataFim,
                                               Boolean estornada, Pageable paginacao) {
        return repository.findAll(CompraFiltros.com(clienteId, dataInicio, dataFim, estornada), paginacao)
                .map(mapper::toResponse);
    }

    // GET /compra/{id}: uma compra, ou 404.
    @Transactional(readOnly = true)
    public CompraResponseDTO buscarPorId(Long id) {
        return mapper.toResponse(buscarEntidade(id));
    }

    // DELETE /compra/{id}: estorna a compra. O saldo volta para o cliente e as
    // unidades voltam para o estoque. A compra continua no histórico, marcada.
    @Transactional
    public CompraResponseDTO estornar(Long id) {
        Compra compra = buscarEntidade(id);
        if (compra.isEstornada()) {
            throw new RegraDeNegocioException("A compra " + id + " já foi estornada");
        }
        for (ItemCarrinho item : compra.getCarrinho().getItens()) {
            item.getProduto().reporEstoque(item.getQuantidade());
        }
        compra.getCliente().adicionarSaldo(compra.getValorTotal());
        compra.estornar();
        eventos.publishEvent(new CompraEvento(CompraEvento.ESTORNADA, compra));
        log.atInfo()
                .addKeyValue("evento", "compra.estornada")
                .addKeyValue("compraId", id)
                .addKeyValue("clienteId", compra.getCliente().getId())
                .addKeyValue("valorTotal", compra.getValorTotal())
                .log("Compra {} estornada: {} devolvidos a {}", id, compra.getValorTotal(), compra.getCliente().getNome());
        return mapper.toResponse(compra);
    }

    // Busca a entidade ou lança a exceção que vira 404.
    private Compra buscarEntidade(Long id) {
        return repository.findById(id).orElseThrow(() -> new CompraNaoEncontradaException(id));
    }
}
