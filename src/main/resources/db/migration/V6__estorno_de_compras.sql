-- Estorno de compra (DELETE /compra/{id}): a compra não é apagada, fica marcada
-- como estornada para continuar no histórico do cliente.
ALTER TABLE compras ADD COLUMN estornada BOOLEAN NOT NULL DEFAULT FALSE;
