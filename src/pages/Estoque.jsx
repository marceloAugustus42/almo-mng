import { useState, useEffect, useCallback } from 'react'
import { Plus, Pencil, Trash2, Search, ChevronUp, ChevronDown, ArrowRightLeft } from 'lucide-react'
import { api } from '../lib/api'
import { ESTOQUES, ESTOQUE_PADRAO } from '../lib/estoques'
import { Modal, ConfirmModal, Table, StatusBadge, Empty, Spinner, Field, toast } from '../components/UI'
import { useAdmin, AdminButton } from '../components/AdminContext'
import MoverEstoqueModal from '../components/MoverEstoqueModal'

const SENHA_ADMIN = 'mikeobrabo'

function SenhaModal({ open, onClose, onSuccess }) {
  const [senha, setSenha] = useState('')
  const [erro, setErro]   = useState(false)
  function confirmar() {
    if (senha === SENHA_ADMIN) { setSenha(''); setErro(false); onSuccess() }
    else { setErro(true); setSenha('') }
  }
  useEffect(() => { if (!open) { setSenha(''); setErro(false) } }, [open])
  return (
    <Modal open={open} onClose={onClose} title="Autenticação" width="max-w-xs">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-slate-500">Digite a senha para editar este item.</p>
        <input type="password" autoFocus
          className={`input ${erro?'border-red-400':''}`}
          placeholder="Senha" value={senha}
          onChange={e=>{ setSenha(e.target.value); setErro(false) }}
          onKeyDown={e=>e.key==='Enter'&&confirmar()} />
        {erro && <p className="text-xs text-red-500 -mt-2">Senha incorreta.</p>}
        <div className="flex gap-2 justify-end">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={confirmar}>Confirmar</button>
        </div>
      </div>
    </Modal>
  )
}
const UNIDADES = ['Unidade','Pacote','Caixa','Resma','Litro','Kg','Par','Rolo','Frasco']
const TIPOS_KEY = 'almoxa_tipos'
const TIPOS_PADRAO = ['Limpeza','Higiene','Escritório','Uniforme','Equipamento','Outros']

const getTipos = () => { try { const r = localStorage.getItem(TIPOS_KEY); return r ? JSON.parse(r) : TIPOS_PADRAO } catch { return TIPOS_PADRAO } }
const saveTipos = t => localStorage.setItem(TIPOS_KEY, JSON.stringify(t))

const POR_PAGINA = 30

const ORDENACOES = [
  { value:'nome_asc',     label:'Nome (A→Z)' },
  { value:'saldo_desc',   label:'Mais quantidade' },
  { value:'saldo_asc',    label:'Menos quantidade' },
  { value:'valor_desc',   label:'Mais valor acumulado' },
  { value:'valor_asc',    label:'Menos valor acumulado' },
  { value:'recente_desc', label:'Mais recentes' },
  { value:'recente_asc',  label:'Mais antigos' },
]

function ItemModal({ open, onClose, item, onSave, tipos, setTipos, abaEstoque }) {
  const [form, setForm] = useState({ nome:'', tipo:'Limpeza', unidade:'Unidade', vlr_unit:'' })
  const [ajuste, setAjuste] = useState('')
  useEffect(() => {
    setForm(item
      ? { nome:item.nome, tipo:item.tipo, unidade:item.unidade, vlr_unit:item.vlr_unit||'', estoque:item.estoque||ESTOQUE_PADRAO }
      : { nome:'', tipo: tipos[0]||'Limpeza', unidade:'Unidade', vlr_unit:'', estoque:abaEstoque||ESTOQUE_PADRAO })
    setAjuste('')
  }, [item, open])
  const set = (k,v) => setForm(f=>({...f,[k]:v}))
  async function submit(e) {
    e.preventDefault()
    if (!form.nome.trim()) return
    onClose() // fecha modal ANTES do onSave para evitar re-render com modal aberto
    await onSave({ nome:form.nome, tipo:form.tipo, unidade:form.unidade, vlr_unit:parseFloat(form.vlr_unit)||0, estoque:form.estoque||ESTOQUE_PADRAO, ajuste: ajuste !== '' ? parseInt(ajuste) : null })
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title={item ? 'Editar Item' : 'Cadastrar Item'}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Nome do Item" required>
          <input className="input" value={form.nome} onChange={e=>set('nome',e.target.value)} placeholder="Ex: Água Sanitária" autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Tipo" required>
            <select className="input" value={form.tipo} onChange={e=>set('tipo',e.target.value)}>
              {tipos.map(t=><option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Unidade" required>
            <select className="input" value={form.unidade} onChange={e=>set('unidade',e.target.value)}>
              {UNIDADES.map(u=><option key={u}>{u}</option>)}
            </select>
          </Field>
        </div>
        {item
          ? <p className="text-xs text-slate-400">Estoque: <strong>{item.estoque}</strong> — para mudar de estoque, use o botão Mover.</p>
          : (
            <Field label="Estoque" required>
              <select className="input" value={form.estoque||ESTOQUE_PADRAO} onChange={e=>set('estoque',e.target.value)}>
                {ESTOQUES.map(op=><option key={op}>{op}</option>)}
              </select>
            </Field>
          )}
        <Field label="Valor Unitário (R$)">
          <input type="number" step="0.01" min="0" className="input" value={form.vlr_unit}
            placeholder="0,00"
            onChange={e=>set('vlr_unit',e.target.value)}
            onBlur={e=>set('vlr_unit', parseFloat(e.target.value)||'')} />
        </Field>
        {item && (
          <Field label="Ajustar Quantidade em Estoque">
            <input type="number" step="1" min="0" className="input"
              placeholder={`Saldo atual: ${Math.round(Number(item.saldo)||0)} — digite o novo valor`}
              value={ajuste}
              onChange={e => {
                const v = e.target.value
                // Impede negativos
                if (v !== '' && Number(v) < 0) return
                setAjuste(v)
              }}/>
            <p className="text-xs text-slate-400 mt-1">
              Deixe em branco para não alterar o estoque.
              {ajuste !== '' && !isNaN(ajuste) && (
                <span className="ml-2 font-semibold text-[#07635b]">
                  {Number(ajuste) > Math.round(Number(item.saldo)||0)
                    ? `→ Criará entrada de ${Number(ajuste) - Math.round(Number(item.saldo)||0)} unid.`
                    : Number(ajuste) < Math.round(Number(item.saldo)||0)
                    ? `→ Criará saída de ${Math.round(Number(item.saldo)||0) - Number(ajuste)} unid.`
                    : '→ Sem alteração'}
                </span>
              )}
            </p>
          </Field>
        )}
        <div className="flex gap-3 justify-end pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary">{item?'Salvar':'Cadastrar'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function Estoque() {
  const [itens, setItens]       = useState([])
  const { ativo: modoAdmin, pedirSenha } = useAdmin()
  const [abaEstoque, setAbaEstoque] = useState(ESTOQUE_PADRAO)
  const [tipos, setTipos]       = useState(getTipos)
  const [loading, setLoading]   = useState(true)
  const [busca, setBusca]       = useState('')
  const [filtroTipo, setFiltroTipo] = useState('')
  const [ordenacao, setOrdenacao]   = useState('nome_asc')
  const [pagina, setPagina]         = useState(1)
  const [modal, setModal]           = useState(false)
  const [editando, setEditando]     = useState(null)
  const [confirmDel, setConfirmDel] = useState(null)
  const [itemParaMover, setItemParaMover] = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    api.get('/itens').then(setItens).finally(()=>setLoading(false))
  }, [])
  useEffect(()=>{ load() },[load])
  useEffect(()=>{ saveTipos(tipos) },[tipos])
  useEffect(()=>{ setPagina(1) },[busca, filtroTipo, ordenacao, abaEstoque])

  // Move o item (ou parte dele) para outro estoque. Em caso de erro o modal continua aberto.
  async function moverDeEstoque(dados) {
    try {
      const r = await api.post('/transferencias', { item_id: itemParaMover.id, de_estoque: itemParaMover.estoque, ...dados })
      toast(`${r.quantidade} × "${itemParaMover.nome}" movido(s) para ${dados.para_estoque}.`)
      setItemParaMover(null)
      load()
    } catch (err) {
      toast(`Não foi possível mover: ${err.message}`, 'error')
    }
  }

  // Se o servidor recusar, mostra o motivo (antes o modal fechava sem aviso)
  async function salvar(form) {
    try { await salvarItem(form) }
    catch (err) { toast(`Não foi possível salvar o item: ${err.message}`, 'error') }
  }

  async function salvarItem(form) {
    if (editando) {
      // Busca saldo atualizado direto da API para evitar diff incorreto
      const listaAtual = await api.get('/itens')
      const itemAtual  = listaAtual.find(i => i.id === editando.id && i.estoque === editando.estoque)
      const saldoAtual = Math.round(Number(itemAtual?.saldo) || 0)

      // Envia apenas os campos que o backend conhece (sem ajuste)
      await api.put(`/itens/${editando.id}`, {
        nome:     form.nome,
        tipo:     form.tipo,
        unidade:  form.unidade,
        vlr_unit: parseFloat(form.vlr_unit) || 0,
      })

      const ajusteVal = form.ajuste
      if (ajusteVal !== '' && ajusteVal !== null && ajusteVal !== undefined) {
        const novaQtd = parseInt(ajusteVal)
        if (!isNaN(novaQtd) && novaQtd >= 0 && novaQtd !== saldoAtual) {
          const diff = novaQtd - saldoAtual
          const hoje = new Date().toISOString().slice(0,10)
          if (diff > 0) {
            await api.post('/entradas', {
              item_id:    editando.id,
              estoque:    editando.estoque,
              data:       hoje,
              nf:         'AJUSTE',
              fornecedor: 'Ajuste Manual',
              quantidade: diff,
              vlr_unit:   Number(form.vlr_unit) || 0,
              responsavel:'Sistema',
              obs:        `Ajuste manual: ${saldoAtual} → ${novaQtd}`
            })
          } else {
            await api.post('/saidas', {
              item_id:    editando.id,
              estoque:    editando.estoque,
              data:       hoje,
              pedido:     'AJUSTE',
              destino:    'Ajuste Manual',
              quantidade: Math.abs(diff),
              solicitante:'Sistema',
              responsavel:'Sistema',
              obs:        `Ajuste manual: ${saldoAtual} → ${novaQtd}`
            })
          }
          toast(`Estoque ajustado: ${saldoAtual} → ${novaQtd}`)
        }
      }
      toast('Item atualizado!')
    } else {
      await api.post('/itens', form)
      toast('Item cadastrado!')
    }
    load()
  }

  async function excluir(id) {
    await api.delete(`/itens/${id}`)
    toast('Item removido.','warn'); load()
  }

  function cadastrarTipo() {
    pedirSenha(() => {
      const novo = window.prompt('Nome do novo tipo:')?.trim()
      if (!novo) return
      if (tipos.includes(novo)) { toast('Tipo já existe.','error'); return }
      setTipos(t => { const r=[...t,novo]; localStorage.setItem('almoxa_tipos',JSON.stringify(r)); return r })
      toast(`Tipo "${novo}" cadastrado!`)
    })
  }

  const saldoValor = i => (Number(i.saldo)||0) * (Number(i.vlr_unit)||0)

  const filtered = itens
    .filter(i => (i.estoque || ESTOQUE_PADRAO) === abaEstoque)
    .filter(i => !busca || i.nome.toLowerCase().includes(busca.toLowerCase()))
    .filter(i => !filtroTipo || i.tipo === filtroTipo)
    .sort((a,b) => {
      switch(ordenacao) {
        case 'saldo_desc':   return (b.saldo||0) - (a.saldo||0)
        case 'saldo_asc':    return (a.saldo||0) - (b.saldo||0)
        case 'valor_desc':   return saldoValor(b) - saldoValor(a)
        case 'valor_asc':    return saldoValor(a) - saldoValor(b)
        case 'recente_desc': return (b.id||0) - (a.id||0)
        case 'recente_asc':  return (a.id||0) - (b.id||0)
        default:             return a.nome.localeCompare(b.nome)
      }
    })

  const totSaldo = filtered.reduce((s,i)=>s+Number(i.saldo||0),0)
  const totValor = filtered.reduce((s,i)=>s+Number(saldoValor(i)||0),0)

  // Paginação: a página é limitada ao total (ex.: ao excluir o último item da última página)
  const totalPaginas = Math.max(1, Math.ceil(filtered.length / POR_PAGINA))
  const paginaAtual  = Math.min(pagina, totalPaginas)
  const inicio       = (paginaAtual - 1) * POR_PAGINA
  const visiveis     = filtered.slice(inicio, inicio + POR_PAGINA)
  // Botões numerados: primeira, última e vizinhas da atual (com reticências nos intervalos)
  const numerosPagina = [...new Set([1, paginaAtual-1, paginaAtual, paginaAtual+1, totalPaginas])]
    .filter(n => n >= 1 && n <= totalPaginas).sort((a,b) => a-b)

  return (
    <div className="flex flex-col gap-5 p-6 max-w-screen-xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="page-title">Estoque Atual</h1>
        <button className="btn-primary flex items-center gap-2"
          onClick={()=>{ setEditando(null); setModal(true) }}>
          <Plus size={16}/> Cadastrar Item
        </button>
      </div>

      {/* Tabs de estoque */}
      <div className="flex gap-2 border-b border-slate-200">
        {ESTOQUES.map(e=>(
          <button key={e} onClick={()=>setAbaEstoque(e)}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg border-b-2 transition-colors ${abaEstoque===e?'border-[#07635b] text-[#07635b] bg-[#dbf1ef]':'border-transparent text-slate-500 hover:text-slate-700'}`}>
            {e}
          </button>
        ))}
      </div>

      {/* Filtros */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
          <input className="input !pl-9" placeholder="Buscar item..." value={busca}
            onChange={e=>setBusca(e.target.value)}/>
        </div>
        <select className="input w-52" value={filtroTipo} onChange={e=>{ if(e.target.value==='__novo__') cadastrarTipo(); else setFiltroTipo(e.target.value) }}>
          <option value="">Todos os tipos</option>
          {tipos.map(t=><option key={t}>{t}</option>)}
          <option value="__novo__">Cadastrar novo tipo +</option>
        </select>
        <select className="input w-52" value={ordenacao} onChange={e=>setOrdenacao(e.target.value)}>
          {ORDENACOES.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {(busca||filtroTipo) && <button className="btn-ghost" onClick={()=>{setBusca('');setFiltroTipo('')}}>Limpar</button>}
      </div>

      {loading ? <Spinner /> : (
        <>
        <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
          <table className="w-full min-w-max [&_.trow_td]:!py-1 [&_tfoot_td]:!py-2 [&_th]:!py-2">
            <thead className="bg-[#07635b]">
              <tr>
                {[...['Tipo','Item','Unidade','Entradas','Saídas','Em Estoque','Vlr Unit','Saldo R$','Status'], ...(modoAdmin?['']:[])] .map((h,i)=>( 
                  <th key={i} className="th whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length===0 ? <Empty msg="Nenhum item encontrado."/> : visiveis.map(it=>{
                const sv = saldoValor(it)
                const rowCls = it.saldo<=0?'trow-danger':it.saldo<=5?'trow-warn':''
                return (
                  <tr key={it.id} className={`trow ${rowCls}`}>
                    <td className="td"><span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">{it.tipo}</span></td>
                    <td className="td font-semibold">{it.nome}</td>
                    <td className="td text-center text-slate-500">{it.unidade}</td>
                    <td className="td text-center text-emerald-600 font-medium">{Math.round(Number(it.total_entradas)||0)}</td>
                    <td className="td text-center text-orange-500 font-medium">{Math.round(Number(it.total_saidas)||0)}</td>
                    <td className="td text-center font-black text-base">{Math.round(Number(it.saldo)||0)}</td>
                    <td className="td text-right text-slate-500 font-mono">R$ {Number(it.vlr_unit||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
                    <td className="td text-right font-medium font-mono">R$ {Number(sv).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
                    <td className="td text-center"><StatusBadge saldo={it.saldo||0}/></td>
                    {modoAdmin && (<td className="td">
                      <div className="flex gap-1 justify-center">
                        <button title="Mover para outro estoque" className="btn-ghost p-1"
                          onClick={()=>setItemParaMover(it)}>
                          <ArrowRightLeft size={14}/>
                        </button>
                        <button title="Editar" className="btn-ghost p-1"
                          onClick={()=>{ setEditando(it); setModal(true) }}>
                          <Pencil size={14}/>
                        </button>
                        <button title="Remover"
                          className="p-1 rounded-lg text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                          onClick={()=>setConfirmDel(it)}>
                          <Trash2 size={14}/>
                        </button>
                      </div>
                    </td>)}
                  </tr>
                )
              })}
            </tbody>
            <tfoot className="bg-slate-50 border-t-2 border-slate-200">
              <tr>
                <td colSpan={5} className="td font-bold text-right">Total geral ({filtered.length} itens)</td>
                <td className="td text-center font-black">{Math.round(Number(totSaldo))}</td>
                <td className="td"/>
                <td className="td text-right font-bold font-mono">R$ {Number(totValor||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
                <td colSpan={modoAdmin?2:1} className="td"/>
              </tr>
            </tfoot>
          </table>
        </div>

        {filtered.length > 0 && (
          <div className="flex items-center justify-between flex-wrap gap-2">
            <p className="text-xs text-slate-400">
              Exibindo {inicio + 1}–{inicio + visiveis.length} de {filtered.length} itens • página {paginaAtual} de {totalPaginas}
            </p>
            {totalPaginas > 1 && (
              <div className="flex items-center gap-1 flex-wrap">
                <button className="btn-ghost text-xs px-2 py-1" disabled={paginaAtual === 1}
                  onClick={()=>setPagina(paginaAtual - 1)}>← Anterior</button>
                {numerosPagina.map((n,i)=>(
                  <span key={n} className="flex items-center gap-1">
                    {i > 0 && n - numerosPagina[i-1] > 1 && <span className="text-xs text-slate-400 px-1">…</span>}
                    <button onClick={()=>setPagina(n)}
                      className={`text-xs px-2.5 py-1 rounded-lg font-semibold transition-colors ${paginaAtual===n ? 'bg-[#07635b] text-white' : 'hover:bg-[#dbf1ef] text-slate-600'}`}>
                      {n}
                    </button>
                  </span>
                ))}
                <button className="btn-ghost text-xs px-2 py-1" disabled={paginaAtual === totalPaginas}
                  onClick={()=>setPagina(paginaAtual + 1)}>Próximo →</button>
              </div>
            )}
          </div>
        )}
        </>
      )}

      <ItemModal open={modal} onClose={()=>setModal(false)} item={editando} onSave={salvar} tipos={tipos} abaEstoque={abaEstoque}/>
      <MoverEstoqueModal open={!!itemParaMover} onClose={()=>setItemParaMover(null)} item={itemParaMover} onConfirm={moverDeEstoque}/>
      <AdminButton />
      <ConfirmModal
        open={!!confirmDel} onClose={()=>setConfirmDel(null)}
        onConfirm={()=>excluir(confirmDel?.id)}
        title="Remover Item"
        message={`Remover "${confirmDel?.nome}" de TODOS os estoques? O histórico será mantido.`}/>
    </div>
  )
}