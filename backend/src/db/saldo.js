// Saldo de um item em UM estoque, lido da view vw_saldos (a mesma conta que a tela mostra).
// Chamar dentro de uma transação, depois de travar o item com SELECT ... FOR UPDATE:
// assim, requisições simultâneas para o mesmo item esperam umas pelas outras.
async function saldoNoEstoque(conn, itemId, estoque) {
  const [[linha]] = await conn.query('SELECT saldo FROM vw_saldos WHERE id = ? AND estoque = ?', [itemId, estoque])
  return Math.round(Number(linha?.saldo) || 0)   // sem linha = item não tem nada nesse estoque
}

module.exports = { saldoNoEstoque }
