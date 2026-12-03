// Define o pacote da camada de acesso a dados.
package api.repository;

import java.math.BigDecimal;

import org.springframework.data.jpa.domain.Specification;

import api.model.Produto;

// CAMADA: Repository
// RESPONSABILIDADE: os filtros opcionais de GET /produtos, cada um como uma
//                   Specification (um pedaço de WHERE). Filtro null = não filtra:
//                   o Spring Data ignora a Specification que devolve null.
// SITUAÇÃO: implementada.
public final class ProdutoFiltros {

    private ProdutoFiltros() {
    }

    // Junta todos os filtros com AND. Só entram os que vieram preenchidos.
    public static Specification<Produto> com(String nome, BigDecimal precoMin, BigDecimal precoMax,
                                             Boolean emEstoque, Boolean precisaReposicao) {
        return Specification.allOf(
                nomeContem(nome),
                precoMaiorOuIgual(precoMin),
                precoMenorOuIgual(precoMax),
                emEstoque(emEstoque),
                precisaReposicao(precisaReposicao));
    }

    // nome=kong acha "Donkey Kong" (sem diferenciar maiúsculas).
    static Specification<Produto> nomeContem(String nome) {
        if (nome == null || nome.isBlank()) {
            return null;
        }
        return (raiz, consulta, cb) -> cb.like(cb.lower(raiz.get("nome")), "%" + nome.toLowerCase() + "%");
    }

    static Specification<Produto> precoMaiorOuIgual(BigDecimal valor) {
        return valor == null ? null : (raiz, consulta, cb) -> cb.greaterThanOrEqualTo(raiz.get("preco"), valor);
    }

    static Specification<Produto> precoMenorOuIgual(BigDecimal valor) {
        return valor == null ? null : (raiz, consulta, cb) -> cb.lessThanOrEqualTo(raiz.get("preco"), valor);
    }

    // emEstoque=true: só o que dá para vender agora; false: só o que acabou.
    static Specification<Produto> emEstoque(Boolean emEstoque) {
        if (emEstoque == null) {
            return null;
        }
        return (raiz, consulta, cb) -> emEstoque
                ? cb.greaterThan(raiz.get("estoque"), 0)
                : cb.equal(raiz.get("estoque"), 0);
    }

    // precisaReposicao=true: a lista de compras do dono (marcada pelo consumer do RabbitMQ).
    static Specification<Produto> precisaReposicao(Boolean precisa) {
        return precisa == null ? null : (raiz, consulta, cb) -> cb.equal(raiz.get("precisaReposicao"), precisa);
    }
}
