// Define o pacote da mensageria (carta C★ Mensageiro Interestelar).
package api.messaging;

import api.model.Compra;

// CAMADA: Messaging
// RESPONSABILIDADE: o aviso interno "esta compra mudou", publicado pelo CompraService dentro da
//                   transação. Ele ainda NÃO vai para o RabbitMQ: o CompraEventoPublisher só o
//                   pega depois que a transação confirmou (AFTER_COMMIT). Assim nunca sai evento
//                   de uma compra que acabou desfeita por erro.
// SITUAÇÃO: implementada.
public record CompraEvento(String tipo, Compra compra) {

    public static final String FINALIZADA = "finalizada";
    public static final String ESTORNADA = "estornada";
}
