// Define o pacote da camada de acesso a dados.
package api.repository;

import org.springframework.data.jpa.domain.Specification;

import api.model.Cliente;

// CAMADA: Repository
// RESPONSABILIDADE: os filtros opcionais de GET /clientes (nome e e-mail, parte do texto).
// SITUAÇÃO: implementada.
public final class ClienteFiltros {

    private ClienteFiltros() {
    }

    public static Specification<Cliente> com(String nome, String email) {
        return Specification.allOf(contem("nome", nome), contem("email", email));
    }

    // Busca por parte do texto, sem diferenciar maiúsculas. Vazio = não filtra.
    static Specification<Cliente> contem(String campo, String texto) {
        if (texto == null || texto.isBlank()) {
            return null;
        }
        return (raiz, consulta, cb) -> cb.like(cb.lower(raiz.get(campo)), "%" + texto.toLowerCase() + "%");
    }
}
