require('dotenv').config()
const express = require('express')
const cors    = require('cors')
const routes  = require('./routes')
const db      = require('./db/connection')

const app  = express()
const PORT = process.env.PORT || 3001

app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }))
app.use(express.json())
app.use('/api', routes)

// Rota de health check — frontend usa para saber se backend está online
app.get('/health', (req, res) => res.json({ ok: true }))

// Handler global de erros
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message)
  // Valor fora do ENUM da coluna (ex.: estoque novo que ainda não foi liberado no banco)
  if (err.code === 'WARN_DATA_TRUNCATED' || err.errno === 1265) {
    const coluna = /column '(\w+)'/.exec(err.message)?.[1] || 'informada'
    return res.status(400).json({ error: `O banco não aceita esse valor na coluna "${coluna}". Se for um estoque novo, falta rodar o ALTER TABLE que libera o ENUM dessa coluna.` })
  }
  res.status(500).json({ error: err.message || 'Erro interno do servidor.' })
})

// Testa conexão com MySQL antes de subir
db.query('SELECT 1')
  .then(() => {
    app.listen(PORT, () => {
      console.log(`✅ Backend rodando em http://localhost:${PORT}`)
      console.log(`   MySQL conectado com sucesso.`)
      console.log(`   Frontend esperado em http://localhost:5173`)
    })
  })
  .catch(err => {
    console.error('❌ Falha ao conectar no MySQL:', err.message)
    console.error('   Verifique as configurações no arquivo .env')
    process.exit(1)
  })
