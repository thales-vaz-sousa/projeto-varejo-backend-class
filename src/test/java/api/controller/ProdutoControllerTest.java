package api.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import api.service.ProdutoNaoEncontradoException;
import api.service.ProdutoService;

// Carta C2: teste da camada web do ProdutoController, sem banco (@WebMvcTest sobe só o MVC,
// o ApiExceptionHandler e o RequisicaoIdFilter). Prova o que o teste do Service não alcança:
// a R2 barrada pelo @Valid do DTO, o formato do ErroDTO e o X-Request-Id na resposta.
@WebMvcTest(ProdutoController.class)
class ProdutoControllerTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    ProdutoService service;

    @Test
    @DisplayName("R2: nome em branco, preço negativo e estoque ausente dão 400 com a lista de campos")
    void r2ValidacaoDoCorpo() throws Exception {
        mvc.perform(post("/produto").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\": \"\", \"preco\": -1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.mensagem").value("Dados inválidos: confira a lista de campos"))
                .andExpect(jsonPath("$.campos", hasSize(3)))
                .andExpect(jsonPath("$.campos[0].campo").value("estoque"))
                .andExpect(jsonPath("$.campos[1].mensagem").value("R2: o nome é obrigatório"))
                .andExpect(jsonPath("$.campos[2].campo").value("preco"));
        // O corpo inválido nem chega ao Service.
        verify(service, never()).criar(any());
    }

    @Test
    @DisplayName("JSON ilegível dá 400 com mensagem amigável, sem detalhe interno do Jackson")
    void jsonIlegivel() throws Exception {
        mvc.perform(post("/produto").contentType(MediaType.APPLICATION_JSON).content("{ nome: "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem", startsWith("Corpo da requisição inválido")));
    }

    @Test
    @DisplayName("404 sai no formato ErroDTO e a resposta devolve o X-Request-Id enviado")
    void naoEncontradoComRequestId() throws Exception {
        when(service.buscarPorId(999L)).thenThrow(new ProdutoNaoEncontradoException(999L));

        mvc.perform(get("/produto/999").header("X-Request-Id", "demo-123"))
                .andExpect(status().isNotFound())
                .andExpect(header().string("X-Request-Id", "demo-123"))
                .andExpect(jsonPath("$.mensagem").value("Produto não encontrado: 999"))
                .andExpect(jsonPath("$.caminho").value("/produto/999"));
    }

    @Test
    @DisplayName("X-Request-Id malicioso (com quebra de linha) é trocado por um id gerado")
    void requestIdInvalidoETrocado() throws Exception {
        mvc.perform(delete("/produto/1").header("X-Request-Id", "abc\nFAKE LOG LINE"))
                .andExpect(status().isNoContent())
                .andExpect(header().string("X-Request-Id", org.hamcrest.Matchers.matchesPattern("[0-9a-f]{8}")));
    }
}
