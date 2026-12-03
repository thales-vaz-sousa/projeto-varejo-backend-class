// Define o pacote dos repositórios.
package api.repository;

// Importa o repositório do Spring Data JPA que já traz o CRUD pronto.
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

// Importa a entidade que este repositório acessa.
import api.model.Carrinho;

// CAMADA: Repository
// RESPONSABILIDADE: ler e gravar registros de Carrinho no banco.
// SITUAÇÃO: implementada. save, findById, findAll e delete vêm do JpaRepository.
public interface CarrinhoRepository extends JpaRepository<Carrinho, Long>, JpaSpecificationExecutor<Carrinho> {

    // DELETE /cliente/{id}: o cliente tem algum carrinho? (SELECT ... WHERE cliente_id = ? LIMIT 1)
    boolean existsByClienteId(Long clienteId);
}
