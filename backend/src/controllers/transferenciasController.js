const db = require('../db/connection')
const { saldoNoEstoque } = require('../db/saldo')

// Data de hoje no fuso da máquina (toISOString usaria UTC e viraria o dia à noite)
const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

const transferenciasController = {
  // POST /transferencias  { item_id, de_estoque, para_estoque, quantidade | todos: true, data?, obs? }
  async create(req, res) {
    const { item_id, de_estoque, para_estoque, quantidade, todos, data, obs } = req.body
    if (!item_id || !de_estoque || !para_estoque)
      return res.status(400).json({ error: 'item_id, de_estoque e para_estoque são obrigatórios.' })
    if (de_estoque === para_estoque)
      return res.status(400).json({ error: 'O estoque de origem e o de destino devem ser diferentes.' })

    const conn = await db.getConnection()
    try {
      await conn.beginTransaction()
      const [[item]] = await conn.query('SELECT id, estoque FROM itens WHERE id = ? AND ativo = 1 FOR UPDATE', [item_id])
      if (!item) {
        await conn.rollback()
        return res.status(404).json({ error: 'Item não encontrado.' })
      }

      const saldo = await saldoNoEstoque(conn, item_id, de_estoque)
      const qtd   = todos ? saldo : parseInt(quantidade)       // "todos" = tudo o que há agora, lido sob o bloqueio
      const erro =
        !qtd || qtd < 1 ? (todos ? `Não há saldo em ${de_estoque} para mover.` : 'Quantidade deve ser um inteiro positivo.') :
        qtd > saldo     ? `Saldo insuficiente em ${de_estoque}: disponível ${saldo}, solicitado ${qtd}.` : null
      if (erro) {
        await conn.rollback()
        return res.status(400).json({ error: erro })
      }

      const [result] = await conn.query(
        'INSERT INTO transferencias (item_id, de_estoque, para_estoque, quantidade, data, obs) VALUES (?,?,?,?,?,?)',
        [item_id, de_estoque, para_estoque, qtd, data || hoje(), obs || null])

      // Se saiu TODO o saldo do estoque de origem do cadastro, o item passa a pertencer ao destino
      // (senão ele continuaria aparecendo zerado no estoque antigo).
      if (qtd === saldo && item.estoque === de_estoque)
        await conn.query('UPDATE itens SET estoque = ? WHERE id = ?', [para_estoque, item_id])

      await conn.commit()
      res.status(201).json({ id: result.insertId, item_id, de_estoque, para_estoque, quantidade: qtd })
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }
  },
}

module.exports = transferenciasController
