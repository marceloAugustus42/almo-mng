const db    = require('../db/connection')
const Saida = require('../models/SaidaModel')
const { saldoNoEstoque } = require('../db/saldo')

const saidasController = {
  async list(req, res) {
    const { de, ate, destino, item } = req.query
    res.json(await Saida.findAll({ de, ate, destino, item_id: item }))
  },

  async create(req, res) {
    const { item_id, estoque, data, pedido, destino, quantidade, solicitante, responsavel, obs } = req.body
    if (!item_id || !data || !destino || !quantidade)
      return res.status(400).json({ error: 'item_id, data, destino e quantidade são obrigatórios.' })
    const qtd = parseInt(quantidade)
    if (isNaN(qtd) || qtd < 1)
      return res.status(400).json({ error: 'Quantidade deve ser um inteiro positivo.' })

    const conn = await db.getConnection()
    try {
      await conn.beginTransaction()
      // trava o item: saídas e transferências simultâneas do mesmo item esperam a vez
      const [[item]] = await conn.query('SELECT id, estoque FROM itens WHERE id = ? AND ativo = 1 FOR UPDATE', [item_id])
      if (!item) {
        await conn.rollback()
        return res.status(404).json({ error: 'Item não encontrado.' })
      }
      const origem = estoque || item.estoque
      const saldo  = await saldoNoEstoque(conn, item_id, origem)
      if (qtd > saldo) {
        await conn.rollback()
        return res.status(400).json({ error: `Saldo insuficiente em ${origem}: disponível ${saldo}, solicitado ${qtd}.` })
      }
      const [result] = await conn.query(
        `INSERT INTO saidas (item_id, estoque, data, pedido, destino, quantidade, solicitante, responsavel, obs)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [item_id, origem, data, pedido || null, destino, qtd, solicitante || null, responsavel || null, obs || null])
      await conn.commit()
      res.status(201).json(await Saida.findById(result.insertId))
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }
  },

  async update(req, res) {
    if (!await Saida.findById(req.params.id)) return res.status(404).json({ error: 'Saída não encontrada.' })
    res.json(await Saida.update(req.params.id, req.body))
  },

  async remove(req, res) {
    if (!await Saida.delete(req.params.id)) return res.status(404).json({ error: 'Saída não encontrada.' })
    res.json({ ok: true })
  },
}

module.exports = saidasController
