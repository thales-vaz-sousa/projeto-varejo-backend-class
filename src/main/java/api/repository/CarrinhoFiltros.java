// Define o pacote da camada de acesso a dados.
package api.repository;

import org.springframework.data.jpa.domain.Specification;

import api.model.Carrinho;

// CAMADA: Repository
// RESPONSABILIDADE: os filtros opcionais de GET /carrinhos (de qual cliente, aberto ou finalizado).
// SITUAÇÃO: implementada.
public final class CarrinhoFiltros {

    private CarrinhoFiltros() {
    }

    public static Specification<Carrinho> com(Long clienteId, Boolean finalizado) {
        return Specification.allOf(doCliente(clienteId), finalizado(finalizado));
    }

    static Specification<Carrinho> doCliente(Long clienteId) {
        return clienteId == null ? null : (raiz, consulta, cb) -> cb.equal(raiz.get("cliente").get("id"), clienteId);
    }

    static Specification<Carrinho> finalizado(Boolean finalizado) {
        return finalizado == null ? null : (raiz, consulta, cb) -> cb.equal(raiz.get("finalizado"), finalizado);
    }
}
