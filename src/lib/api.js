// ── Configuração ──────────────────────────────────────────────────────────────
// Tenta o backend real (porta 3001). Se não responder, cai no mock (localStorage).
const BASE = 'http://localhost:3001/api'

// Testa se o backend está online (resultado cacheado por 10s)
let _backendOnline = null
let _lastCheck = 0
async function isBackendOnline() {
  const now = Date.now()
  if (now - _lastCheck < 10000) return _backendOnline
  try {
    await fetch('http://localhost:3001/health', { signal: AbortSignal.timeout(2000) })
    _backendOnline = true
  } catch {
    _backendOnline = false
  }
  _lastCheck = now
  return _backendOnline
}

async function req(method, path, body) {
  // Se sabemos que o backend está offline, vai direto pro mock
  const online = await isBackendOnline()
  if (!online) return mockFallback(method, path, body)

  try {
    const res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) {
      // o backend responde { error: "mensagem" }; repassa só a mensagem
      const txt = await res.text()
      let msg = txt
      try { msg = JSON.parse(txt).error || txt } catch { /* resposta não era JSON */ }
      throw new Error(msg || `HTTP ${res.status}`)
    }
    // Backend respondeu — marca como online
    _backendOnline = true
    _lastCheck = Date.now()
    return res.json()
  } catch (err) {
    // Qualquer erro de rede cai no mock
    if (err.name === 'TypeError' || err.name === 'TimeoutError' || err.name === 'AbortError') {
      _backendOnline = false
      return mockFallback(method, path, body)
    }
    throw err
  }
}

export const api = {
  get:    (path)       => req('GET',    path),
  post:   (path, body) => req('POST',   path, body),
  put:    (path, body) => req('PUT',    path, body),
  delete: (path)       => req('DELETE', path),
}

// ── Destinos dinâmicos (localStorage) ────────────────────────────────────────
const DESTINOS_PADRAO = ['CRAS Centro','CRAS Vila','CRAS Triângulo','CRAS Habbitat',
                         'Sede','CREAS','Asilo','Conselho Tutelar','Casa dos Conselhos']

export function getDestinos() {
  try {
    const raw = localStorage.getItem('almoxa_destinos')
    return raw ? JSON.parse(raw) : DESTINOS_PADRAO
  } catch { return DESTINOS_PADRAO }
}

const DESTINOS = DESTINOS_PADRAO
export { DESTINOS }

// ── Mock local (localStorage) — usado quando backend está offline ─────────────
function getDB() {
  const raw = localStorage.getItem('almoxa_db')
  if (raw) return JSON.parse(raw)
  const db = {
    itens: [
      { id:1,  nome:'Água Sanitária',       tipo:'Limpeza',    unidade:'Litro',   vlr_unit:4.50,  ativo:1 },
      { id:2,  nome:'Desinfetante',          tipo:'Limpeza',    unidade:'Litro',   vlr_unit:6.00,  ativo:1 },
      { id:3,  nome:'Papel Toalha',          tipo:'Higiene',    unidade:'Pacote',  vlr_unit:12.00, ativo:1 },
      { id:4,  nome:'Sabão em Pó',           tipo:'Limpeza',    unidade:'Kg',      vlr_unit:8.90,  ativo:1 },
      { id:5,  nome:'Papel A4',              tipo:'Escritório', unidade:'Resma',   vlr_unit:28.00, ativo:1 },
      { id:6,  nome:'Caneta Esferográfica',  tipo:'Escritório', unidade:'Unidade', vlr_unit:2.50,  ativo:1 },
      { id:7,  nome:'Sabonete Líquido',      tipo:'Higiene',    unidade:'Frasco',  vlr_unit:9.80,  ativo:1 },
      { id:8,  nome:'Vassoura',              tipo:'Limpeza',    unidade:'Unidade', vlr_unit:18.00, ativo:1 },
      { id:9,  nome:'Álcool 70%',            tipo:'Higiene',    unidade:'Litro',   vlr_unit:11.00, ativo:1 },
      { id:10, nome:'Esponja de Aço',        tipo:'Limpeza',    unidade:'Pacote',  vlr_unit:3.50,  ativo:1 },
    ],
    entradas: [
      { id:1, item_id:1, data:'2026-08-01', nf:'NF-001', fornecedor:'Distribuidora ABC', quantidade:100, vlr_unit:4.50, responsavel:'Maria', obs:'' },
      { id:2, item_id:2, data:'2026-08-01', nf:'NF-001', fornecedor:'Distribuidora ABC', quantidade:60,  vlr_unit:6.00, responsavel:'Maria', obs:'' },
      { id:3, item_id:3, data:'2026-08-05', nf:'NF-002', fornecedor:'Papel & Cia',       quantidade:80,  vlr_unit:12.00,responsavel:'João',  obs:'' },
      { id:4, item_id:5, data:'2026-08-05', nf:'NF-002', fornecedor:'Papel & Cia',       quantidade:30,  vlr_unit:28.00,responsavel:'João',  obs:'' },
      { id:5, item_id:7, data:'2026-08-10', nf:'NF-003', fornecedor:'Higiene Total',     quantidade:50,  vlr_unit:9.80, responsavel:'Maria', obs:'' },
      { id:6, item_id:9, data:'2026-08-10', nf:'NF-003', fornecedor:'Higiene Total',     quantidade:40,  vlr_unit:11.00,responsavel:'Maria', obs:'' },
      { id:7, item_id:4, data:'2026-09-02', nf:'NF-004', fornecedor:'Distribuidora ABC', quantidade:25,  vlr_unit:8.90, responsavel:'João',  obs:'' },
      { id:8, item_id:6, data:'2026-09-02', nf:'NF-004', fornecedor:'Distribuidora ABC', quantidade:100, vlr_unit:2.50, responsavel:'João',  obs:'' },
    ],
    saidas: [
      { id:1,  item_id:1, data:'2026-08-03', pedido:'PED-001', destino:'CRAS Centro',        quantidade:10, solicitante:'Ana',    responsavel:'Maria', obs:'' },
      { id:2,  item_id:2, data:'2026-08-03', pedido:'PED-001', destino:'CRAS Centro',        quantidade:5,  solicitante:'Ana',    responsavel:'Maria', obs:'' },
      { id:3,  item_id:3, data:'2026-08-04', pedido:'PED-002', destino:'CRAS Vila',          quantidade:8,  solicitante:'Pedro',  responsavel:'João',  obs:'' },
      { id:4,  item_id:1, data:'2026-08-06', pedido:'PED-003', destino:'Sede',               quantidade:15, solicitante:'Carla',  responsavel:'Maria', obs:'' },
      { id:5,  item_id:5, data:'2026-08-07', pedido:'PED-004', destino:'CREAS',              quantidade:5,  solicitante:'Marcos', responsavel:'João',  obs:'' },
      { id:6,  item_id:7, data:'2026-08-12', pedido:'PED-005', destino:'Asilo',              quantidade:10, solicitante:'Lúcia',  responsavel:'Maria', obs:'' },
      { id:7,  item_id:9, data:'2026-08-15', pedido:'PED-006', destino:'Conselho Tutelar',   quantidade:8,  solicitante:'Fábio',  responsavel:'João',  obs:'' },
      { id:8,  item_id:1, data:'2026-08-20', pedido:'PED-007', destino:'CRAS Triângulo',     quantidade:12, solicitante:'Rita',   responsavel:'Maria', obs:'' },
      { id:9,  item_id:3, data:'2026-08-22', pedido:'PED-008', destino:'CRAS Habbitat',      quantidade:10, solicitante:'Sônia',  responsavel:'João',  obs:'' },
      { id:10, item_id:2, data:'2026-08-25', pedido:'PED-009', destino:'Casa dos Conselhos', quantidade:8,  solicitante:'Dário',  responsavel:'Maria', obs:'' },
      { id:11, item_id:6, data:'2026-09-01', pedido:'PED-010', destino:'Sede',               quantidade:20, solicitante:'Carla',  responsavel:'João',  obs:'' },
      { id:12, item_id:4, data:'2026-09-03', pedido:'PED-011', destino:'CRAS Centro',        quantidade:5,  solicitante:'Ana',    responsavel:'Maria', obs:'' },
      { id:13, item_id:9, data:'2026-09-04', pedido:'PED-012', destino:'Asilo',              quantidade:10, solicitante:'Lúcia',  responsavel:'João',  obs:'' },
      { id:14, item_id:3, data:'2026-09-05', pedido:'PED-013', destino:'CREAS',              quantidade:8,  solicitante:'Marcos', responsavel:'Maria', obs:'' },
    ],
    nextId: { itens:11, entradas:9, saidas:15 }
  }
  saveDB(db); return db
}

function saveDB(db) { localStorage.setItem('almoxa_db', JSON.stringify(db)) }

function calcSaldos(db) {
  return db.itens.filter(i => i.ativo).map(item => {
    const ent = db.entradas.filter(e => e.item_id === item.id).reduce((s,e) => s+e.quantidade, 0)
    const sai = db.saidas.filter(s => s.item_id === item.id).reduce((s,e) => s+e.quantidade, 0)
    return { ...item, total_entradas: ent, total_saidas: sai, saldo: ent - sai }
  })
}

function mockFallback(method, path, body) {
  // Os saldos ficam no banco: sem o backend não dá para mover entre estoques. Recusa em vez de fingir que moveu.
  if (path.startsWith('/transferencias')) return Promise.reject(new Error('Mover entre estoques exige o backend em execução.'))
  const db  = getDB()
  const clean = path.split('?')[0]
  const parts = clean.split('/').filter(Boolean)
  const resource = parts[1]
  const id = parts[2] ? parseInt(parts[2]) : null
  const qs = path.includes('?') ? new URLSearchParams(path.split('?')[1]) : new URLSearchParams()

  // ── itens ──
  if (resource === 'itens') {
    if (method === 'GET' && !id) return Promise.resolve(calcSaldos(db))
    if (method === 'POST') {
      const novo = { ...body, id: db.nextId.itens++, ativo:1 }
      db.itens.push(novo); saveDB(db); return Promise.resolve(novo)
    }
    if (method === 'PUT') {
      const i = db.itens.findIndex(x => x.id === id)
      if (i >= 0) { db.itens[i] = { ...db.itens[i], ...body }; saveDB(db) }
      return Promise.resolve(db.itens[i])
    }
    if (method === 'DELETE') {
      const i = db.itens.findIndex(x => x.id === id)
      if (i >= 0) { db.itens[i].ativo = 0; saveDB(db) }
      return Promise.resolve({ ok:true })
    }
  }

  // ── entradas ──
  if (resource === 'entradas') {
    if (method === 'GET') {
      let list = [...db.entradas].sort((a,b) => b.data.localeCompare(a.data))
      if (qs.get('de'))   list = list.filter(e => e.data >= qs.get('de'))
      if (qs.get('ate'))  list = list.filter(e => e.data <= qs.get('ate'))
      if (qs.get('item')) list = list.filter(e => e.item_id === parseInt(qs.get('item')))
      return Promise.resolve(list.map(e => ({
        ...e,
        item_nome:    db.itens.find(i => i.id===e.item_id)?.nome || '',
        item_unidade: db.itens.find(i => i.id===e.item_id)?.unidade || '',
        vlr_total:    e.quantidade * (e.vlr_unit||0)
      })))
    }
    if (method === 'POST') {
      const novo = { ...body, id: db.nextId.entradas++ }
      db.entradas.push(novo); saveDB(db); return Promise.resolve(novo)
    }
    if (method === 'DELETE') {
      db.entradas = db.entradas.filter(e => e.id !== id); saveDB(db)
      return Promise.resolve({ ok:true })
    }
  }

  // ── saidas ──
  if (resource === 'saidas') {
    if (method === 'GET') {
      let list = [...db.saidas].sort((a,b) => b.data.localeCompare(a.data))
      if (qs.get('de'))      list = list.filter(s => s.data >= qs.get('de'))
      if (qs.get('ate'))     list = list.filter(s => s.data <= qs.get('ate'))
      if (qs.get('destino')) list = list.filter(s => s.destino === qs.get('destino'))
      if (qs.get('item'))    list = list.filter(s => s.item_id === parseInt(qs.get('item')))
      return Promise.resolve(list.map(s => ({
        ...s,
        item_nome:    db.itens.find(i => i.id===s.item_id)?.nome || '',
        item_unidade: db.itens.find(i => i.id===s.item_id)?.unidade || '',
      })))
    }
    if (method === 'POST') {
      const novo = { ...body, id: db.nextId.saidas++ }
      db.saidas.push(novo); saveDB(db); return Promise.resolve(novo)
    }
    if (method === 'DELETE') {
      db.saidas = db.saidas.filter(s => s.id !== id); saveDB(db)
      return Promise.resolve({ ok:true })
    }
  }

  // ── dashboard ──
  if (resource === 'dashboard') {
    const mes = qs.get('mes') || String(new Date().getMonth()+1).padStart(2,'0')
    const ano = qs.get('ano') || String(new Date().getFullYear())
    const prefix = `${ano}-${mes}`
    const saldos = calcSaldos(db)
    const sMes   = db.saidas.filter(s => s.data.startsWith(prefix))

    const kpis = {
      total_itens:        saldos.length,
      total_entradas_qtd: db.entradas.filter(e=>e.data.startsWith(prefix)).reduce((s,e)=>s+e.quantidade,0),
      total_saidas_qtd:   sMes.reduce((s,e)=>s+e.quantidade,0),
      criticos: saldos.filter(s=>s.saldo>0&&s.saldo<=5).length,
      zerados:  saldos.filter(s=>s.saldo<=0).length,
    }

    const diasNoMes = new Date(parseInt(ano), parseInt(mes), 0).getDate()
    const entradasVsSaidas = Array.from({ length: diasNoMes }, (_,i) => {
      const dia = String(i+1).padStart(2,'0')
      const dp  = `${ano}-${mes}-${dia}`
      return {
        dia:      `${dia}/${mes}`,
        entradas: db.entradas.filter(e=>e.data===dp).reduce((s,e)=>s+e.quantidade,0),
        saidas:   db.saidas.filter(s=>s.data===dp).reduce((s,e)=>s+e.quantidade,0),
      }
    }).filter(d => d.entradas>0 || d.saidas>0)

    const consumoMap = {}
    sMes.forEach(s => { consumoMap[s.item_id] = (consumoMap[s.item_id]||0)+s.quantidade })
    const totalConsumo = Object.values(consumoMap).reduce((a,b)=>a+b,0)
    let acumulado = 0
    const curvaABC = Object.entries(consumoMap)
      .sort((a,b)=>b[1]-a[1]).slice(0,10)
      .map(([id,qtd]) => {
        acumulado += qtd
        return { nome: db.itens.find(i=>i.id===parseInt(id))?.nome||'', qtd, pct: totalConsumo>0?+((acumulado/totalConsumo)*100).toFixed(1):0 }
      })

    const tipoMap = {}
    saldos.forEach(s => { tipoMap[s.tipo] = (tipoMap[s.tipo]||0)+(s.saldo||0)*(s.vlr_unit||0) })
    const composicaoEstoque = Object.entries(tipoMap)
      .filter(([,v])=>v>0)
      .map(([tipo,valor]) => ({ tipo, valor:+valor.toFixed(2) }))
      .sort((a,b)=>b.valor-a.valor)

    const hoje = new Date().toISOString().slice(0,10)
    const parado = saldos
      .filter(s => s.saldo>0)
      .map(s => {
        const ultima = db.saidas.filter(x=>x.item_id===s.id).map(x=>x.data).sort().reverse()[0]||null
        const dias   = ultima ? Math.floor((new Date(hoje)-new Date(ultima))/(864e5)) : 9999
        return { ...s, ultimaSaida:ultima, diasParado:dias, valorParado:+(s.saldo*(s.vlr_unit||0)).toFixed(2) }
      })
      .filter(s => s.diasParado>=90)
      .sort((a,b)=>b.diasParado-a.diasParado)

    const movs = [
      ...db.entradas.map(e => ({ tipo:'Entrada', data:e.data, criado_em:e.criado_em||e.data, item_id:e.item_id, qtd:e.quantidade, solicitante:e.fornecedor||e.responsavel||'—' })),
      ...db.saidas.map(s   => ({ tipo:'Saída',   data:s.data, criado_em:s.criado_em||s.data, item_id:s.item_id, qtd:s.quantidade, solicitante:s.solicitante||s.destino||'—' }))
    ].sort((a,b)=>(b.criado_em||'').localeCompare(a.criado_em||'')).slice(0,15)
     .map(m => ({ ...m, item_nome: db.itens.find(i=>i.id===m.item_id)?.nome||'' }))

    const destMap = {}
    sMes.forEach(s => { destMap[s.destino]=(destMap[s.destino]||0)+s.quantidade })
    const porDestino = Object.entries(destMap).map(([dest,qtd])=>({ dest,qtd }))

    return Promise.resolve({ kpis, alertas:saldos.filter(s=>s.saldo<=5).sort((a,b)=>a.saldo-b.saldo), entradasVsSaidas, curvaABC, composicaoEstoque, parado, movs, porDestino, top10:curvaABC })
  }

  return Promise.resolve([])
}
