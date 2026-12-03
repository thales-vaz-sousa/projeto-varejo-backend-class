-- Processamento em tempo real (carta C★ Mensageiro): o consumer do RabbitMQ atualiza estes campos
-- a cada compra finalizada ou estornada. Nenhuma tabela nova: tudo mora em produtos e compras.

-- Abaixo (ou igual) a este estoque, o produto entra na lista de reposição do dono.
ALTER TABLE produtos ADD COLUMN estoque_minimo INTEGER NOT NULL DEFAULT 2 CHECK (estoque_minimo >= 0);
-- Ranking de mais vendidos: soma das unidades de compras finalizadas (menos as estornadas).
ALTER TABLE produtos ADD COLUMN unidades_vendidas INTEGER NOT NULL DEFAULT 0 CHECK (unidades_vendidas >= 0);
-- Verdadeiro quando estoque <= estoque_minimo. É o que GET /produtos?precisaReposicao=true filtra.
ALTER TABLE produtos ADD COLUMN precisa_reposicao BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE produtos SET precisa_reposicao = (estoque <= estoque_minimo);

-- Idempotência: o RabbitMQ entrega "pelo menos uma vez". Se o mesmo evento chegar duas vezes,
-- estas marcas impedem de contar a venda (ou o estorno) em dobro.
ALTER TABLE compras ADD COLUMN venda_processada BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE compras ADD COLUMN estorno_processado BOOLEAN NOT NULL DEFAULT FALSE;
