// Define o pacote onde as entidades ficam organizadas.
package api.model;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

// CAMADA: Model
// RESPONSABILIDADE: uma mídia física de jogo à venda, com preço e estoque,
//                   gravada na tabela produtos (migration V2).
// SITUAÇÃO: implementada.
@Entity
@Table(name = "produtos")
public class Produto {

    // Chave primária gerada pelo banco no INSERT.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Nome da mídia.
    @Column(nullable = false)
    private String nome;

    // Preço unitário em reais.
    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal preco;

    // Unidades em estoque.
    @Column(nullable = false)
    private int estoque;

    // Construtor sem argumentos exigido pelo Hibernate.
    // Abaixo (ou igual) a este estoque, o produto precisa de reposição.
    @Column(name = "estoque_minimo", nullable = false)
    private int estoqueMinimo = 2;

    // Ranking de mais vendidos, mantido pelo consumer do RabbitMQ (ReposicaoService).
    @Column(name = "unidades_vendidas", nullable = false)
    private int unidadesVendidas = 0;

    // Verdadeiro quando estoque <= estoqueMinimo. Recalculado a cada mudança de estoque.
    @Column(name = "precisa_reposicao", nullable = false)
    private boolean precisaReposicao;

    protected Produto() {
    }

    // Construtor de cadastro: id = null (o banco gera no INSERT).
    public Produto(String nome, BigDecimal preco, int estoque) {
        this(nome, preco, estoque, null);
    }

    // estoqueMinimo null = usa o padrão (2).
    public Produto(String nome, BigDecimal preco, int estoque, Integer estoqueMinimo) {
        this.nome = nome;
        this.preco = preco;
        this.estoque = estoque;
        if (estoqueMinimo != null) {
            this.estoqueMinimo = estoqueMinimo;
        }
        reavaliarReposicao();
    }

    public Long getId() {
        return id;
    }

    public String getNome() {
        return nome;
    }

    public BigDecimal getPreco() {
        return preco;
    }

    public int getEstoque() {
        return estoque;
    }

    // R1: só tem estoque para a quantidade pedida se o estoque for > 0 e cobrir o pedido.
    public boolean temEstoquePara(int quantidade) {
        return estoque > 0 && estoque >= quantidade;
    }

    // Tira unidades do estoque. Quem chama (CompraService) já conferiu a regra R1.
    public void baixarEstoque(int quantidade) {
        this.estoque -= quantidade;
        reavaliarReposicao();
    }

    // PUT /produto/{id}: troca os dados cadastrais. Quem chama já validou o DTO (R2).
    public void atualizar(String nome, BigDecimal preco, int estoque, Integer estoqueMinimo) {
        this.nome = nome;
        this.preco = preco;
        this.estoque = estoque;
        if (estoqueMinimo != null) {
            this.estoqueMinimo = estoqueMinimo;
        }
        reavaliarReposicao();
    }

    // Estorno de compra: as unidades voltam para a prateleira.
    public void reporEstoque(int quantidade) {
        this.estoque += quantidade;
        reavaliarReposicao();
    }

    public int getEstoqueMinimo() {
        return estoqueMinimo;
    }

    public int getUnidadesVendidas() {
        return unidadesVendidas;
    }

    public boolean isPrecisaReposicao() {
        return precisaReposicao;
    }

    // Consumer: uma compra finalizada soma ao ranking.
    public void registrarVenda(int quantidade) {
        this.unidadesVendidas += quantidade;
        reavaliarReposicao();
    }

    // Consumer: um estorno tira do ranking (nunca abaixo de zero).
    public void desfazerVenda(int quantidade) {
        this.unidadesVendidas = Math.max(0, this.unidadesVendidas - quantidade);
        reavaliarReposicao();
    }

    // Liga ou desliga o alerta de reposição conforme o estoque atual.
    private void reavaliarReposicao() {
        this.precisaReposicao = estoque <= estoqueMinimo;
    }
}
