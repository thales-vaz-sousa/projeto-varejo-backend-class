// Define o pacote dos controllers e seus tratadores de erro.
package api.controller;

// Importa o tipo de data e hora usado no timestamp do erro.
import java.time.LocalDateTime;
// Importa a unidade usada para cortar os nanossegundos do timestamp.
import java.time.temporal.ChronoUnit;
// Importa o comparador usado para ordenar os erros por campo.
import java.util.Comparator;
// Importa a lista de erros por campo.
import java.util.List;

// Importa o enum com os status HTTP conhecidos pelo Spring.
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.InvalidDataAccessApiUsageException;
import org.springframework.data.mapping.PropertyReferenceException;
import org.springframework.http.HttpStatus;
// Importa o tipo usado para montar uma resposta HTTP completa.
import org.springframework.http.ResponseEntity;
// Importa a exceção lançada quando o corpo não é um JSON legível.
import org.springframework.http.converter.HttpMessageNotReadableException;
// Importa a exceção lançada quando o @Valid reprova o DTO.
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
// Importa a anotação que marca um método como tratador de exceção.
import org.springframework.web.bind.annotation.ExceptionHandler;
// Importa a anotação que aplica o tratador a todos os controllers.
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

// Importa a requisição HTTP, de onde sai o "caminho" do erro.
import jakarta.servlet.http.HttpServletRequest;

// Importa os DTOs de erro.
import api.dto.CampoErroDTO;
import api.dto.ErroDTO;
import api.observabilidade.FeedEventos;
// Importa a classe-mãe das exceções de "não encontrado".
import api.service.RecursoNaoEncontradoException;
// Importa a exceção das regras de negócio violadas.
import api.service.RegraDeNegocioException;

// Trata exceções de qualquer controller da API, num único lugar.
//
// Toda resposta de erro sai como ErroDTO (Aula 09, Exercício 5): esta classe
// recebe uma exceção (mundo Java) e devolve um DTO (mundo do contrato).
//
// Regra de negócio violada? O Service lança RegraDeNegocioException e o
// cliente recebe 400 com a mensagem da regra. Precisa de outro erro do
// domínio? Crie a exceção no pacote service e acrescente aqui um método
// @ExceptionHandler para ela.
//
// Cuidado para não criar um @ExceptionHandler(Exception.class) "pega-tudo":
// ele também capturaria os 404 e 405 que o próprio Spring gera para rotas que
// não existem, e tudo viraria 500.
// Registra esta classe para tratar exceções lançadas pelos controllers.
@RestControllerAdvice
public class ApiExceptionHandler {

    // C2: todo erro passa por aqui, então é aqui que ele vira log. 4xx = WARN (o pedido foi
    // recusado, a aplicação está bem: R1, R2, R3, 404...). 5xx = ERROR com stack trace (bug nosso).
    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    // Painel "Ao Vivo": compras barradas (R1, R3...) e erros 500 também aparecem no feed.
    // ObjectProvider: nos testes só da camada web (@WebMvcTest) o feed não existe, e tudo bem.
    private final ObjectProvider<FeedEventos> feed;

    public ApiExceptionHandler(ObjectProvider<FeedEventos> feed) {
        this.feed = feed;
    }


    // 404: trata a classe-mãe, então vale para toda exceção que herda dela --
    // a resposta é a mesma, só a mensagem muda (e já vem pronta de cada exceção).
    @ExceptionHandler(RecursoNaoEncontradoException.class)
    public ResponseEntity<ErroDTO> tratarNaoEncontrado(RecursoNaoEncontradoException e, HttpServletRequest request) {
        // Sem erros de campo: a lista vai vazia, mas vai (o campo sempre existe).
        return responder(HttpStatus.NOT_FOUND, e.getMessage(), request, List.of());
    }

    // 400 de regra de negócio: o pedido veio no formato certo, mas o Service
    // não pode aceitá-lo. A mensagem já vem pronta, explicando a regra.
    @ExceptionHandler(RegraDeNegocioException.class)
    public ResponseEntity<ErroDTO> tratarRegraDeNegocio(RegraDeNegocioException e, HttpServletRequest request) {
        // Sem erros de campo: o problema não é um campo, é a regra.
        return responder(HttpStatus.BAD_REQUEST, e.getMessage(), request, List.of());
    }

    // 400 de validação: o @Valid reprovou o DTO antes do Controller rodar.
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErroDTO> tratarValidacao(MethodArgumentNotValidException e, HttpServletRequest request) {
        // Cada FieldError vira um CampoErroDTO {campo, mensagem}.
        List<CampoErroDTO> campos = e.getBindingResult().getFieldErrors().stream()
                .map(erro -> new CampoErroDTO(erro.getField(), erro.getDefaultMessage()))
                // Ordem fixa (por campo): o Bean Validation não garante ordem nenhuma.
                .sorted(Comparator.comparing(CampoErroDTO::campo).thenComparing(CampoErroDTO::mensagem))
                .toList();
        // A mensagem geral é fixa; o detalhe de cada campo está na lista.
        return responder(HttpStatus.BAD_REQUEST, "Dados inválidos: confira a lista de campos", request, campos);
    }

    // 400 de JSON ilegível: vírgula faltando, data em formato errado, texto
    // onde deveria ser número... Acontece ANTES do @Valid: o Jackson nem
    // conseguiu montar o DTO.
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErroDTO> tratarCorpoIlegivel(HttpMessageNotReadableException e, HttpServletRequest request) {
        // e.getMessage() traria detalhes internos do Jackson -- não vai para o cliente.
        return responder(HttpStatus.BAD_REQUEST,
                "Corpo da requisição inválido: confira o JSON e o formato das datas (yyyy-MM-dd)", request, List.of());
    }

    // Monta o ErroDTO e a resposta HTTP -- um lugar só, igual a um mapper.
    // Parâmetro de URL com tipo errado: ?precoMin=abc, ?dataInicio=31/12/2026, /produto/abc.
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErroDTO> tratarParametroInvalido(MethodArgumentTypeMismatchException e, HttpServletRequest request) {
        return responder(HttpStatus.BAD_REQUEST,
                "Parâmetro inválido: " + e.getName() + " = " + e.getValue(), request, List.of());
    }

    // Ordenação por um campo que não existe: ?sort=banana. O Spring Data às vezes embrulha a
    // PropertyReferenceException numa InvalidDataAccessApiUsageException; tratamos as duas.
    @ExceptionHandler({PropertyReferenceException.class, InvalidDataAccessApiUsageException.class})
    public ResponseEntity<ErroDTO> tratarOrdenacaoInvalida(RuntimeException e, HttpServletRequest request) {
        return responder(HttpStatus.BAD_REQUEST,
                "Ordenação inválida: use um campo da resposta, ex.: sort=nome,asc", request, List.of());
    }

    // Qualquer outra exceção é bug: 500 com mensagem genérica (sem stack trace para o cliente)
    // e ERROR no log com o stack trace inteiro e o requisicaoId para achar o caso.
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErroDTO> tratarErroInesperado(Exception e, HttpServletRequest request) {
        // Erros do próprio Spring MVC (rota inexistente = 404, verbo errado = 405, JSON no
        // Content-Type errado = 415...) já sabem o status certo: não são bug, saem com ele.
        if (e instanceof ErrorResponse respostaDoSpring) {
            HttpStatus status = HttpStatus.valueOf(respostaDoSpring.getStatusCode().value());
            return responder(status, status.getReasonPhrase() + ": " + e.getMessage(), request, List.of());
        }
        log.error("Erro inesperado em {} {}", request.getMethod(), request.getRequestURI(), e);
        return responder(HttpStatus.INTERNAL_SERVER_ERROR,
                "Erro interno: tente de novo; se persistir, informe o X-Request-Id ao suporte", request, List.of());
    }

    private ResponseEntity<ErroDTO> responder(HttpStatus status, String mensagem, HttpServletRequest request,
                                              List<CampoErroDTO> campos) {
        // getReasonPhrase(): "Not Found", "Bad Request"... O timestamp é cortado
        // nos segundos: "2026-10-06T19:30:00", sem os nanossegundos do relógio.
        if (status.is4xxClientError()) {
            log.warn("{} {} recusada com {}: {}", request.getMethod(), request.getRequestURI(), status.value(), mensagem);
            // Só as compras: são elas que geram (ou deixariam de gerar) eventos no RabbitMQ.
            if (request.getRequestURI().startsWith("/compra")) {
                feed.ifAvailable(f -> f.registrar("recusada", request.getMethod() + " " + request.getRequestURI()
                        + " → " + status.value() + " · " + mensagem + " (nenhum evento publicado)"));
            }
        } else if (status.is5xxServerError()) {
            feed.ifAvailable(f -> f.registrar("erro", request.getMethod() + " " + request.getRequestURI()
                    + " → " + status.value() + " · erro inesperado (veja o log da API)"));
        }
        ErroDTO erro = new ErroDTO(status.value(), status.getReasonPhrase(), mensagem,
                request.getRequestURI(), LocalDateTime.now().truncatedTo(ChronoUnit.SECONDS), campos);
        // O status vai na linha de status HTTP e também dentro do corpo.
        return ResponseEntity.status(status).body(erro);
    }
}
