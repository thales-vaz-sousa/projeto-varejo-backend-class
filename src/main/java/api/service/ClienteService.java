// Define o pacote da camada de regras de negócio.
package api.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import api.dto.ClienteRequestDTO;
import api.dto.ClienteResponseDTO;
import api.dto.SaldoClienteRequestDTO;
import api.mapper.ClienteMapper;
import api.model.Cliente;
import api.repository.CarrinhoRepository;
import api.repository.ClienteFiltros;
import api.repository.ClienteRepository;

// CAMADA: Service
// RESPONSABILIDADE: cadastrar, listar, buscar, atualizar e apagar clientes, e carregar saldo.
// REGRAS: nenhuma específica de cliente. A regra do saldo (R3) mora no CompraService.
// ROTAS ATENDIDAS: POST /cliente, GET /clientes, GET /cliente/{id}, PUT /cliente/{id},
//                 DELETE /cliente/{id}, PUT /saldo-cliente.
// SITUAÇÃO: implementada.
@Service
public class ClienteService {

    // C2: log das operações críticas (INFO = deu certo; os WARN de regra violada saem no ApiExceptionHandler).
    private static final Logger log = LoggerFactory.getLogger(ClienteService.class);

    private final ClienteRepository repository;
    private final CarrinhoRepository carrinhoRepository;
    private final ClienteMapper mapper;

    public ClienteService(ClienteRepository repository, CarrinhoRepository carrinhoRepository, ClienteMapper mapper) {
        this.repository = repository;
        this.carrinhoRepository = carrinhoRepository;
        this.mapper = mapper;
    }

    // POST /cliente: monta a entidade, grava e devolve o cliente com o id gerado.
    public ClienteResponseDTO criar(ClienteRequestDTO dto) {
        Cliente salvo = repository.save(mapper.toEntity(dto));
        log.info("Cliente {} cadastrado: {}", salvo.getId(), salvo.getNome());
        return mapper.toResponse(salvo);
    }

    // GET /clientes: uma página de clientes, filtrando por nome e e-mail se vierem.
    @Transactional(readOnly = true)
    public Page<ClienteResponseDTO> listarTodos(String nome, String email, Pageable paginacao) {
        return repository.findAll(ClienteFiltros.com(nome, email), paginacao).map(mapper::toResponse);
    }

    // GET /cliente/{id}: devolve um cliente ou lança a exceção que vira 404.
    public ClienteResponseDTO buscarPorId(Long id) {
        return mapper.toResponse(buscarEntidade(id));
    }

    // PUT /cliente/{id}: troca nome e e-mail; 404 se não existir. O saldo não muda por aqui.
    @Transactional
    public ClienteResponseDTO atualizar(Long id, ClienteRequestDTO dto) {
        Cliente cliente = buscarEntidade(id);
        cliente.atualizar(dto.nome(), dto.email());
        log.info("Cliente {} atualizado: {}", id, dto.nome());
        return mapper.toResponse(cliente);
    }

    // DELETE /cliente/{id}: apaga o cliente; 404 se não existir.
    // Cliente com carrinho (aberto ou já comprado) não pode sumir: perderíamos o histórico de compras.
    @Transactional
    public void deletar(Long id) {
        Cliente cliente = buscarEntidade(id);
        if (carrinhoRepository.existsByClienteId(id)) {
            throw new RegraDeNegocioException("O cliente " + cliente.getNome()
                    + " tem carrinhos ou compras e não pode ser apagado");
        }
        repository.delete(cliente);
        log.info("Cliente {} ({}) apagado", id, cliente.getNome());
    }

    // PUT /saldo-cliente: soma o valor ao saldo do cliente.
    @Transactional
    public ClienteResponseDTO adicionarSaldo(SaldoClienteRequestDTO dto) {
        Cliente cliente = repository.findById(dto.clienteId())
                .orElseThrow(() -> new ClienteNaoEncontradoException(dto.clienteId()));
        cliente.adicionarSaldo(dto.valor());
        log.info("Saldo do cliente {} recarregado em {}: agora {}", cliente.getId(), dto.valor(), cliente.getSaldo());
        // Dentro do @Transactional, o Hibernate grava a mudança sozinho.
        return mapper.toResponse(cliente);
    }

    // Busca a entidade ou lança a exceção que vira 404.
    private Cliente buscarEntidade(Long id) {
        return repository.findById(id).orElseThrow(() -> new ClienteNaoEncontradoException(id));
    }
}
