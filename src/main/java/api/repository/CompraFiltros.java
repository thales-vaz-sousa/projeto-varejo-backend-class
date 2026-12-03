// Define o pacote da camada de acesso a dados.
package api.repository;

import java.time.LocalDate;

import org.springframework.data.jpa.domain.Specification;

import api.model.Compra;

// CAMADA: Repository
// RESPONSABILIDADE: os filtros opcionais de GET /compras: de qual cliente, em que
//                   período (datas inclusivas) e se foi estornada.
// SITUAÇÃO: implementada.
public final class CompraFiltros {

    private CompraFiltros() {
    }

    public static Specification<Compra> com(Long clienteId, LocalDate dataInicio, LocalDate dataFim, Boolean estornada) {
        return Specification.allOf(doCliente(clienteId), aPartirDe(dataInicio), ate(dataFim), estornada(estornada));
    }

    static Specification<Compra> doCliente(Long clienteId) {
        return clienteId == null ? null : (raiz, consulta, cb) -> cb.equal(raiz.get("cliente").get("id"), clienteId);
    }

    static Specification<Compra> aPartirDe(LocalDate data) {
        return data == null ? null : (raiz, consulta, cb) -> cb.greaterThanOrEqualTo(raiz.get("dataCompra"), data);
    }

    static Specification<Compra> ate(LocalDate data) {
        return data == null ? null : (raiz, consulta, cb) -> cb.lessThanOrEqualTo(raiz.get("dataCompra"), data);
    }

    static Specification<Compra> estornada(Boolean estornada) {
        return estornada == null ? null : (raiz, consulta, cb) -> cb.equal(raiz.get("estornada"), estornada);
    }
}
