const db      = require('../db/connection')
const Entrada = require('../models/EntradaModel')

const entradasController = {
  async list(req, res) {
    const { de, ate, item } = req.query
    res.json(await Entrada.findAll({ de, ate, item_id: item }))
  },

  async create(req, res) {
    const { item_id, estoque, data, nf, fornecedor, quantidade, vlr_unit, responsavel, obs } = req.body
    if (!item_id || !data || !quantidade)
      return res.status(400).json({ error: 'item_id, data e quantidade são obrigatórios.' })
    const qtd = parseInt(quantidade)
    if (isNaN(qtd) || qtd < 1)
      return res.status(400).json({ error: 'Quantidade deve ser um inteiro positivo.' })

    const conn = await db.getConnection()
    try {
      await conn.beginTransaction()
      const [[item]] = await conn.query('SELECT id, estoque FROM itens WHERE id = ? AND ativo = 1 FOR UPDATE', [item_id])
      if (!item) {
        await conn.rollback()
        return res.status(404).json({ error: 'Item não encontrado.' })
      }
      // sem `estoque` na requisição, entra no estoque de origem do cadastro do item
      const [result] = await conn.query(
        `INSERT INTO entradas (item_id, estoque, data, nf, fornecedor, quantidade, vlr_unit, responsavel, obs)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [item_id, estoque || item.estoque, data, nf || null, fornecedor || null, qtd, parseFloat(vlr_unit) || 0, responsavel || null, obs || null])
      await conn.commit()
      res.status(201).json(await Entrada.findById(result.insertId))
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }
  },

  async update(req, res) {
    if (!await Entrada.findById(req.params.id)) return res.status(404).json({ error: 'Entrada não encontrada.' })
    res.json(await Entrada.update(req.params.id, req.body))
  },

  async remove(req, res) {
    if (!await Entrada.delete(req.params.id)) return res.status(404).json({ error: 'Entrada não encontrada.' })
    res.json({ ok: true })
  },
}

module.exports = entradasController
