-- MIGRAÇÃO: permite dividir a quantidade de um item entre estoques (mover só parte).
-- Rode UMA vez no banco que já existe, depois de um backup:
--   sudo mysqldump almoxarifado > backup_antes_da_migracao.sql
--   sudo mysql almoxarifado < migracao_transferencias.sql
-- Se algo falhar no meio, restaure o backup:  sudo mysql almoxarifado < backup_antes_da_migracao.sql
-- Os saldos de hoje não mudam: cada lançamento antigo recebe o estoque em que o item está agora.
USE almoxarifado;

-- (seguro repetir) garante que o estoque ALMOXARIFADO já é aceito na tabela de itens
ALTER TABLE itens MODIFY estoque ENUM('PATRIMÔNIO','CALAMIDADE','CEGONHA SOCIAL','ALMOXARIFADO') DEFAULT 'ALMOXARIFADO';

ALTER TABLE entradas ADD COLUMN estoque ENUM('PATRIMÔNIO','CALAMIDADE','CEGONHA SOCIAL','ALMOXARIFADO') NULL AFTER item_id;
ALTER TABLE saidas   ADD COLUMN estoque ENUM('PATRIMÔNIO','CALAMIDADE','CEGONHA SOCIAL','ALMOXARIFADO') NULL AFTER item_id;

UPDATE entradas e JOIN itens i ON i.id = e.item_id SET e.estoque = i.estoque;
UPDATE saidas   s JOIN itens i ON i.id = s.item_id SET s.estoque = i.estoque;

ALTER TABLE entradas MODIFY estoque ENUM('PATRIMÔNIO','CALAMIDADE','CEGONHA SOCIAL','ALMOXARIFADO') NOT NULL;
ALTER TABLE saidas   MODIFY estoque ENUM('PATRIMÔNIO','CALAMIDADE','CEGONHA SOCIAL','ALMOXARIFADO') NOT NULL;

CREATE TABLE IF NOT EXISTS transferencias (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  item_id      INT NOT NULL,
  de_estoque   ENUM('PATRIMÔNIO','CALAMIDADE','CEGONHA SOCIAL','ALMOXARIFADO') NOT NULL,
  para_estoque ENUM('PATRIMÔNIO','CALAMIDADE','CEGONHA SOCIAL','ALMOXARIFADO') NOT NULL,
  quantidade   INT NOT NULL CHECK (quantidade > 0),
  data         DATE NOT NULL,
  obs          TEXT,
  criado_em    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (item_id) REFERENCES itens(id) ON DELETE RESTRICT
);

-- Saldo por item E por estoque (uma linha para cada estoque em que o item tem saldo).
-- total_entradas / total_saidas já incluem o que foi recebido / enviado por transferência,
-- então saldo = total_entradas - total_saidas em cada estoque.
-- Um item sempre aparece no estoque de origem do cadastro (mesmo zerado); nos demais, só com saldo.
-- Somas em subqueries separadas: um JOIN entre entradas e saídas multiplicaria os totais.
CREATE OR REPLACE VIEW vw_saldos AS
SELECT x.id, x.nome, x.tipo, x.unidade, x.vlr_unit, x.estoque, x.ativo, x.criado_em,
       x.total_entradas, x.total_saidas,
       (x.total_entradas - x.total_saidas) AS saldo
FROM (
  SELECT i.id, i.nome, i.tipo, i.unidade, i.vlr_unit, p.estoque, i.ativo, i.criado_em,
         i.estoque AS estoque_origem,
         COALESCE((SELECT SUM(e.quantidade)  FROM entradas e       WHERE e.item_id = i.id AND e.estoque       = p.estoque), 0)
       + COALESCE((SELECT SUM(tr.quantidade) FROM transferencias tr WHERE tr.item_id = i.id AND tr.para_estoque = p.estoque), 0) AS total_entradas,
         COALESCE((SELECT SUM(s.quantidade)  FROM saidas s         WHERE s.item_id = i.id AND s.estoque       = p.estoque), 0)
       + COALESCE((SELECT SUM(tr.quantidade) FROM transferencias tr WHERE tr.item_id = i.id AND tr.de_estoque   = p.estoque), 0) AS total_saidas
  FROM itens i
  JOIN (SELECT id AS item_id, estoque       FROM itens
        UNION SELECT item_id, estoque       FROM entradas
        UNION SELECT item_id, estoque       FROM saidas
        UNION SELECT item_id, para_estoque  FROM transferencias) p ON p.item_id = i.id
  WHERE i.ativo = 1
) x
WHERE x.estoque = x.estoque_origem OR x.total_entradas <> x.total_saidas;
