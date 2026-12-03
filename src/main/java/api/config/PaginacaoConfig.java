// Declara o pacote das classes de configuração da aplicação.
package api.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.web.config.EnableSpringDataWebSupport;

// Paginação das listagens (GET /produtos, /clientes, /carrinhos, /compras).
//
// VIA_DTO: a página sai num JSON estável e documentado pelo Spring Data:
//   { "content": [...], "page": { "size": 10, "number": 0, "totalElements": 42, "totalPages": 5 } }
// Sem isto, o Spring serializa o PageImpl "cru" (formato que pode mudar entre versões) e avisa no log.
@Configuration
@EnableSpringDataWebSupport(pageSerializationMode = EnableSpringDataWebSupport.PageSerializationMode.VIA_DTO)
public class PaginacaoConfig {
}
