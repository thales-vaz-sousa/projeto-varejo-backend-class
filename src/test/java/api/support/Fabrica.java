package api.support;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.springframework.test.util.ReflectionTestUtils;

import api.model.Carrinho;
import api.model.Cliente;
import api.model.Compra;
import api.model.Produto;

// Monta entidades prontas para os testes unitários, já com id (que, na vida real, o banco gera).
// As entidades não têm setId de propósito (ninguém deve trocar o id), então o teste usa reflexão.
public final class Fabrica {

    private Fabrica() {
    }

    public static Produto produto(long id, String nome, String preco, int estoque) {
        Produto produto = new Produto(nome, new BigDecimal(preco), estoque);
        ReflectionTestUtils.setField(produto, "id", id);
        return produto;
    }

    public static Cliente cliente(long id, String nome, String saldo) {
        Cliente cliente = new Cliente(nome, nome.toLowerCase() + "@exemplo.com");
        ReflectionTestUtils.setField(cliente, "id", id);
        cliente.adicionarSaldo(new BigDecimal(saldo));
        return cliente;
    }

    public static Carrinho carrinho(long id, Cliente cliente) {
        Carrinho carrinho = new Carrinho(cliente, LocalDate.now());
        ReflectionTestUtils.setField(carrinho, "id", id);
        return carrinho;
    }

    public static Compra compra(long id, Carrinho carrinho) {
        Compra compra = new Compra(carrinho, carrinho.getCliente(), carrinho.calcularTotal(), LocalDate.now());
        ReflectionTestUtils.setField(compra, "id", id);
        return compra;
    }
}
