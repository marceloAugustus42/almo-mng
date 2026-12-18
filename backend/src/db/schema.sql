CREATE DATABASE IF NOT EXISTS almoxarifado
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE almoxarifado;

-- itens.estoque = estoque de origem do cadastro (onde o item aparece mesmo zerado).
-- O saldo em cada estoque vem dos lançamentos (entradas, saídas e transferências).
CREATE TABLE IF NOT EXISTS itens (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  nome      VARCHAR(120) NOT NULL,
  tipo      VARCHAR(60)  NOT NULL,
  unidade   VARCHAR(40)  NOT NULL,
  vlr_unit  DECIMAL(10,2) DEFAULT 0.00,
  estoque   ENUM('PATRIMÔNIO','CALAMIDADE','CEGONHA SOCIAL','ALMOXARIFADO') DEFAULT 'ALMOXARIFADO',
  ativo     TINYINT(1)   DEFAULT 1,
  criado_em DATETIME     DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_nome (nome)
);

CREATE TABLE IF NOT EXISTS entradas (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  item_id     INT          NOT NULL,
  estoque     ENUM('PATRIMÔNIO','CALAMIDADE','CEGONHA SOCIAL','ALMOXARIFADO') NOT NULL,
  data        DATE         NOT NULL,
  nf          VARCHAR(60),
  fornecedor  VARCHAR(120),
  quantidade  INT          NOT NULL CHECK (quantidade > 0),
  vlr_unit    DECIMAL(10,2) DEFAULT 0.00,
  responsavel VARCHAR(100),
  obs         TEXT,
  criado_em   DATETIME     DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (item_id) REFERENCES itens(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS saidas (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  item_id     INT          NOT NULL,
  estoque     ENUM('PATRIMÔNIO','CALAMIDADE','CEGONHA SOCIAL','ALMOXARIFADO') NOT NULL,
  data        DATE         NOT NULL,
  pedido      VARCHAR(40),
  destino     VARCHAR(100) NOT NULL,
  quantidade  INT          NOT NULL CHECK (quantidade > 0),
  solicitante VARCHAR(100),
  responsavel VARCHAR(100),
  obs         TEXT,
  criado_em   DATETIME     DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (item_id) REFERENCES itens(id) ON DELETE RESTRICT
);

-- Movimentação de itens entre estoques (não conta como entrada nem saída nos relatórios).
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
